import React from 'react';
import Frame, { PageTitle } from '../components/Frame.jsx';

const fmtDur = (s = 0) => `${Math.floor(s / 60)}m ${Math.floor(s % 60)}s`;
const verdictColor = { 'Strong Hire': 'var(--ok)', Hire: 'var(--ok)', 'Lean Hire': 'var(--ink)', 'Lean No Hire': 'var(--danger)', 'No Hire': 'var(--danger)' };

export default function Report({ report, meta, onReturn }) {
  if (!report) return null;
  const color = verdictColor[report.verdict] || 'var(--ink)';
  const proc = report.proctoring || meta?.proctoring || { strikes: 0, terminated: false };
  const asked = meta?.history?.filter((h) => h.role === 'ai').length || 0;
  const unanswered = meta?.history?.filter((h) => h.role === 'user' && h.text.startsWith('[No answer')).length || 0;

  return (
    <Frame cells={[meta?.domain]} action={{ label: 'Dashboard', onClick: onReturn }}>
      <PageTitle eyebrow="§ 05 — Debrief" title="Interview report" sub={`${meta?.domain} · ${fmtDur(meta?.durationSeconds)} · ${asked} questions · ${unanswered} unanswered`} />

      <div className="grid lg:grid-cols-[1fr_2fr] border-b border-[var(--line-strong)]">
        <div className="p-6 md:p-10 lg:border-r border-[var(--line-strong)] animate-fade-up">
          <p className="mono-label text-[var(--ink-mute)] mb-2">Overall score</p>
          <p className="display text-[8rem] leading-none" style={{ color }}>{report.overallScore ?? '—'}</p>
          <p className="callout inline-block mt-4" style={{ background: color }}>{report.verdict}</p>
        </div>
        <div className="p-6 md:p-10 animate-fade-up">
          <p className="mono-label text-[var(--ink-mute)] mb-3">Summary</p>
          <p className="leading-relaxed text-[var(--ink-dim)]">{report.summary}</p>
          <div className="mt-6 flex gap-3 flex-wrap">
            <span className="mono-label border border-[var(--line-strong)] px-3 py-1.5 normal-case" style={{ color: proc.strikes ? 'var(--danger)' : 'var(--ok)' }}>● Proctoring: {proc.strikes} multi-person strike(s){proc.terminated ? ' · terminated' : ''}</span>
          </div>
        </div>
      </div>

      {!!report.categories?.length && (
        <div className="p-6 md:p-10 border-b border-[var(--line-strong)]">
          <p className="mono-label text-[var(--ink-mute)] mb-5">Category breakdown</p>
          <div className="grid md:grid-cols-2 gap-x-10 gap-y-5">
            {report.categories.map((c, i) => (
              <div key={i}>
                <div className="flex justify-between mono-label normal-case mb-1.5"><span>{c.name}</span><span>{c.score}/100</span></div>
                <div className="h-2 border border-[var(--line-strong)]"><div className="h-full bg-[var(--accent)]" style={{ width: `${c.score}%` }} /></div>
                {c.note && <p className="text-xs text-[var(--ink-mute)] mt-1.5">{c.note}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-3 flex-1">
        {[['Strengths', report.strengths, 'var(--ok)'], ['Areas to improve', report.improvements, 'var(--accent)'], ['Flagged', report.redFlags, 'var(--danger)']].map(([t, list, c], i) => (
          <div key={t} className={`p-6 md:p-10 ${i < 2 ? 'md:border-r' : ''} border-[var(--line-strong)]`}>
            <p className="mono-label mb-4" style={{ color: c }}>{t}</p>
            {list?.length ? <ul className="space-y-2 text-sm text-[var(--ink-dim)]">{list.map((s, k) => <li key={k}>— {s}</li>)}</ul> : <p className="mono-label text-[var(--ink-mute)] normal-case">Nothing to show.</p>}
          </div>
        ))}
      </div>
    </Frame>
  );
}