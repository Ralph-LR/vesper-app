import React from 'react';
import { Crown } from 'lucide-react';

interface VesperProBadgeProps {
  size?: 'xs' | 'sm' | 'md';
  label?: string;
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md', { wrap: string; icon: string }> = {
  xs: {
    wrap: 'gap-1 rounded-md px-1.5 py-0.5 text-[9.5px] tracking-[0.1em]',
    icon: 'h-2.5 w-2.5',
  },
  sm: {
    wrap: 'gap-1 rounded-md px-2 py-0.5 text-[10.5px] tracking-[0.11em]',
    icon: 'h-3 w-3',
  },
  md: {
    wrap: 'gap-1.5 rounded-lg px-2.5 py-1 text-[11px] tracking-[0.13em]',
    icon: 'h-3.5 w-3.5',
  },
};

/**
 * Luxury dark-graphite metallic VesperX PRO badge with animated diagonal shimmer,
 * champagne-silver rim, micro crown icon, and soft outer glow.
 */
export const VesperProBadge: React.FC<VesperProBadgeProps> = ({
  size = 'sm',
  label = 'PRO',
  className = '',
}) => {
  const s = SIZE_CLASSES[size];

  return (
    <span
      title="VesperX PRO"
      className={`vesperx-pro-badge relative inline-flex shrink-0 items-center overflow-hidden border border-[#e7d6ab]/45 bg-gradient-to-br from-[#23242b] via-[#131419] to-[#27262c] font-mono font-bold uppercase text-[#f6ecd0] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_0_16px_rgba(231,214,171,0.22)] ${s.wrap} ${className}`}
    >
      {/* Animated metallic sheen sweep */}
      <span
        aria-hidden="true"
        className="vesperx-pro-badge-sheen pointer-events-none absolute inset-y-0 -left-full w-full bg-gradient-to-r from-transparent via-[#fff8df]/40 to-transparent"
      />
      <Crown className={`relative z-10 shrink-0 text-[#f3dfa2] drop-shadow-[0_0_6px_rgba(243,223,162,0.55)] ${s.icon}`} />
      <span className="relative z-10 bg-gradient-to-b from-[#fffdf4] via-[#f5e6bf] to-[#cbb581] bg-clip-text text-transparent">
        {label}
      </span>
    </span>
  );
};
