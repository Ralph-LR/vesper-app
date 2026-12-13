import React, { useEffect } from 'react';
import { VesperLogo } from './VesperLogo';

interface VesperXSplashProps {
  onComplete: () => void;
}

/**
 * 1.5-second 60 FPS cinematic welcome splash on pure black with glossy metallic "VX" monogram.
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

      {/* Unified architectural "VX" emblem */}
      <div className="vesperx-splash-emblem relative flex flex-col items-center">
        <VesperLogo size="xl" variant="ceremony" sheen />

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
        <VesperLogo size="2xl" variant="pro" sheen />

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
