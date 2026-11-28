import React from 'react';

/**
 * Warm cream backdrop with a fine graph-paper grid and soft coral glow
 * blobs — matching the reference site's look. Glass-panel cards float
 * on top of this.
 */
export default function AnimatedBackground({ variant = 'ambient', className = '' }) {
  const isHero = variant === 'hero';

  return (
    <div className={`pointer-events-none fixed inset-0 overflow-hidden -z-10 ${className}`}>
      {/* base cream wash */}
      <div className="absolute inset-0" style={{ background: 'var(--bg)' }} />

      {/* graph-paper grid, like the reference site */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(rgba(17,17,17,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(17,17,17,0.05) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      {/* soft coral glow blobs */}
      <div
        className="absolute rounded-full blur-3xl"
        style={{
          width: isHero ? 560 : 420, height: isHero ? 560 : 420,
          top: '-14%', left: isHero ? '52%' : '64%',
          background: 'radial-gradient(circle, rgba(255,106,61,0.20), transparent 70%)',
          animation: 'blob-drift 18s ease-in-out infinite',
        }}
      />
      <div
        className="absolute rounded-full blur-3xl"
        style={{
          width: isHero ? 460 : 360, height: isHero ? 460 : 360,
          bottom: '-16%', left: isHero ? '2%' : '-8%',
          background: 'radial-gradient(circle, rgba(20,18,15,0.06), transparent 70%)',
          animation: 'blob-drift-rev 20s ease-in-out infinite',
        }}
      />
      <div
        className="absolute rounded-full blur-3xl"
        style={{
          width: 320, height: 320,
          top: '40%', right: isHero ? '-6%' : '-10%',
          background: 'radial-gradient(circle, rgba(255,106,61,0.14), transparent 70%)',
          animation: 'blob-drift 22s ease-in-out infinite reverse',
        }}
      />

      {/* faint signal lines for texture */}
      <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
        <path d="M 0 120 C 200 60, 340 220, 560 140 S 900 40, 1200 160" stroke="rgba(17,17,17,0.06)" strokeWidth="1.5" fill="none" />
        <path
          d="M 0 120 C 200 60, 340 220, 560 140 S 900 40, 1200 160"
          stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="6 234" fill="none"
          style={{ animation: 'signal-travel 7s linear infinite' }}
        />
      </svg>

      {/* vignette so edges stay soft, not dark */}
      <div className="absolute inset-0" style={{ boxShadow: 'inset 0 0 200px 60px rgba(255,247,242,0.6)' }} />
    </div>
  );
}