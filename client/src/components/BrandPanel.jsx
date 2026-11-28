import React from "react";
import AIOrb from "./AIOrb.jsx";

export default function BrandPanel() {
  return (
    <div className="relative flex h-full flex-col justify-between px-10 py-12 lg:px-16 lg:py-16 text-[var(--ink)] overflow-hidden">
      <div className="flex items-center gap-2 text-sm font-semibold tracking-tight">
        <AIOrb size={28} />
        IntelliHire AI
      </div>

      <div className="max-w-xl">
        <span className="badge-dark inline-flex items-center gap-2 px-4 py-1.5 text-xs font-semibold mb-6">
          🎯 Backed by resume-grounded AI
        </span>

        <h1 className="text-[clamp(2.75rem,5vw,4.25rem)] font-display font-semibold leading-[1.05] tracking-tight">
          From resume,
          <br />
          <span style={{ color: 'var(--accent)' }}>to real interview.</span>
        </h1>

        <p className="mt-6 max-w-md text-lg leading-relaxed text-[var(--ink-dim)]">
          Aegis reads your resume, then interviews you like a senior panel
          would — grounded in what you've actually built, and unwilling to
          let a vague answer slide.
        </p>

        <div className="mt-10 aspect-[4/3] w-full max-w-md overflow-hidden rounded-2xl glass-panel p-6 flex items-center justify-center">
          <svg viewBox="0 0 400 300" className="h-full w-full" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Abstract interview panel graphic">
            <circle cx="130" cy="120" r="70" fill="var(--accent)" opacity="0.9" />
            <rect x="210" y="70" width="140" height="100" rx="18" fill="var(--ink)" opacity="0.9" />
            <line x1="40" y1="230" x2="360" y2="230" stroke="var(--ink)" strokeOpacity="0.2" strokeWidth="2" />
            <circle cx="70" cy="230" r="6" fill="var(--accent)" />
            <circle cx="330" cy="230" r="6" fill="var(--ink)" />
          </svg>
        </div>
      </div>

      <p className="text-sm text-[var(--ink-mute)]">
        Resume-grounded questions · no repeats · 40+ minute sessions
      </p>
    </div>
  );
}