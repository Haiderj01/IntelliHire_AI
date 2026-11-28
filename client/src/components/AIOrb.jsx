import React from 'react';

export default function AIOrb({ size = 64, pulse = true, className = '' }) {
  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: 'conic-gradient(from 0deg, var(--accent), var(--accent-strong), var(--accent-2), var(--accent))',
          filter: 'blur(3px)',
          opacity: 0.9,
          animation: pulse ? 'orb-spin 7s linear infinite' : 'none',
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          inset: Math.max(3, size * 0.06),
          background: 'var(--glass-bg-strong)',
          border: '1px solid var(--glass-border)',
          backdropFilter: 'blur(6px)',
        }}
      />
      <div
        className="relative rounded-full"
        style={{
          width: size * 0.26,
          height: size * 0.26,
          background: 'var(--accent)',
          boxShadow: '0 0 14px var(--accent)',
          animation: pulse ? 'pulse-glow 2.4s ease-in-out infinite' : 'none',
        }}
      />
    </div>
  );
}