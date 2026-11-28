import React, { useState } from 'react';
import Frame, { PageTitle } from '../components/Frame.jsx';

const DOMAINS = ['Backend Developer', 'MERN Stack Developer', 'Frontend Developer', 'AI/ML Engineer', 'Data Engineer', 'DevOps Engineer'];

export default function Dashboard({ name, resumeSummary, aptitude, onLogout, onTakeAptitude, onStartInterview, onEditResume }) {
  const [domain, setDomain] = useState(DOMAINS[0]);
  const passed = !!aptitude?.passed;
  const failed = aptitude && !aptitude.passed;

  return (
    <Frame cells={[name]} action={{ label: 'Logout', onClick: onLogout }}>
      <PageTitle
        eyebrow="§ 02 — Control room"
        title={`Ready, ${name?.split(' ')[0] || 'candidate'}?`}
        sub="Pass the aptitude round, then face a timed interview that starts easy and gets harder with every question."
      />
      <div className="grid lg:grid-cols-[1.4fr_1fr] flex-1">
        <section className="p-6 md:p-10 lg:border-r border-[var(--line-strong)] animate-fade-up">
          <p className="mono-label text-[var(--ink-mute)] mb-3">Target role</p>
          <div className="grid sm:grid-cols-2 gap-3 mb-8">
            {DOMAINS.map((d) => (
              <button key={d} onClick={() => setDomain(d)} className={`opt ${domain === d ? 'on' : ''}`}><span className="k">{domain === d ? '✓' : ''}</span>{d}</button>
            ))}
          </div>

          <div className="cell p-5 mb-6">
            <p className="mono-label text-[var(--accent)] mb-3">The rules</p>
            <ul className="space-y-2 text-sm text-[var(--ink-dim)] font-mono leading-relaxed">
              <li>01 / Aptitude test — 25 questions, minimum 19 correct to qualify.</li>
              <li>02 / AI interview — easy → medium → hard → expert.</li>
              <li>03 / 30 seconds to answer each question.</li>
              <li>04 / Camera on. Two faces in frame = interview halted.</li>
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            {!passed && <button onClick={onTakeAptitude} className="btn btn-accent flex-1">{failed ? 'Retake aptitude test' : 'Take aptitude test'} <span>→</span></button>}
            <button onClick={() => onStartInterview(domain)} disabled={!passed} className={`btn flex-1 ${passed ? 'btn-accent' : ''}`}>
              Begin AI interview <span>→</span>
            </button>
          </div>
          {!passed && <p className="mono-label text-[var(--ink-mute)] mt-3 normal-case">The interview unlocks after you score 19/25 or more.</p>}
        </section>

        <section className="p-6 md:p-10 space-y-6 animate-fade-up">
          <div className="cell p-5">
            <p className="mono-label text-[var(--ink-mute)] mb-3">Aptitude status</p>
            {aptitude ? (
              <>
                <p className="display text-6xl" style={{ color: passed ? 'var(--ok)' : 'var(--danger)' }}>{aptitude.score}<span className="text-2xl text-[var(--ink-mute)]">/{aptitude.total}</span></p>
                <p className="mono-label mt-2" style={{ color: passed ? 'var(--ok)' : 'var(--danger)' }}>{passed ? '● Qualified for interview' : '● Below 19 — retake needed'}</p>
              </>
            ) : <p className="mono-label text-[var(--ink-mute)] normal-case">Not taken yet.</p>}
          </div>

          <div className="cell p-5">
            <div className="flex items-center justify-between mb-4">
              <p className="mono-label text-[var(--ink-mute)]">Your resume</p>
              <button onClick={onEditResume} className="mono-label text-[var(--accent)] underline underline-offset-4">Update</button>
            </div>
            {resumeSummary?.headline && <p className="text-sm text-[var(--ink-dim)] mb-4">{resumeSummary.headline}</p>}
            <div className="flex flex-wrap gap-2 mb-3">
              {(resumeSummary?.skills || []).slice(0, 10).map((s, i) => <span key={i} className="mono-label border border-[var(--line-strong)] px-2 py-0.5 normal-case text-[10px]">{s}</span>)}
            </div>
            <p className="mono-label text-[var(--ink-mute)]">{(resumeSummary?.projects || []).length} project(s) loaded</p>
          </div>
        </section>
      </div>
    </Frame>
  );
}