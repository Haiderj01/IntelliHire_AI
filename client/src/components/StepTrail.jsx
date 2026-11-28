import React from 'react';

const STEPS = [
  { id: 1, label: 'Upload Resume' },
  { id: 2, label: 'Configure Role' },
  { id: 3, label: 'Live Interview' },
  { id: 4, label: 'Report' },
];

export default function StepTrail({ current }) {
  return (
    <div className="flex items-center gap-2 font-mono text-[11px] tracking-widest">
      {STEPS.map((s, i) => (
        <React.Fragment key={s.id}>
          <div className="flex items-center gap-2">
            <span
              className="w-6 h-6 rounded-full border flex items-center justify-center transition-colors"
              style={{
                borderColor: s.id <= current ? 'var(--accent)' : 'var(--line-strong)',
                color: s.id <= current ? 'var(--accent-strong)' : 'var(--ink-mute)',
                background: s.id === current ? 'var(--accent-soft)' : 'transparent',
              }}
            >
              {String(s.id).padStart(2, '0')}
            </span>
            <span
              className="hidden md:inline uppercase"
              style={{ color: s.id <= current ? 'var(--ink)' : 'var(--ink-mute)' }}
            >
              {s.label}
            </span>
          </div>
          {i < STEPS.length - 1 && (
            <span className="w-6 h-px" style={{ background: 'var(--line-strong)' }} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}
