import React from 'react';

export type RankEmblemProps = {
  rank: number;
};

export const RankEmblem: React.FC<RankEmblemProps> = ({ rank }) => {
  if (rank === 1) {
    // #1: Geometric Crowned Hexagon Crest (Gold #FFD166) with soft glow
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        className="shrink-0"
        aria-label="1st place emblem"
        style={{ filter: 'drop-shadow(0 0 4px rgba(255, 209, 102, 0.65))' }}
      >
        <polygon
          points="10,2 17,6 17,14 10,18 3,14 3,6"
          fill="rgba(255, 209, 102, 0.16)"
          stroke="#FFD166"
          strokeWidth="1.25"
          strokeLinejoin="miter"
        />
        <path
          d="M6.2 13 L6.9 8.2 L10 10.6 L13.1 8.2 L13.8 13 Z"
          fill="#FFD166"
          fillOpacity="0.9"
        />
        <polygon points="10,5.2 11.1,6.5 10,7.8 8.9,6.5" fill="#FFD166" />
      </svg>
    );
  }

  if (rank === 2) {
    // #2: Double-Chevron Diamond Shield (Silver #CBD5E1)
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        className="shrink-0"
        aria-label="2nd place emblem"
      >
        <polygon
          points="10,2 16.5,5.2 15.4,13.6 10,18 4.6,13.6 3.5,5.2"
          fill="rgba(203, 213, 225, 0.14)"
          stroke="#CBD5E1"
          strokeWidth="1.25"
          strokeLinejoin="miter"
        />
        <path
          d="M6.6 9.6 L10 6.4 L13.4 9.6"
          fill="none"
          stroke="#CBD5E1"
          strokeWidth="1.45"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <path
          d="M6.6 13.1 L10 9.9 L13.4 13.1"
          fill="none"
          stroke="#CBD5E1"
          strokeWidth="1.45"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </svg>
    );
  }

  if (rank === 3) {
    // #3: Tri-Faceted Star Medallion (Bronze #E09F67)
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        className="shrink-0"
        aria-label="3rd place emblem"
      >
        <polygon
          points="6.7,2.4 13.3,2.4 17.6,6.7 17.6,13.3 13.3,17.6 6.7,17.6 2.4,13.3 2.4,6.7"
          fill="rgba(224, 159, 103, 0.14)"
          stroke="#E09F67"
          strokeWidth="1.25"
          strokeLinejoin="miter"
        />
        <polygon
          points="10,5.2 11.7,9.3 14.8,13.1 10,11.4 5.2,13.1 8.3,9.3"
          fill="#E09F67"
          fillOpacity="0.9"
        />
      </svg>
    );
  }

  return null;
};
