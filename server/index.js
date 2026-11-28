require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { PDFParse } = require('pdf-parse');
const mammoth = require('mammoth');

const { generateContent, statusOf } = require('./gemini');
const { checkEmailDeliverable, generateOtp, hashOtp, sendOtpMail } = require('./mailer');
const Aptitude = require('./aptitude');

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_MS = 60 * 1000;

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected for IntelliHire'))
  .catch(err => console.log('MongoDB connection error:', err));

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------
const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  emailVerified: { type: Boolean, default: false },
  otpHash: { type: String, default: null },
  otpExpires: { type: Date, default: null },
  otpAttempts: { type: Number, default: 0 },
  otpSentAt: { type: Date, default: null },
  resumeFileName: { type: String, default: null },
  resumeText: { type: String, default: null },
  resumeSummary: { type: Object, default: null },
  aptitudeTest: { type: Object, default: null },   // active test WITH answers (server only)
  aptitude: { type: Object, default: null },       // { score, total, passed, takenAt, breakdown }
  createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', UserSchema);

const InterviewSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  domain: { type: String, required: true },
  transcript: [{ role: String, text: String, at: { type: Date, default: Date.now } }],
  report: { type: Object, default: null },
  proctoring: { type: Object, default: null },
  startedAt: { type: Date, default: Date.now },
  finishedAt: { type: Date, default: null },
  durationSeconds: { type: Number, default: 0 }
});
const Interview = mongoose.model('Interview', InterviewSchema);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    req.userId = jwt.verify(token, process.env.JWT_SECRET).userId;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

const loginPayload = (user) => ({
  token: jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '12h' }),
  name: user.name,
  hasResume: !!user.resumeText,
  resumeSummary: user.resumeSummary || null,
  aptitude: user.aptitude || null
});

const overloaded = (res, what) => res.status(503).json({ error: `The AI model is busy right now. Please try ${what} again in a few seconds.` });

async function issueOtp(user) {
  if (user.otpSentAt && Date.now() - user.otpSentAt.getTime() < OTP_RESEND_MS) {
    return { cooldown: Math.ceil((OTP_RESEND_MS - (Date.now() - user.otpSentAt.getTime())) / 1000) };
  }
  const otp = generateOtp();
  user.otpHash = hashOtp(otp, user._id.toString());
  user.otpExpires = new Date(Date.now() + OTP_TTL_MS);
  user.otpAttempts = 0;
  user.otpSentAt = new Date();
  await user.save();
  const sent = await sendOtpMail(user.email, user.name, otp);
  return { cooldown: 0, devMode: sent.dev };
}

// ---------------------------------------------------------------------------
// Auth + email verification
// ---------------------------------------------------------------------------
app.post('/api/register', async (req, res) => {
  try {
    let { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'All fields are required' });
    email = String(email).trim().toLowerCase();
    if (String(password).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

    const check = await checkEmailDeliverable(email);
    if (!check.ok) return res.status(422).json({ error: check.reason });

    let user = await User.findOne({ email });
    if (user && user.emailVerified) return res.status(409).json({ error: 'An account with that email already exists' });

    const hashed = await bcrypt.hash(password, 10);
    if (!user) user = new User({ name: String(name).trim(), email, password: hashed });
    else { user.name = String(name).trim(); user.password = hashed; }
    await user.save();

    const r = await issueOtp(user);
    res.status(201).json({ needsVerification: true, email, devMode: !!r.devMode, cooldown: r.cooldown });
  } catch (error) {
    console.error('Register error:', error);
    if (error.code === 11000) return res.status(409).json({ error: 'An account with that email already exists' });
    res.status(500).json({ error: 'Registration failed. Could not send the verification email.' });
  }
});

app.post('/api/resend-otp', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const user = await User.findOne({ email });
    if (!user || user.emailVerified) return res.json({ ok: true });          // do not leak which emails exist
    const r = await issueOtp(user);
    if (r.cooldown) return res.status(429).json({ error: `Please wait ${r.cooldown}s before requesting another code.`, cooldown: r.cooldown });
    res.json({ ok: true, cooldown: 60 });
  } catch (error) {
    console.error('Resend OTP error:', error);
    res.status(500).json({ error: 'Could not send the verification email' });
  }
});

app.post('/api/verify-email', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '').trim();
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: 'Invalid code' });
    if (user.emailVerified) return res.json(loginPayload(user));
    if (!user.otpHash || !user.otpExpires || user.otpExpires < new Date()) return res.status(400).json({ error: 'This code has expired. Request a new one.' });
    if (user.otpAttempts >= 5) return res.status(429).json({ error: 'Too many wrong attempts. Request a new code.' });

    if (hashOtp(otp, user._id.toString()) !== user.otpHash) {
      user.otpAttempts += 1;
      await user.save();
      return res.status(400).json({ error: `Wrong code. ${Math.max(0, 5 - user.otpAttempts)} attempts left.` });
    }
    user.emailVerified = true; user.otpHash = null; user.otpExpires = null; user.otpAttempts = 0;
    await user.save();
    res.json(loginPayload(user));
  } catch (error) {
    res.status(500).json({ error: 'Verification failed' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const { password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password || '', user.password))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    if (!user.emailVerified) {
      await issueOtp(user).catch(() => {});
      return res.status(403).json({ code: 'EMAIL_NOT_VERIFIED', error: 'Verify your email first. We sent you a new code.', email });
    }
    res.json(loginPayload(user));
  } catch (error) {
    res.status(500).json({ error: 'Login failed' });
  }
});

app.get('/api/me', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('name email resumeFileName resumeSummary resumeText aptitude');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({
      name: user.name, email: user.email, hasResume: !!user.resumeText,
      resumeFileName: user.resumeFileName, resumeSummary: user.resumeSummary || null, aptitude: user.aptitude || null
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

// ---------------------------------------------------------------------------
// Resume Upload + AI Analysis
// ---------------------------------------------------------------------------
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Unsupported file type. Please upload a PDF, DOCX, or TXT resume.'));
  }
});

async function extractResumeText(file) {
  if (file.mimetype === 'application/pdf') {
    const parser = new PDFParse({ data: file.buffer });
    const result = await parser.getText();
    await parser.destroy();
    return result.text;
  }
  if (file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return (await mammoth.extractRawText({ buffer: file.buffer })).value;
  }
  return file.buffer.toString('utf-8');
}

app.post('/api/resume/upload', requireAuth, (req, res) => {
  upload.single('resume')(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    try {
      const rawText = (await extractResumeText(req.file)).replace(/\s+/g, ' ').trim();
      if (!rawText || rawText.length < 40) {
        return res.status(422).json({ error: 'Could not read meaningful text from this file. Try a text-based PDF or DOCX.' });
      }
      const trimmedText = rawText.slice(0, 12000);

      const analysisPrompt = `You are a resume parser. Read the resume text below and return ONLY a JSON object (no markdown fences) with this exact shape:
{
  "candidateName": string,
  "headline": string (their apparent role/specialization),
  "skills": string[] (technical skills, tools, languages, frameworks),
  "projects": [{ "name": string, "description": string, "techStack": string[], "highlights": string[] }],
  "experience": [{ "role": string, "company": string, "duration": string, "highlights": string[] }],
  "education": [{ "degree": string, "institution": string, "duration": string }],
  "strongClaims": string[] (specific, checkable, impressive claims worth interrogating deeply — metrics, scale, ownership statements)
}
Only use information present in the resume. If a section is absent, return an empty array. Do not invent data.

RESUME TEXT:
"""${trimmedText}"""`;

      const analysisResponse = await generateContent({ model: GEMINI_MODEL, contents: analysisPrompt, config: { responseMimeType: 'application/json' } });

      let resumeSummary;
      try { resumeSummary = JSON.parse(analysisResponse.text); }
      catch (e) { resumeSummary = { candidateName: null, headline: null, skills: [], projects: [], experience: [], education: [], strongClaims: [], raw: analysisResponse.text }; }

      await User.findByIdAndUpdate(req.userId, { resumeFileName: req.file.originalname, resumeText: trimmedText, resumeSummary });
      res.json({ message: 'Resume analyzed successfully', resumeSummary });
    } catch (error) {
      console.error('Resume analysis error:', error);
      const st = statusOf(error);
      if (st === 503 || st === 429) return overloaded(res, 'analysing your resume');
      res.status(500).json({ error: 'Failed to analyze resume' });
    }
  });
});

// ---------------------------------------------------------------------------
// Aptitude test (25 questions, 19 needed to unlock the AI interview)
// ---------------------------------------------------------------------------
app.post('/api/aptitude/start', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || !user.resumeText) return res.status(400).json({ error: 'Upload your resume first.' });
    const questions = await Aptitude.buildTest(user);
    await User.findByIdAndUpdate(req.userId, { $set: { aptitudeTest: { questions, startedAt: new Date() }, aptitude: null } });
    res.json({ total: Aptitude.TOTAL, passMark: Aptitude.PASS_MARK, timeLimitSec: Aptitude.TIME_LIMIT_SEC, questions: Aptitude.publicView(questions) });
  } catch (error) {
    console.error('Aptitude start error:', error);
    res.status(500).json({ error: 'Could not build the aptitude test. Try again.' });
  }
});

app.post('/api/aptitude/submit', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const test = user?.aptitudeTest;
    if (!test?.questions) return res.status(400).json({ error: 'No active aptitude test. Start a new one.' });
    const answers = Array.isArray(req.body.answers) ? req.body.answers : [];

    const byCat = {};
    let score = 0;
    test.questions.forEach((q, i) => {
      const ok = Number.isInteger(answers[i]) && answers[i] === q.answer;
      if (ok) score += 1;
      byCat[q.category] = byCat[q.category] || { name: q.category, correct: 0, total: 0 };
      byCat[q.category].total += 1;
      if (ok) byCat[q.category].correct += 1;
    });
    const result = { score, total: Aptitude.TOTAL, passMark: Aptitude.PASS_MARK, passed: score >= Aptitude.PASS_MARK, takenAt: new Date(), breakdown: Object.values(byCat) };
    await User.findByIdAndUpdate(req.userId, { $set: { aptitude: result, aptitudeTest: null } });
    res.json(result);
  } catch (error) {
    console.error('Aptitude submit error:', error);
    res.status(500).json({ error: 'Could not score the test' });
  }
});

// ---------------------------------------------------------------------------
// AI Interview Engine — EASY -> MEDIUM -> HARD -> EXPERT by question number
// ---------------------------------------------------------------------------
function difficultyFor(n) {
  if (n <= 4) return { label: 'EASY', hint: 'EASY: simple warm-up questions — basic definitions and fundamentals of one technology or project from the resume. Friendly, short, answerable in 1-2 sentences.' };
  if (n <= 9) return { label: 'MEDIUM', hint: 'MEDIUM: ask how and why — implementation choices in specific resume projects, common problems, simple scenarios.' };
  if (n <= 14) return { label: 'HARD', hint: 'HARD: trade-offs, debugging and incident scenarios, scaling and design questions tied to resume projects. Push back on vague answers.' };
  return { label: 'EXPERT', hint: 'EXPERT: tough system-design, edge-case and "what would you do differently" questions. Stress-test the weakest-sounding resume claims.' };
}

function buildSystemInstruction(user, domain, questionNumber) {
  const s = user.resumeSummary || {};
  const resumeBlock = JSON.stringify({ skills: s.skills || [], projects: s.projects || [], experience: s.experience || [], strongClaims: s.strongClaims || [] });
  const d = difficultyFor(questionNumber);
  return `You are Aegis, a senior technical interviewer conducting a live interview for a "${domain}" role. The candidate answers by voice/text and has only 30 SECONDS per answer.

CANDIDATE RESUME DATA (ground questions in this — real project names, technologies and claims):
${resumeBlock}

HARD RULES:
1. This is question number ${questionNumber}. Difficulty for THIS question — ${d.hint}
2. Difficulty must never go down: start easy and become progressively harder as the question number grows.
3. Ask exactly ONE new question per turn. First give a single brief (max one sentence) honest reaction to the previous answer.
4. Never repeat a question or topic already asked in this conversation — track covered topics from the history.
5. Because the candidate has only 30 seconds, every question must be answerable in 2-4 sentences. No multi-part questions.
6. If the previous answer was "[No answer — time expired]", say so in a few neutral words and move on with a fresh question at the same difficulty.
7. Never reveal correct answers, never lecture.
8. Keep each message under ~60 words, spoken tone, plain sentences only — no markdown, asterisks or bullets (it is read aloud).`;
}

const historyToContents = (history) => (history || [])
  .filter(t => t && t.text && (t.role === 'ai' || t.role === 'user'))
  .map(t => ({ role: t.role === 'ai' ? 'model' : 'user', parts: [{ text: t.text }] }));

app.post('/api/interview/next', requireAuth, async (req, res) => {
  const { domain, history, questionNumber } = req.body;
  if (!domain) return res.status(400).json({ error: 'Domain is required' });
  try {
    const user = await User.findById(req.userId);
    if (!user || !user.resumeText) return res.status(400).json({ error: 'Please upload your resume before starting the interview.' });
    if (!user.aptitude?.passed) return res.status(403).json({ code: 'APTITUDE_REQUIRED', error: `Pass the aptitude test (${Aptitude.PASS_MARK}/${Aptitude.TOTAL}) before the AI interview.` });

    const qn = Math.max(1, Number(questionNumber) || (historyToContents(history).filter(c => c.role === 'model').length + 1));
    const contents = historyToContents(history);
    contents.push({ role: 'user', parts: [{ text: contents.length === 0
      ? 'Begin the interview. Greet me in one short sentence, then ask your first EASY question grounded in my resume.'
      : 'Continue. React in one sentence to my last answer, then ask exactly one new question at the required difficulty.' }] });

    const response = await generateContent({ model: GEMINI_MODEL, contents, config: { systemInstruction: buildSystemInstruction(user, domain, qn) } });
    res.json({ text: response.text, questionNumber: qn, level: difficultyFor(qn).label });
  } catch (error) {
    console.error('Interview engine error:', error);
    const st = statusOf(error);
    if (st === 503 || st === 429) return overloaded(res, 'the question');
    res.status(500).json({ error: 'AI generation failed' });
  }
});

app.post('/api/interview/finish', requireAuth, async (req, res) => {
  const { domain, history, durationSeconds, proctoring } = req.body;
  if (!domain || !Array.isArray(history)) return res.status(400).json({ error: 'domain and history are required' });
  try {
    const user = await User.findById(req.userId);
    const transcriptText = history.map(t => `${t.role === 'ai' ? 'Interviewer' : 'Candidate'}: ${t.text}`).join('\n');

    const reportPrompt = `You are an expert hiring panel lead. Based on the full interview transcript below for a "${domain}" role, evaluate the candidate rigorously and honestly. The interview moved from EASY to EXPERT questions with 30 seconds allowed per answer; answers marked "[No answer — time expired]" were unanswered. Return ONLY a JSON object (no markdown fences) shaped exactly as:
{
  "overallScore": number (0-100),
  "verdict": string (one of "Strong Hire", "Hire", "Lean Hire", "Lean No Hire", "No Hire"),
  "summary": string (3-4 sentences, direct and specific),
  "categories": [{ "name": string, "score": number (0-100), "note": string }],
  "strengths": string[],
  "improvements": string[],
  "redFlags": string[] (empty array if none)
}
Include at least these categories: "Technical Depth", "Project Ownership", "System Design & Trade-offs", "Communication Clarity", "Critical Thinking Under Pressure".

TRANSCRIPT:
"""${transcriptText}"""`;

    const response = await generateContent({ model: GEMINI_MODEL, contents: reportPrompt, config: { responseMimeType: 'application/json' } });
    let report;
    try { report = JSON.parse(response.text); }
    catch (e) { report = { overallScore: null, verdict: 'Unavailable', summary: response.text, categories: [], strengths: [], improvements: [], redFlags: [] }; }

    const proc = { strikes: Number(proctoring?.strikes) || 0, terminated: !!proctoring?.terminated };
    report.proctoring = proc;
    report.redFlags = Array.isArray(report.redFlags) ? report.redFlags : [];
    if (proc.strikes > 0) report.redFlags.push(`Multiple people were detected in the camera ${proc.strikes} time(s) during the interview.`);
    if (proc.terminated) report.redFlags.push('The interview was terminated automatically after repeated multi-person detection.');

    if (user) {
      await Interview.create({ userId: user._id, domain, transcript: history.map(t => ({ role: t.role, text: t.text })), report, proctoring: proc, finishedAt: new Date(), durationSeconds: durationSeconds || 0 });
      await User.findByIdAndUpdate(user._id, { $set: { aptitude: null } });      // every interview needs a fresh aptitude pass
    }
    res.json({ report });
  } catch (error) {
    console.error('Report generation error:', error);
    const st = statusOf(error);
    if (st === 503 || st === 429) return overloaded(res, 'generating the report');
    res.status(500).json({ error: 'Failed to generate the interview report' });
  }
});

app.get('/api/interview/history', requireAuth, async (req, res) => {
  try {
    const interviews = await Interview.find({ userId: req.userId }).sort({ startedAt: -1 }).select('domain report startedAt finishedAt durationSeconds');
    res.json({ interviews });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load interview history' });
  }
});

app.get('/', (req, res) => {
  res.json({
    service: 'IntelliHire AI API',
    status: 'ok',
    message: 'This is the API server. The web UI runs separately (Vite, default http://localhost:5173).',
    endpoints: ['/api/register', '/api/login', '/api/me', '/api/resume/upload', '/api/aptitude/start', '/api/interview/next']
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));