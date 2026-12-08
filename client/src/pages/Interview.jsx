import React, { useCallback, useEffect, useRef, useState } from 'react';
import api from '../api.js';
import Frame from '../components/Frame.jsx';

const ANSWER_SECONDS = 30;          // time allowed for every answer
const MIN_GAP_MS = 2500;            // minimum pause between two AI requests (protects the free Gemini quota)
const MAX_STRIKES = 3;              // 3 multi-person incidents -> interview is terminated
const NO_ANSWER = '[No answer — time expired]';
const FACE_MODEL_URL = 'https://justadudewhohacks.github.io/face-api.js/models';
const levelFor = (n) => (n <= 4 ? 'EASY' : n <= 9 ? 'MEDIUM' : n <= 14 ? 'HARD' : 'EXPERT');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default function Interview({ domain, onFinished }) {
  const [chat, setChat] = useState([]);
  const [input, setInput] = useState('');
  const [phase, setPhase] = useState('thinking');          // thinking | answering | error | ended
  const [secondsLeft, setSecondsLeft] = useState(ANSWER_SECONDS);
  const [qNum, setQNum] = useState(0);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);

  const [modelsReady, setModelsReady] = useState(false);
  const [multipleFaces, setMultipleFaces] = useState(false);
  const [noFace, setNoFace] = useState(false);
  const [strikes, setStrikes] = useState(0);

  const videoRef = useRef(null);
  const chatEndRef = useRef(null);
  const recRef = useRef(null);
  const startedRef = useRef(false);
  const endedRef = useRef(false);
  const startTimeRef = useRef(Date.now());
  const lastReqRef = useRef(0);
  const wasMultipleRef = useRef(false);
  // latest values for use inside timers / callbacks
  const chatRef = useRef(chat); chatRef.current = chat;
  const inputRef = useRef(input); inputRef.current = input;
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const pausedRef = useRef(multipleFaces); pausedRef.current = multipleFaces;
  const strikesRef = useRef(strikes); strikesRef.current = strikes;
  const qNumRef = useRef(0);

  /* ------------------------------ camera ------------------------------ */
  useEffect(() => {
    let stream = null;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (videoRef.current) videoRef.current.srcObject = stream;
      } catch (err) { console.error('Camera access denied:', err); }
    })();
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, []);

  /* ------------------------- face model + polling ------------------------- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!window.faceapi) { console.warn('face-api.js missing — proctoring disabled'); return; }
        await window.faceapi.nets.tinyFaceDetector.loadFromUri(FACE_MODEL_URL);
        if (!cancelled) setModelsReady(true);
      } catch (err) { console.error('Face model failed to load:', err); }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!modelsReady) return undefined;
    const options = new window.faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 });
    const timer = setInterval(async () => {
      const v = videoRef.current;
      if (!v || v.readyState !== 4 || endedRef.current) return;
      try {
        const faces = (await window.faceapi.detectAllFaces(v, options)).length;
        const multi = faces > 1;
        setMultipleFaces(multi);
        setNoFace(faces === 0);
        if (multi && !wasMultipleRef.current) setStrikes((s) => s + 1);   // one strike per incident
        wasMultipleRef.current = multi;
      } catch (e) { /* ignore transient errors */ }
    }, 1500);
    return () => clearInterval(timer);
  }, [modelsReady]);

  // 2+ faces  =>  interview STOPS: speech and mic are cut, the answer timer freezes, input is locked
  useEffect(() => {
    if (multipleFaces) { window.speechSynthesis?.cancel(); try { recRef.current?.stop(); } catch (e) { /* noop */ } }
  }, [multipleFaces]);

  /* ------------------------------ speech ------------------------------ */
  const speakThen = (text, cb) => {
    let done = false; let safety;
    const finish = () => { if (done) return; done = true; clearTimeout(safety); cb(); };
    safety = setTimeout(finish, 20000);
    if (!('speechSynthesis' in window)) { finish(); return; }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.98;
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang.includes('en') && v.name.includes('Google'));
    if (voice) u.voice = voice;
    u.onend = finish; u.onerror = finish;
    window.speechSynthesis.speak(u);
  };

  const startListening = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert('Voice input needs Chrome or Edge. You can type instead.'); return; }
    if (phaseRef.current !== 'answering' || pausedRef.current) return;
    const rec = new SR();
    rec.continuous = false; rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onresult = (e) => { const t = e.results[0][0].transcript; setInput((p) => (p ? `${p} ${t}` : t)); };
    rec.onend = () => setListening(false);
    recRef.current = rec; rec.start();
  };

  /* --------------------------- asking questions --------------------------- */
  const askNext = useCallback(async (history, n) => {
    phaseRef.current = 'thinking'; setPhase('thinking'); setError('');
    const wait = lastReqRef.current + MIN_GAP_MS - Date.now();       // spacing between Gemini calls
    if (wait > 0) await sleep(wait);
    try {
      lastReqRef.current = Date.now();
      const { data } = await api.post('/api/interview/next', { domain, history, questionNumber: n });
      if (endedRef.current) return;
      qNumRef.current = n; setQNum(n);
      setChat([...history, { role: 'ai', text: data.text }]);
      speakThen(data.text, () => {                                    // the 30 s clock starts AFTER the question is read
        if (endedRef.current) return;
        setSecondsLeft(ANSWER_SECONDS); phaseRef.current = 'answering'; setPhase('answering');
      });
    } catch (err) {
      phaseRef.current = 'error'; setPhase('error');
      setError(err.response?.data?.error || 'Could not reach the interviewer.');
    }
  }, [domain]);

  useEffect(() => {                       // first question (guard against React StrictMode double-run)
    if (startedRef.current) return undefined;
    startedRef.current = true;
    askNext([], 1);
    return () => window.speechSynthesis?.cancel();
  }, [askNext]);

  const submitAnswer = useCallback((auto = false) => {
    if (phaseRef.current !== 'answering' || pausedRef.current) return;
    const text = inputRef.current.trim();
    if (!text && !auto) return;
    window.speechSynthesis?.cancel();
    try { recRef.current?.stop(); } catch (e) { /* noop */ }
    const history = [...chatRef.current, { role: 'user', text: text || NO_ANSWER }];
    setChat(history); setInput('');
    askNext(history, qNumRef.current + 1);
  }, [askNext]);

  // 30-second countdown — frozen while 2+ faces are visible
  useEffect(() => {
    if (phase !== 'answering' || multipleFaces) return undefined;
    const t = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [phase, multipleFaces]);

  useEffect(() => { if (phase === 'answering' && secondsLeft <= 0) submitAnswer(true); }, [secondsLeft, phase, submitAnswer]);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chat, phase]);

  const retry = () => {
    const last = chatRef.current[chatRef.current.length - 1];
    askNext(chatRef.current, last?.role === 'user' ? qNumRef.current + 1 : Math.max(1, qNumRef.current));
  };

  /* ------------------------------ finishing ------------------------------ */
  const end = useCallback(async (terminated = false) => {
    if (endedRef.current) return;
    endedRef.current = true; phaseRef.current = 'ended'; setPhase('ended');
    window.speechSynthesis?.cancel();
    const durationSeconds = Math.round((Date.now() - startTimeRef.current) / 1000);
    const proctoring = { strikes: strikesRef.current, terminated };
    try {
      const { data } = await api.post('/api/interview/finish', { domain, history: chatRef.current, durationSeconds, proctoring });
      onFinished(data.report, { domain, durationSeconds, history: chatRef.current, proctoring });
    } catch (err) {
      endedRef.current = false; phaseRef.current = 'error'; setPhase('error');
      setError(err.response?.data?.error || 'Could not generate the report. Try again.');
    }
  }, [domain, onFinished]);

  useEffect(() => { if (strikes >= MAX_STRIKES) end(true); }, [strikes, end]);

  const level = levelFor(Math.max(qNum, 1));
  const urgent = secondsLeft <= 10;
  const canType = phase === 'answering' && !multipleFaces;

  return (
    <Frame
      cells={[domain, `Q${String(qNum).padStart(2, '0')} · ${level}`]}
      action={{ label: phase === 'ended' ? 'Scoring…' : 'End interview', onClick: () => { if (phase !== 'ended' && window.confirm('End the interview and generate your report?')) end(false); } }}
    >
      {/* ---------- HALT overlay: 2+ faces ---------- */}
      {multipleFaces && phase !== 'ended' && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-6" style={{ background: 'rgba(20,20,20,.72)' }}>
          <div className="animate-pop bg-[var(--paper)] border-2 border-[var(--accent)] max-w-md w-full p-8">
            <p className="callout inline-block mb-4">INTERVIEW HALTED · STRIKE {Math.min(strikes, MAX_STRIKES)}/{MAX_STRIKES}</p>
            <h3 className="display text-4xl mb-3">Two faces detected</h3>
            <p className="text-[15px] text-[var(--ink-dim)] leading-relaxed">
              Another person is visible in your camera. Please remove them from the frame. The timer is frozen and the interview resumes automatically once only you are visible.
              {strikes >= MAX_STRIKES - 1 && <b className="text-[var(--danger)]"> One more incident will end the interview.</b>}
            </p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-[1.7fr_1fr] flex-1">
        {/* ---------------------------- left: Q&A ---------------------------- */}
        <section className="flex flex-col lg:border-r border-[var(--line-strong)] min-h-[70vh]">
          {/* 30 second timer */}
          <div className="grid-bg border-b border-[var(--line-strong)] px-6 md:px-10 py-5 flex items-end gap-6">
            <div>
              <p className="mono-label text-[var(--ink-mute)]">Answer time</p>
              <p className="display text-7xl tabular-nums" style={{ color: phase !== 'answering' ? 'var(--ink-mute)' : urgent ? 'var(--danger)' : 'var(--ink)' }}>
                {phase === 'answering' ? String(Math.max(secondsLeft, 0)).padStart(2, '0') : '--'}
              </p>
            </div>
            <div className="flex-1 pb-3">
              <div className="flex gap-[2px] h-3">
                {Array.from({ length: ANSWER_SECONDS }).map((_, i) => (
                  <span key={i} className="flex-1 border border-[var(--line-strong)]" style={{ background: phase === 'answering' && i < secondsLeft ? (urgent ? 'var(--danger)' : 'var(--ink)') : 'transparent' }} />
                ))}
              </div>
              <p className="mono-label text-[var(--ink-mute)] mt-2 normal-case">
                {phase === 'thinking' && 'Aegis is preparing the next question…'}
                {phase === 'answering' && !multipleFaces && 'Type or speak — the answer is auto-submitted at 00.'}
                {multipleFaces && 'Paused — remove the other person from the camera.'}
              </p>
            </div>
            <span className="callout hidden sm:block">LEVEL: {level}</span>
          </div>

          {/* conversation */}
          <div className="flex-1 overflow-y-auto px-6 md:px-10 py-6 space-y-4 max-h-[52vh]">
            {chat.map((m, i) => (
              <div key={i} className={`max-w-[88%] p-4 ${m.role === 'user' ? 'ml-auto border border-[var(--line-strong)] bg-[var(--ink)] text-[var(--paper)]' : 'border-l-2 border-[var(--accent)] bg-[rgba(242,240,233,.7)] border border-[var(--line)]'}`}>
                <p className="mono-label mb-1.5 opacity-70">{m.role === 'ai' ? 'Aegis · Interviewer' : 'You'}</p>
                <p className="text-[15px] leading-relaxed">{m.text}</p>
              </div>
            ))}
            {phase === 'thinking' && <p className="mono-label text-[var(--ink-mute)] animate-pulse">● Thinking…</p>}
            {phase === 'error' && (
              <div className="cell p-4"><p className="mono-label text-[var(--danger)] normal-case mb-3">{error}</p>
                <button className="btn btn-accent" onClick={retry}>Try again →</button></div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* answer box */}
          <div className="border-t border-[var(--line-strong)] p-4 md:p-6 flex gap-3">
            <button onClick={startListening} disabled={!canType} className="btn" style={listening ? { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' } : undefined}>{listening ? '● Listening' : 'Speak'}</button>
            <input className="field" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submitAnswer(false)}
              placeholder={canType ? 'Type your answer…' : 'Wait for the next question…'} disabled={!canType} />
            <button onClick={() => submitAnswer(false)} disabled={!canType || !input.trim()} className="btn btn-accent">Submit →</button>
          </div>
        </section>

        {/* --------------------------- right: camera --------------------------- */}
        <aside className="p-6 md:p-8 space-y-6">
          <div className="cell p-4">
            <p className="mono-label text-[var(--ink-mute)] mb-3">Candidate feed</p>
            <div className="relative">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-auto border scale-x-[-1]"
                style={{ borderColor: multipleFaces ? 'var(--danger)' : 'var(--line-strong)', background: 'rgba(20,20,20,.08)' }} />
              {multipleFaces && <span className="callout absolute top-2 left-2">2+ FACES</span>}
              {!multipleFaces && noFace && <span className="absolute top-2 left-2 mono-label bg-[var(--ink)] text-[var(--paper)] px-2 py-1">No face</span>}
            </div>
            <div className="flex items-center justify-between mt-3 mono-label">
              <span className="text-[var(--ink-mute)]">Proctor</span>
              <span style={{ color: multipleFaces ? 'var(--danger)' : modelsReady ? 'var(--ok)' : 'var(--ink-mute)' }}>
                ● {multipleFaces ? 'Halted' : modelsReady ? 'Clear' : 'Loading model'}
              </span>
            </div>
            <div className="flex items-center justify-between mt-1 mono-label">
              <span className="text-[var(--ink-mute)]">Strikes</span><span>{strikes}/{MAX_STRIKES}</span>
            </div>
          </div>
          <div className="cell p-4">
            <p className="mono-label text-[var(--accent)] mb-3">Difficulty ladder</p>
            {[['EASY', '1–4'], ['MEDIUM', '5–9'], ['HARD', '10–14'], ['EXPERT', '15+']].map(([l, r]) => (
              <div key={l} className="flex items-center justify-between py-1.5 border-b border-[var(--line)] last:border-0 mono-label" style={{ color: l === level ? 'var(--accent)' : 'var(--ink-mute)', fontWeight: l === level ? 600 : 400 }}>
                <span>{l === level ? '▸ ' : ''}{l}</span><span>Q{r}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </Frame>
  );
}