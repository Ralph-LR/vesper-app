import React, { useEffect } from 'react';

interface VesperXSplashProps {
  onComplete: () => void;
}

/**
 * 1.5-second 60 FPS cinematic splash on pure black with glossy metallic "X" emblem
 * Pure CSS + SVG (compositor-only transform & opacity).
 */
export const VesperXSplash: React.FC<VesperXSplashProps> = ({ onComplete }) => {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 1500);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      aria-hidden="true"
      className="vesperx-splash-overlay fixed inset-0 z-[200] flex items-center justify-center overflow-hidden bg-black"
    >
      {/* Subtle radial silver halo */}
      <div
        className="pointer-events-none absolute h-[420px] w-[420px] rounded-full blur-[90px]"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 45%, transparent 72%)',
        }}
      />

      {/* Expanding light impulse ring */}
      <div className="vesperx-splash-pulse pointer-events-none absolute h-44 w-44 rounded-full border border-white/25" />

      {/* Glossy architectural "X" emblem */}
      <div className="vesperx-splash-emblem relative flex flex-col items-center">
        <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-[28px] border border-white/20 bg-gradient-to-b from-white/[0.14] via-white/[0.04] to-black shadow-[inset_0_1px_0_0_rgba(255,255,255,0.35),0_28px_80px_rgba(0,0,0,0.95)]">
          {/* Specular diagonal sweep */}
          <div
            className="vesperx-splash-sheen pointer-events-none absolute inset-y-[-20%] left-0 w-16"
            style={{
              background:
                'linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)',
            }}
          />

          <svg
            viewBox="0 0 64 64"
            className="relative z-10 h-16 w-16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="vxSplashMetal" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="48%" stopColor="#E4E4E7" />
                <stop offset="100%" stopColor="#71717A" />
              </linearGradient>
            </defs>
            <path
              d="M12 12L52 52M52 12L36 28M28 36L12 52"
              stroke="url(#vxSplashMetal)"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <p className="mt-5 font-display text-[15px] font-bold tracking-[0.34em] text-white/90">
          VESPERX
        </p>
      </div>
    </div>
  );
};

interface VesperXProCeremonyProps {
  targetUsername: string;
  onComplete: () => void;
}

/**
 * 3.5-second cinematic VesperX Pro activation overlay triggered from @slims Admin panel.
 */
export const VesperXProCeremony: React.FC<VesperXProCeremonyProps> = ({
  targetUsername,
  onComplete,
}) => {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 3500);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="vesperx-pro-overlay fixed inset-0 z-[210] flex items-center justify-center overflow-hidden bg-black/96 backdrop-blur-xl"
    >
      <div
        className="pointer-events-none absolute h-[540px] w-[540px] rounded-full blur-[110px]"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.22) 0%, rgba(212,212,216,0.06) 46%, transparent 72%)',
        }}
      />

      <div className="vesperx-pro-ring-1 pointer-events-none absolute h-48 w-48 rounded-full border border-white/30" />
      <div className="vesperx-pro-ring-2 pointer-events-none absolute h-48 w-48 rounded-full border border-white/20" />

      <div className="vesperx-pro-emblem relative flex flex-col items-center px-6 text-center">
        <div className="relative flex h-32 w-32 items-center justify-center overflow-hidden rounded-[32px] border border-white/30 bg-gradient-to-b from-white/20 via-white/[0.06] to-black shadow-[inset_0_1px_0_0_rgba(255,255,255,0.45),0_32px_96px_rgba(255,255,255,0.12)]">
          <div
            className="vesperx-splash-sheen pointer-events-none absolute inset-y-[-20%] left-0 w-20"
            style={{
              background:
                'linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)',
            }}
          />
          <svg
            viewBox="0 0 64 64"
            className="relative z-10 h-18 w-18"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="vxProMetal" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="50%" stopColor="#F4F4F5" />
                <stop offset="100%" stopColor="#A1A1AA" />
              </linearGradient>
            </defs>
            <path
              d="M12 12L52 52M52 12L36 28M28 36L12 52"
              stroke="url(#vxProMetal)"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <p className="vesperx-metallic-text mt-6 font-display text-[28px] font-extrabold tracking-[0.18em]">
          VESPERX PRO
        </p>
        <p className="mt-2 font-mono text-[13px] text-neutral-300">
          Статус активирован для @{targetUsername}
        </p>
      </div>
    </div>
  );
};
