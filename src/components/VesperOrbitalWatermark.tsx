import React, { useId } from 'react';

/**
 * Full-viewport atmospheric VESPERX Big Logo watermark inspired by SpaceX aerospace
 * typography with elongated orbital arcs, gentle opacity breathing (0.036-0.052),
 * and a delicate diagonal metallic shimmer sweeping across the V & X arcs every ~7.6s.
 */
export const VesperOrbitalWatermark: React.FC = () => {
  const uid = useId();
  const strokeGradId = `${uid}-stroke`;
  const arcGradId = `${uid}-arc`;
  const shimmerMaskId = `${uid}-shimmer-mask`;
  const shimmerBeamId = `${uid}-shimmer-beam`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 flex select-none items-center justify-center overflow-hidden"
    >
      {/* Drifting Ambient Mesh Glow: deep dark-graphite + subtle silver-blue light orbs */}
      <div
        className="vesperx-mesh-orb-a absolute -left-[12%] -top-[18%] h-[68vh] w-[58vw] max-w-[920px] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(130,168,224,0.085) 0%, rgba(72,88,118,0.05) 42%, transparent 74%)',
        }}
      />
      <div
        className="vesperx-mesh-orb-b absolute -bottom-[22%] -right-[10%] h-[72vh] w-[62vw] max-w-[980px] rounded-full blur-[140px]"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(168,192,230,0.075) 0%, rgba(56,64,82,0.055) 45%, transparent 74%)',
        }}
      />
      <div
        className="vesperx-mesh-orb-c absolute left-1/2 top-1/2 h-[56vh] w-[72vw] max-w-[1100px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[135px]"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(212,224,242,0.048) 0%, rgba(120,132,158,0.022) 48%, transparent 74%)',
        }}
      />

      {/* Base breathing orbital vector wordmark (70vw desktop) */}
      <div className="relative flex w-[88vw] max-w-[1180px] items-center justify-center md:w-[70vw]">
        <svg
          viewBox="0 0 1200 280"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="vesperx-watermark-breathe h-auto w-full"
        >
          <defs>
            <linearGradient id={strokeGradId} x1="0" y1="60" x2="1200" y2="220" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#A1A1AA" />
              <stop offset="35%" stopColor="#F4F4F5" />
              <stop offset="68%" stopColor="#E4E4E7" />
              <stop offset="100%" stopColor="#FFFFFF" />
            </linearGradient>

            <linearGradient id={arcGradId} x1="820" y1="230" x2="1185" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#D4D4D8" stopOpacity="0.25" />
              <stop offset="48%" stopColor="#FFFFFF" stopOpacity="1" />
              <stop offset="100%" stopColor="#E4E4E7" stopOpacity="0.15" />
            </linearGradient>

            <linearGradient id={shimmerBeamId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="38%" stopColor="#E4E4E7" stopOpacity="0.4" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
              <stop offset="62%" stopColor="#E4E4E7" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>

            {/* Shared architectural VESPERX + SpaceX orbital geometry mask for diagonal shimmer */}
            <mask id={shimmerMaskId}>
              <g stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
                {/* V */}
                <path d="M52 92 L106 206 L160 92" />
                <path d="M36 74 C98 110 156 154 214 218" strokeWidth="2.4" />
                {/* E */}
                <path d="M226 92 H324 M226 149 H310 M226 206 H328 M226 92 V206" />
                {/* S */}
                <path d="M472 104 C462 94 446 92 426 92 H396 C374 92 362 103 362 120 C362 138 375 147 398 149 L440 152 C464 154 478 164 478 182 C478 198 463 206 438 206 H392 C374 206 362 201 354 192" />
                {/* P */}
                <path d="M518 206 V92 H592 C618 92 632 105 632 125 C632 146 618 159 592 159 H518" />
                {/* E */}
                <path d="M676 92 H774 M676 149 H760 M676 206 H778 M676 92 V206" />
                {/* R */}
                <path d="M820 206 V92 H894 C920 92 934 105 934 125 C934 146 920 158 894 158 H820 M882 158 L938 206" />
                {/* X primary descending leg + sweeping SpaceX-inspired orbital arc */}
                <path d="M988 92 L1106 206" strokeWidth="4" />
                <path d="M956 226 C1004 150 1074 84 1178 36" strokeWidth="4.2" />
                {/* Upper long horizon orbital trajectory arc */}
                <path d="M84 236 C410 18 820 4 1176 58" strokeWidth="2.2" />
              </g>
            </mask>
          </defs>

          {/* Outer delicate orbital horizon ring */}
          <path
            d="M84 236 C410 18 820 4 1176 58"
            stroke={`url(#${arcGradId})`}
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.72"
          />

          {/* Companion V-side orbital sweep */}
          <path
            d="M36 74 C98 110 156 154 214 218"
            stroke={`url(#${strokeGradId})`}
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.6"
          />

          {/* Architectural VESPERX precision vector letterforms */}
          <g
            stroke={`url(#${strokeGradId})`}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {/* V (faceted precision silhouette matching VesperLogo) */}
            <path d="M52 92 L106 206 L160 92" fill="rgba(255,255,255,0.08)" />
            <path d="M74 92 L106 164 L138 92" strokeWidth="1.4" opacity="0.65" />

            {/* E */}
            <path d="M226 92 H324 M226 149 H310 M226 206 H328 M226 92 V206" />

            {/* S */}
            <path d="M472 104 C462 94 446 92 426 92 H396 C374 92 362 103 362 120 C362 138 375 147 398 149 L440 152 C464 154 478 164 478 182 C478 198 463 206 438 206 H392 C374 206 362 201 354 192" />

            {/* P */}
            <path d="M518 206 V92 H592 C618 92 632 105 632 125 C632 146 618 159 592 159 H518" />

            {/* E */}
            <path d="M676 92 H774 M676 149 H760 M676 206 H778 M676 92 V206" />

            {/* R */}
            <path d="M820 206 V92 H894 C920 92 934 105 934 125 C934 146 920 158 894 158 H820 M882 158 L938 206" />

            {/* X: crisp descending bar + dramatic ascending SpaceX-like orbital curve */}
            <path d="M988 92 L1106 206" strokeWidth="2.6" />
            <path
              d="M956 226 C1004 150 1074 84 1178 36"
              stroke={`url(#${arcGradId})`}
              strokeWidth="3.2"
            />
          </g>

          {/* Animated diagonal metallic light shimmer traveling across V & X arcs every ~7.6s */}
          <g mask={`url(#${shimmerMaskId})`}>
            <rect
              x="0"
              y="-60"
              width="380"
              height="400"
              fill={`url(#${shimmerBeamId})`}
              className="vesperx-watermark-shimmer"
            />
          </g>
        </svg>
      </div>
    </div>
  );
};
