import React from 'react';

export interface OceanHubLogoProps {
  className?: string;
}

/**
 * Custom geometric OceanHub brand emblem:
 * concentric orbital ring + flowing dual ocean wave + central hub node.
 */
export const OceanHubLogo: React.FC<OceanHubLogoProps> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Outer orbital arc */}
    <path
      d="M16 4C9.37258 4 4 9.37258 4 16C4 22.6274 9.37258 28 16 28C22.6274 28 28 22.6274 28 16C28 13.68 27.34 11.51 26.2 9.67"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    {/* Upper flowing ocean wave */}
    <path
      d="M8.5 16.5C10.4 13.9 13.1 13.9 15.1 16C17.1 18.1 19.9 18.1 22.5 15.2"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    {/* Lower harmonic wave */}
    <path
      d="M10.5 21.2C12.5 19.6 14.8 19.8 16.6 21.2C18.2 22.4 20.1 22.3 21.8 20.9"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeOpacity="0.82"
    />
    {/* Central orbital hub node */}
    <circle cx="22.5" cy="9.5" r="2.2" fill="currentColor" />
  </svg>
);
