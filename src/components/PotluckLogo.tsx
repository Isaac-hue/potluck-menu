import React from 'react';

export const PotluckLogo: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 560 116"
    className={className}
    role="img"
    aria-label="POTLUCK"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      {/* P: Pink with lime dots */}
      <pattern id="pat-p" width="16" height="16" patternUnits="userSpaceOnUse">
        <rect width="16" height="16" fill="#FF4FA3" />
        <circle cx="5" cy="5" r="2.6" fill="#8CE83A" />
        <circle cx="13" cy="12" r="2.2" fill="#8CE83A" />
      </pattern>
      {/* O: Sky blue with yellow sunburst stripes */}
      <pattern id="pat-o" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
        <rect width="12" height="12" fill="#2EA6E8" />
        <rect width="4" height="12" fill="#FFD43B" />
      </pattern>
      {/* t: Tangerine with dark spots */}
      <pattern id="pat-t" width="14" height="14" patternUnits="userSpaceOnUse">
        <rect width="14" height="14" fill="#FF5A2C" />
        <circle cx="4" cy="4" r="2.2" fill="#1A1715" />
        <circle cx="11" cy="10" r="1.9" fill="#1A1715" />
      </pattern>
      {/* L: Purple vertical stripes */}
      <pattern id="pat-l" width="10" height="10" patternUnits="userSpaceOnUse">
        <rect width="10" height="10" fill="#8A3FFC" />
        <rect width="4" height="10" fill="#D946EF" />
      </pattern>
      {/* U: Sky blue with red-orange dots */}
      <pattern id="pat-u" width="15" height="15" patternUnits="userSpaceOnUse">
        <rect width="15" height="15" fill="#22A7F0" />
        <circle cx="5" cy="5" r="2.4" fill="#FF4D2E" />
        <circle cx="12" cy="12" r="2.2" fill="#FF4D2E" />
      </pattern>
      {/* C: Red-orange with blue stripes */}
      <pattern id="pat-c" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-25)">
        <rect width="12" height="12" fill="#EF4444" />
        <rect width="4.5" height="12" fill="#2EA6E8" />
      </pattern>
      {/* K: Lime green with white polka dots */}
      <pattern id="pat-k" width="15" height="15" patternUnits="userSpaceOnUse">
        <rect width="15" height="15" fill="#57C82E" />
        <circle cx="5" cy="5" r="2.5" fill="#FFFDF8" />
        <circle cx="12" cy="12" r="2.1" fill="#FFFDF8" />
      </pattern>
    </defs>

    {/* P */}
    <g transform="translate(8, 12) rotate(-3)">
      <text
        x="0"
        y="78"
        fontFamily="'Fredoka', sans-serif"
        fontWeight="700"
        fontSize="94"
        fill="url(#pat-p)"
        stroke="#1A1715"
        strokeWidth="5"
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        P
      </text>
    </g>
    {/* O */}
    <g transform="translate(76, 16) rotate(3)">
      <text
        x="0"
        y="78"
        fontFamily="'Fredoka', sans-serif"
        fontWeight="700"
        fontSize="92"
        fill="url(#pat-o)"
        stroke="#1A1715"
        strokeWidth="5"
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        O
      </text>
    </g>
    {/* t */}
    <g transform="translate(158, 10) rotate(-2)">
      <text
        x="0"
        y="80"
        fontFamily="'Fredoka', sans-serif"
        fontWeight="700"
        fontSize="96"
        fill="url(#pat-t)"
        stroke="#1A1715"
        strokeWidth="5"
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        t
      </text>
    </g>
    {/* L */}
    <g transform="translate(216, 14) rotate(2)">
      <text
        x="0"
        y="78"
        fontFamily="'Fredoka', sans-serif"
        fontWeight="700"
        fontSize="94"
        fill="url(#pat-l)"
        stroke="#1A1715"
        strokeWidth="5"
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        L
      </text>
    </g>
    {/* U */}
    <g transform="translate(284, 15) rotate(-2.5)">
      <text
        x="0"
        y="78"
        fontFamily="'Fredoka', sans-serif"
        fontWeight="700"
        fontSize="94"
        fill="url(#pat-u)"
        stroke="#1A1715"
        strokeWidth="5"
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        U
      </text>
    </g>
    {/* C */}
    <g transform="translate(366, 12) rotate(3)">
      <text
        x="0"
        y="78"
        fontFamily="'Fredoka', sans-serif"
        fontWeight="700"
        fontSize="94"
        fill="url(#pat-c)"
        stroke="#1A1715"
        strokeWidth="5"
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        C
      </text>
    </g>
    {/* K */}
    <g transform="translate(446, 14) rotate(-2)">
      <text
        x="0"
        y="78"
        fontFamily="'Fredoka', sans-serif"
        fontWeight="700"
        fontSize="94"
        fill="url(#pat-k)"
        stroke="#1A1715"
        strokeWidth="5"
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        K
      </text>
    </g>
  </svg>
);

export const SmileyEggDoodle: React.FC<{ className?: string }> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
    <ellipse cx="40" cy="44" rx="28" ry="30" fill="#FFFDF8" stroke="#1A1715" strokeWidth="3.2" />
    <path
      d="M25 32 C25 18, 55 18, 55 32 C55 40, 25 40, 25 32 Z"
      fill="#FFD43B"
      stroke="#1A1715"
      strokeWidth="2.8"
    />
    <path d="M31 24 Q40 16 49 24" fill="none" stroke="#FF5A2C" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="31" cy="49" r="3" fill="#1A1715" />
    <circle cx="49" cy="49" r="3" fill="#1A1715" />
    <path
      d="M32 57 Q40 65 48 57"
      fill="none"
      stroke="#FF4FA3"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
  </svg>
);
