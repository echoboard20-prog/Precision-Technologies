import React from 'react';

interface LionEmblemProps {
  className?: string;
}

/**
 * Virtual Bridge Connect geometric white-and-crimson lion emblem SVG.
 */
export const LionEmblem: React.FC<LionEmblemProps> = ({ className = 'w-9 h-9' }) => {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Virtual Bridge Connect Lion Emblem"
    >
      {/* Outer Charcoal Hex Shield */}
      <path
        d="M32 3L57 16.5V43.5L32 61L7 43.5V16.5L32 3Z"
        fill="#141417"
        stroke="#27272a"
        strokeWidth="2"
      />
      {/* Crimson Inner Crest Accent */}
      <path
        d="M32 7L53 18.5V41.5L32 56.5L11 41.5V18.5L32 7Z"
        stroke="#dc2626"
        strokeWidth="1.2"
        strokeOpacity="0.65"
      />
      {/* Lion Geometric Mane Crown & Cheeks (Pure White) */}
      <path
        d="M32 11L40 16L48 15L45 24L51 30L44 37L41 47L32 52L23 47L20 37L13 30L19 24L16 15L24 16L32 11Z"
        fill="#ffffff"
      />
      {/* Inner Faceted Face Cutouts (Obsidian) */}
      <path
        d="M32 17L38 22L42 29L38 38L32 45L26 38L22 29L26 22L32 17Z"
        fill="#09090b"
      />
      {/* Brow Bridge (White) */}
      <path
        d="M23 26L32 23L41 26L38 30L32 28L26 30L23 26Z"
        fill="#ffffff"
      />
      {/* Sharp Crimson Eyes */}
      <polygon points="24,28.5 30,30.5 25.5,32" fill="#dc2626" />
      <polygon points="40,28.5 34,30.5 38.5,32" fill="#dc2626" />
      {/* Nose & Snout Bridge */}
      <path
        d="M30.5 31H33.5L35 37L32 40L29 37L30.5 31Z"
        fill="#e4e4e7"
      />
      {/* Crimson Chin / Fang Accent */}
      <path d="M28 41.5L32 44.5L36 41.5L32 42.8L28 41.5Z" fill="#dc2626" />
    </svg>
  );
};
