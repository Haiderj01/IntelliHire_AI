import React, { useEffect, useState } from 'react';

export function Logo({ size = 30 }) {
  return (
    <div className="flex items-center gap-3">
      <svg width={size} height={size} viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
        <path d="M17 3l12 7v14l-12 7-12-7V10z" />
        <path d="M5 10l12 7 12-7M17 17v14" />
        <path d="M11 6.5l12 7" strokeDasharray="2 2" />
      </svg>
      <span className="font-display font-extrabold text-[22px] tracking-[-0.04em] uppercase leading-none">IntelliHire AI</span>
    </div>
  );
}

/**
 * Page chrome copied from the reference site: 1px outer frame, header made of
 * bordered cells, ruler ticks, "+" corner crosshairs and (optionally) a red
 * cursor crosshair with a live X/Y pixel read-out.
 *   cells  : array of small labels shown as header cells
 *   action : { label, onClick } -> red call-to-action cell on the far right
 */
export default function Frame({ cells = [], action, crosshair = false, children }) {
  const [pt, setPt] = useState(null);

  useEffect(() => {
    if (!crosshair) return undefined;
    let raf = 0;
    const move = (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setPt({ x: e.clientX, y: e.clientY }));
    };
    const leave = () => setPt(null);
    window.addEventListener('mousemove', move);
    document.addEventListener('mouseleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', move);
      document.removeEventListener('mouseleave', leave);
    };
  }, [crosshair]);

  return (
    <div className="frame-root">
      <div className="frame">
        <header className="flex items-stretch border-b border-[var(--line-strong)] bg-[rgba(242,240,233,.85)] sticky top-0 z-30">
          <div className="px-6 py-4 flex items-center flex-1"><Logo /></div>
          {cells.map((c, i) => (
            <div key={i} className="hidden md:flex items-center px-8 mono-label min-w-[150px] border-l border-[var(--line-strong)]">
              {c}
            </div>
          ))}
          {action && (
            <button
              onClick={action.onClick}
              className="mono-label px-8 border-l border-[var(--line-strong)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors flex items-center gap-4 min-w-[150px] justify-between"
            >
              {action.label} <span>→</span>
            </button>
          )}
        </header>
        <div className="ruler-x" />
        <span className="crosshair" style={{ left: 8, top: 66 }}>+</span>
        <span className="crosshair" style={{ right: 8, top: 66 }}>+</span>
        <span className="crosshair" style={{ left: 8, bottom: 4 }}>+</span>
        <span className="crosshair" style={{ right: 8, bottom: 4 }}>+</span>
        <div className="flex-1 flex flex-col relative">{children}</div>
      </div>

      {crosshair && pt && (
        <div className="fixed z-50 pointer-events-none hidden md:block" style={{ left: pt.x, top: pt.y }}>
          <span className="absolute -translate-x-1/2 -translate-y-1/2 text-[var(--accent)] font-mono text-xl leading-none">+</span>
          <span className="absolute left-3 top-3 font-mono text-[9px] leading-tight text-[var(--ink)] whitespace-pre">{`X:${Math.round(pt.x)}PX\nY:${Math.round(pt.y)}PX`}</span>
        </div>
      )}
    </div>
  );
}

/** Page title block: mono eyebrow + giant uppercase headline over the blueprint grid. */
export function PageTitle({ eyebrow, title, sub }) {
  return (
    <div className="px-6 md:px-10 pt-10 pb-8 border-b border-[var(--line-strong)] grid-bg">
      <span className="eyebrow">{eyebrow}</span>
      <h1 className="display text-[clamp(2.4rem,6.2vw,5.2rem)] mt-4 max-w-[18ch]">{title}</h1>
      {sub && <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-[var(--ink-dim)]">{sub}</p>}
    </div>
  );
}