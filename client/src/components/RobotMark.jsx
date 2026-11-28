import React from 'react';

/**
 * A minimal, line-art robot glyph built entirely from strokes so it reads as
 * a schematic / circuit diagram rather than a cartoon mascot. Used as the
 * signature motif of the product, drifting quietly through the background.
 */
export default function RobotMark({ size = 120, opacity = 1, eyeDelay = '0s' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      style={{ opacity }}
      aria-hidden="true"
    >
      {/* antenna */}
      <line x1="50" y1="6" x2="50" y2="16" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="50" cy="4" r="2.4" stroke="currentColor" strokeWidth="1.4" />

      {/* head */}
      <rect x="30" y="16" width="40" height="30" rx="9" stroke="currentColor" strokeWidth="1.4" />
      <circle
        cx="41" cy="31" r="3.6"
        fill="currentColor"
        style={{ animation: `eye-pulse 3.4s ease-in-out infinite`, animationDelay: eyeDelay }}
      />
      <circle
        cx="59" cy="31" r="3.6"
        fill="currentColor"
        style={{ animation: `eye-pulse 3.4s ease-in-out infinite`, animationDelay: eyeDelay }}
      />

      {/* neck */}
      <line x1="50" y1="46" x2="50" y2="53" stroke="currentColor" strokeWidth="1.4" />

      {/* torso */}
      <rect x="22" y="53" width="56" height="38" rx="10" stroke="currentColor" strokeWidth="1.4" />
      {/* torso core */}
      <circle cx="50" cy="72" r="8" stroke="currentColor" strokeWidth="1.4" />
      <circle
        cx="50" cy="72" r="2.6"
        fill="currentColor"
        style={{ animation: `eye-pulse 2.6s ease-in-out infinite`, animationDelay: eyeDelay }}
      />

      {/* shoulder lines / arms */}
      <line x1="22" y1="63" x2="8" y2="63" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="6" cy="63" r="2" stroke="currentColor" strokeWidth="1.4" />
      <line x1="78" y1="63" x2="92" y2="63" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="94" cy="63" r="2" stroke="currentColor" strokeWidth="1.4" />

      {/* circuit details on torso */}
      <path d="M30 82 h10 M60 82 h10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}
