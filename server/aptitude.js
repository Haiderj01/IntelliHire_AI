// server/aptitude.js — builds a 25-question test:
//   4 Blood relations · 4 Compound interest · 4 Graphical (bar-chart data) · 4 Logical · 9 Technology (resume-based)
const { generateContent } = require('./gemini');
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr, n) => [...arr].sort(() => Math.random() - 0.5).slice(0, n);
const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

// shuffle options and remember where the right answer went
function make(category, text, options, answerIdx, extra = {}) {
  const right = options[answerIdx];
  const opts = shuffle(options);
  return { category, text, options: opts, answer: opts.indexOf(right), ...extra };
}
const bank = (category, rows) => rows.map(([t, o, a]) => make(category, t, o, a));

// ------------------------------------------------------------------ Blood / family relations
const RELATIONS = [
  ['Pointing to a man, Riya says, "He is the son of my mother\'s only brother." How is the man related to Riya?', ['Brother', 'Cousin', 'Nephew', 'Uncle'], 1],
  ['A is B\'s sister. C is B\'s mother. D is C\'s father. How is A related to D?', ['Granddaughter', 'Grandmother', 'Daughter', 'Niece'], 0],
  ['Pointing to a photograph, Arun says, "She is the daughter of my grandfather\'s only son." How is she related to Arun?', ['Sister', 'Mother', 'Cousin', 'Aunt'], 0],
  ['If "P × Q" means P is the father of Q and "P − Q" means P is the brother of Q, what does "A × B − C" mean?', ['A is the father of C', 'A is the uncle of C', 'A is the brother of C', 'A is the grandfather of C'], 0],
  ['Rohan is the brother of Seema. Seema is the mother of Tina. Tina is the sister of Uday. How is Rohan related to Uday?', ['Maternal uncle', 'Father', 'Cousin', 'Brother'], 0],
  ['A family has a father, a mother, two sons with their wives, and each son has one daughter. How many members are in the family?', ['6', '8', '10', '12'], 1],
  ['Pointing to a lady, a man said, "Her mother is the only daughter of my mother." How is the lady related to the man?', ['Niece', 'Daughter', 'Sister', 'Cousin'], 0],
  ['Meera\'s mother-in-law\'s only son is Meera\'s what?', ['Brother-in-law', 'Husband', 'Father-in-law', 'Son'], 1]
];

// ------------------------------------------------------------------ Logical reasoning (static part)
const LOGICAL = [
  ['In a certain code, ROAD is written as SPBE. How is LION written in that code?', ['MJPO', 'MJOP', 'KHNM', 'NKQP'], 0],
  ['A man walks 6 km north and then 8 km east. How far is he from the starting point?', ['14 km', '10 km', '12 km', '8 km'], 1],
  ['Find the odd one out: 16, 36, 48, 49', ['16', '36', '48', '49'], 2],
  ['What is the angle between the hands of a clock at 3:30?', ['60°', '75°', '90°', '105°'], 1],
  ['All engineers are logical. Some logical people are artists. Which conclusion definitely follows?', ['Some engineers are artists', 'All artists are engineers', 'Some logical people are engineers', 'No artist is logical'], 2],
  ['In a row of 40 students, Ravi is 12th from the left. What is his position from the right?', ['27th', '28th', '29th', '30th'], 2]
];

// ------------------------------------------------------------------ Technology fallback bank
const TECH = [
  ['Which OOP principle is achieved by keeping fields private and exposing them through getters and setters?', ['Inheritance', 'Polymorphism', 'Encapsulation', 'Abstraction'], 2],
  ['In Java, which keyword is used to inherit from a class?', ['implements', 'extends', 'inherits', 'super'], 1],
  ['Method overloading is an example of which kind of polymorphism?', ['Compile-time', 'Run-time', 'Dynamic dispatch', 'Late binding'], 0],
  ['Which of the following can NOT be instantiated directly in Java?', ['Final class', 'Abstract class', 'Concrete class', 'Enum constant holder'], 1],
  ['What is the default value of an int instance variable in Java?', ['null', '0', 'undefined', '-1'], 1],
  ['Which Java collection does NOT allow duplicate elements?', ['ArrayList', 'LinkedList', 'HashSet', 'Vector'], 2],
  ['Which SQL clause filters groups after aggregation?', ['WHERE', 'GROUP BY', 'HAVING', 'ORDER BY'], 2],
  ['What is the time complexity of binary search on a sorted array of n items?', ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'], 1],
  ['Which data structure follows LIFO order?', ['Queue', 'Stack', 'Heap', 'Graph'], 1],
  ['In JavaScript, which array method returns a new array with every element transformed by a function?', ['filter()', 'forEach()', 'map()', 'reduce()'], 2],
  ['Which HTTP status code means "Not Found"?', ['200', '301', '404', '500'], 2],
  ['Which of these is a process-synchronisation primitive in operating systems?', ['Semaphore', 'Compiler', 'Linker', 'Loader'], 0]
];

// ------------------------------------------------------------------ Compound interest (generated, always correct)
const inr = (n) => `₹${Number(n.toFixed(2)).toLocaleString('en-IN')}`;
function distinct(correct, candidates) {
  const out = [correct];
  for (const c of candidates) { const v = Math.round(c * 100) / 100; if (v > 0 && !out.includes(v)) out.push(v); }
  let bump = 1; while (out.length < 4) { const v = Math.round(correct * (1 + 0.07 * bump++) * 100) / 100; if (!out.includes(v)) out.push(v); }
  return out.slice(0, 4);
}
function compoundQuestions(n) {
  const qs = [];
  for (let i = 0; i < n; i++) {
    const P = rnd(5, 50) * 1000, r = pick([5, 8, 10, 12, 15, 20], 1)[0], t = rnd(2, 3);
    const ci = P * (Math.pow(1 + r / 100, t) - 1), si = (P * r * t) / 100;
    if (i % 2 === 0) {
      const o = distinct(ci, [si, ci * 1.1, ci * 0.9, ci + P * 0.01]);
      qs.push(make('Compound Interest', `Find the compound interest on ${inr(P)} for ${t} years at ${r}% per annum, compounded annually.`, o.map(inr), 0));
    } else {
      const diff = ci - si;
      const o = distinct(diff, [ci, si, diff * 2, diff / 2]);
      qs.push(make('Compound Interest', `What is the difference between compound interest and simple interest on ${inr(P)} for ${t} years at ${r}% per annum?`, o.map(inr), 0));
    }
  }
  return qs;
}

// ------------------------------------------------------------------ Graphical questions (bar chart sent with the question)
function graphQuestions(n) {
  const sets = [
    { title: 'Annual sales (in lakhs)', labels: ['2019', '2020', '2021', '2022', '2023'] },
    { title: 'Students placed per month', labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May'] },
    { title: 'Website visitors (in thousands)', labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] },
    { title: 'Units produced per quarter', labels: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5'] }
  ];
  const kinds = shuffle(['max', 'diff', 'avg', 'pct']);
  const qs = [];
  for (let i = 0; i < n; i++) {
    const s = sets[i % sets.length];
    const values = Array.from({ length: 5 }, () => rnd(4, 18) * 5);   // 20..90
    const chart = { title: s.title, labels: s.labels, values };
    const kind = kinds[i % kinds.length];
    let text, opts, correct;
    if (kind === 'max') {
      correct = s.labels[values.indexOf(Math.max(...values))];
      if (values.filter(v => v === Math.max(...values)).length > 1) { values[values.indexOf(Math.max(...values))] += 5; correct = s.labels[values.indexOf(Math.max(...values))]; }
      text = 'According to the chart, in which period is the value the highest?'; opts = s.labels.filter(l => l !== undefined).slice(0, 5);
      const wrong = pick(opts.filter(o => o !== correct), 3); opts = [correct, ...wrong];
    } else if (kind === 'diff') {
      const d = Math.max(...values) - Math.min(...values); correct = String(d);
      text = 'What is the difference between the highest and the lowest value in the chart?';
      opts = distinct(d, [d + 5, d - 5, d + 10, d + 15]).map(String);
    } else if (kind === 'avg') {
      const total = values.reduce((a, b) => a + b, 0); const avg = total / 5; correct = String(avg);
      text = 'What is the average of the five values shown in the chart?';
      opts = distinct(avg, [avg + 2, avg - 2, avg + 5, avg - 4]).map(String);
    } else {
      let a = 0, b = 1; while (values[a] === values[b] || a === b) { a = rnd(0, 4); b = rnd(0, 4); }
      const pct = Math.round(((values[b] - values[a]) / values[a]) * 100); correct = `${pct}%`;
      text = `By what percentage did the value change from ${s.labels[a]} to ${s.labels[b]} (nearest whole number)?`;
      opts = [pct, pct + 8, pct - 8, -pct].filter((v, idx, arr) => arr.indexOf(v) === idx);
      while (opts.length < 4) opts.push(pct + 4 * opts.length);
      opts = opts.slice(0, 4).map(v => `${v}%`);
    }
    qs.push(make('Graphical / Data Interpretation', text, opts, opts.indexOf(correct), { chart }));
  }
  return qs;
}

// ------------------------------------------------------------------ Number-series (logical)
function seriesQuestions() {
  const a = rnd(2, 15), d = rnd(3, 9), ap = [0, 1, 2, 3, 4].map(i => a + d * i), apNext = a + d * 5;
  const g = rnd(2, 3), r = rnd(2, 3), gp = [0, 1, 2, 3].map(i => g * Math.pow(r, i)), gpNext = g * Math.pow(r, 4);
  const mk = (seq, next) => make('Logical Reasoning', `Find the next number in the series: ${seq.join(', ')}, ?`,
    distinct(next, [next + 1, next - 2, next + 3, next * 2]).map(String), 0);
  return [mk(ap, apNext), mk(gp, gpNext)];
}

// ------------------------------------------------------------------ Technology questions (Gemini from resume, with fallback)
async function techQuestions(user, count) {
  const skills = (user.resumeSummary?.skills || []).slice(0, 14).join(', ') || 'Java, OOP, DBMS, data structures';
  try {
    const resp = await generateContent({
      model: GEMINI_MODEL,
      contents: `Create exactly ${count} multiple-choice technical aptitude questions for a candidate whose resume lists: ${skills}.
Mix Java OOP concepts, data structures, DBMS/SQL, operating systems and the candidate's own skills. Questions must be factual, unambiguous, with exactly 4 options and exactly one correct option. Difficulty: easy to medium.
Return ONLY a JSON array: [{"question": string, "options": [string,string,string,string], "answerIndex": 0-3}]`,
      config: { responseMimeType: 'application/json' }
    });
    const arr = JSON.parse(resp.text);
    const valid = arr.filter(q => q && typeof q.question === 'string' && Array.isArray(q.options) && q.options.length === 4
      && Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < 4)
      .map(q => make('Technology', q.question, q.options.map(String), q.answerIndex));
    if (valid.length >= count) return valid.slice(0, count);
    return [...valid, ...bank('Technology', pick(TECH, count - valid.length))];
  } catch (e) {
    console.warn('[aptitude] Gemini tech questions failed, using fallback bank:', e?.message || e);
    return bank('Technology', pick(TECH, count));
  }
}

async function buildTest(user) {
  const questions = [
    ...bank('Blood Relations', pick(RELATIONS, 4)),
    ...compoundQuestions(4),
    ...graphQuestions(4),
    ...seriesQuestions(),
    ...bank('Logical Reasoning', pick(LOGICAL, 2)),
    ...(await techQuestions(user, 9))
  ].map((q, i) => ({ id: i + 1, ...q }));
  return questions;                       // includes .answer — never send that to the browser
}
const publicView = (qs) => qs.map(({ answer, ...rest }) => rest);

module.exports = { buildTest, publicView, TOTAL: 25, PASS_MARK: 19, TIME_LIMIT_SEC: 30 * 60 };