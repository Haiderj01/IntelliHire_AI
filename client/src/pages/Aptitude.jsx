import React, { useCallback, useEffect, useRef, useState } from 'react';
import api from '../api.js';
import Frame, { PageTitle } from '../components/Frame.jsx';

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function BarChart({ chart }) {
  const max = Math.max(...chart.values, 1) * 1.15;
  const W = 360, H = 170, pad = 26, bw = (W - pad * 2) / chart.values.length;
  return (
    <div className="border border-[var(--line-strong)] p-3 my-4 bg-[rgba(242,240,233,.6)]">
      <p className="mono-label text-[var(--ink-mute)] mb-2 normal-case">{chart.title}</p>
      <svg viewBox={`0 0 ${W} ${H + 24}`} className="w-full max-w-[420px]" role="img" aria-label={chart.title}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <line key={t} x1={pad} x2={W - pad} y1={H - t * (H - 14)} y2={H - t * (H - 14)} stroke="rgba(20,20,20,.15)" strokeDasharray="3 3" />
        ))}
        <line x1={pad} x2={W - pad} y1={H} y2={H} stroke="#141414" />
        {chart.values.map((v, i) => {
          const h = (v / max) * (H - 14);
          return (
            <g key={i}>
              <rect x={pad + i * bw + 8} y={H - h} width={bw - 16} height={h} fill="#141414" />
              <text x={pad + i * bw + bw / 2} y={H - h - 5} textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#FF3B00">{v}</text>
              <text x={pad + i * bw + bw / 2} y={H + 15} textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#141414">{chart.labels[i]}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function Aptitude({ name, onPassed, onBack, onLogout }) {
  const [stage, setStage] = useState('intro');       // intro | running | result
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [idx, setIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [passMark, setPassMark] = useState(19);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submittingRef = useRef(false);
  const answersRef = useRef([]);
  answersRef.current = answers;

  const start = async () => {
    setError(''); setBusy(true);
    try {
      const { data } = await api.post('/api/aptitude/start');
      setQuestions(data.questions); setAnswers(Array(data.questions.length).fill(null));
      setIdx(0); setTimeLeft(data.timeLimitSec); setPassMark(data.passMark);
      submittingRef.current = false; setStage('running');
    } catch (err) { setError(err.response?.data?.error || 'Could not start the test.'); }
    setBusy(false);
  };

  const submit = useCallback(async (finalAnswers) => {
    if (submittingRef.current) return;
    submittingRef.current = true; setBusy(true); setError('');
    try {
      const { data } = await api.post('/aptitude/submit', { answers: finalAnswers });
      setResult(data); setStage('result');
    } catch (err) { setError(err.response?.data?.error || 'Could not submit.'); submittingRef.current = false; }
    setBusy(false);
  }, []);

  // countdown — auto-submits at 00:00
  useEffect(() => {
    if (stage !== 'running') return undefined;
    if (timeLeft <= 0) { submit(answersRef.current); return undefined; }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [stage, timeLeft, submit]);

  const choose = (i) => setAnswers((a) => { const n = [...a]; n[idx] = i; return n; });
  const answered = answers.filter((a) => a !== null).length;
  const q = questions[idx];

  const cells = [name];
  const action = { label: 'Back', onClick: stage === 'running' ? () => { if (window.confirm('Leave the test? Your progress will be lost.')) onBack(); } : onBack };

  if (stage === 'intro') {
    return (
      <Frame cells={cells} action={action}>
        <PageTitle eyebrow="§ 03 — Aptitude round" title="25 questions. 19 to pass." sub="Logical reasoning, family relations, compound interest, graph reading and technology (Java, OOP, DBMS and your own resume skills)." />
        <div className="grid lg:grid-cols-2 flex-1">
          <div className="p-6 md:p-10 lg:border-r border-[var(--line-strong)]">
            <div className="cell p-6">
              <p className="mono-label text-[var(--accent)] mb-4">Test format</p>
              <ul className="font-mono text-sm space-y-2 text-[var(--ink-dim)]">
                <li>• 4 Blood relations</li><li>• 4 Compound interest</li><li>• 4 Graphical / data interpretation</li>
                <li>• 4 Logical reasoning</li><li>• 9 Technology (resume based)</li><li>• 30 minutes total · auto-submits at 00:00</li>
              </ul>
            </div>
            {error && <p className="mono-label text-[var(--danger)] mt-4 normal-case">{error}</p>}
            <button onClick={start} disabled={busy} className="btn btn-accent mt-6 w-full">{busy ? 'Building your test…' : 'Start test'} <span>→</span></button>
          </div>
          <div className="p-6 md:p-10"><div className="callout max-w-xs">PASS MARK: 19 / 25.<br />BELOW THAT, THE AI INTERVIEW STAYS LOCKED.</div></div>
        </div>
      </Frame>
    );
  }

  if (stage === 'result' && result) {
    return (
      <Frame cells={cells} action={{ label: 'Dashboard', onClick: () => onPassed(result) }}>
        <PageTitle eyebrow="§ 03 — Result" title={result.passed ? 'You qualified.' : 'Not this time.'} sub={result.passed ? 'The AI interview is now unlocked.' : `You need ${result.passMark} correct answers. A new test with fresh questions is one click away.`} />
        <div className="grid lg:grid-cols-2 flex-1">
          <div className="p-6 md:p-10 lg:border-r border-[var(--line-strong)]">
            <p className="display text-[9rem] leading-none" style={{ color: result.passed ? 'var(--ok)' : 'var(--danger)' }}>{result.score}<span className="text-4xl text-[var(--ink-mute)]">/{result.total}</span></p>
            <div className="flex gap-3 mt-8">
              {result.passed ? <button onClick={() => onPassed(result)} className="btn btn-accent flex-1">Continue <span>→</span></button>
                : <button onClick={() => { setResult(null); setStage('intro'); }} className="btn btn-accent flex-1">Retake test <span>→</span></button>}
            </div>
          </div>
          <div className="p-6 md:p-10 space-y-4">
            <p className="mono-label text-[var(--ink-mute)]">Category breakdown</p>
            {result.breakdown.map((b) => (
              <div key={b.name}>
                <div className="flex justify-between mono-label normal-case mb-1"><span>{b.name}</span><span>{b.correct}/{b.total}</span></div>
                <div className="h-2 border border-[var(--line-strong)]"><div className="h-full bg-[var(--accent)]" style={{ width: `${(b.correct / b.total) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </div>
      </Frame>
    );
  }

  return (
    <Frame cells={[name, `${fmt(timeLeft)} left`]} action={action}>
      <div className="grid lg:grid-cols-[1.6fr_1fr] flex-1">
        <section className="p-6 md:p-10 lg:border-r border-[var(--line-strong)] animate-fade-up" key={idx}>
          <div className="flex items-center gap-3 mb-5">
            <span className="callout">Q{String(idx + 1).padStart(2, '0')} / {questions.length}</span>
            <span className="mono-label text-[var(--ink-mute)]">{q?.category}</span>
          </div>
          <h2 className="font-display font-semibold text-2xl md:text-3xl leading-snug tracking-tight">{q?.text}</h2>
          {q?.chart && <BarChart chart={q.chart} />}
          <div className="mt-6 space-y-3">
            {q?.options.map((o, i) => (
              <button key={i} onClick={() => choose(i)} className={`opt ${answers[idx] === i ? 'on' : ''}`}><span className="k">{'ABCD'[i]}</span>{o}</button>
            ))}
          </div>
          <div className="flex gap-3 mt-8">
            <button className="btn" disabled={idx === 0} onClick={() => setIdx((i) => i - 1)}>← Prev</button>
            {idx < questions.length - 1
              ? <button className="btn btn-accent" onClick={() => setIdx((i) => i + 1)}>Next →</button>
              : <button className="btn btn-accent" disabled={busy} onClick={() => submit(answers)}>{busy ? 'Scoring…' : 'Submit test'}</button>}
          </div>
          {error && <p className="mono-label text-[var(--danger)] mt-4 normal-case">{error}</p>}
        </section>

        <aside className="p-6 md:p-10 space-y-6">
          <div className="cell p-5">
            <p className="mono-label text-[var(--ink-mute)] mb-2">Time left</p>
            <p className="display text-6xl" style={{ color: timeLeft < 120 ? 'var(--danger)' : 'var(--ink)' }}>{fmt(timeLeft)}</p>
          </div>
          <div className="cell p-5">
            <div className="flex justify-between mono-label mb-3"><span className="text-[var(--ink-mute)]">Navigator</span><span>{answered}/{questions.length} answered</span></div>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((_, i) => (
                <button key={i} onClick={() => setIdx(i)} className="mono-label h-9 border border-[var(--line-strong)]"
                  style={{ background: answers[i] !== null ? 'var(--ink)' : i === idx ? 'var(--accent-soft)' : 'transparent', color: answers[i] !== null ? 'var(--paper)' : 'var(--ink)', outline: i === idx ? '2px solid var(--accent)' : 'none' }}>{i + 1}</button>
              ))}
            </div>
          </div>
          <button className="btn w-full" disabled={busy} onClick={() => { if (window.confirm(`Submit now? ${answered}/${questions.length} answered.`)) submit(answers); }}>Submit early</button>
          <p className="mono-label text-[var(--ink-mute)] normal-case">Pass mark: {passMark} correct answers.</p>
        </aside>
      </div>
    </Frame>
  );
}