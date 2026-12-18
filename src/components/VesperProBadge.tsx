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
 * Restrained dark-graphite metallic VesperX PRO badge with animated diagonal sheen,
 * brushed silver border, and crisp monochrome typography.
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
      className={`vesperx-pro-badge relative inline-flex shrink-0 items-center overflow-hidden border border-white/25 bg-gradient-to-br from-[#232327] via-[#121215] to-[#1f1f23] font-mono font-bold uppercase text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.45)] ${s.wrap} ${className}`}
    >
      {/* Animated metallic sheen sweep */}
      <span
        aria-hidden="true"
        className="vesperx-pro-badge-sheen pointer-events-none absolute inset-y-0 -left-full w-full bg-gradient-to-r from-transparent via-white/25 to-transparent"
      />
      <Crown className={`relative z-10 shrink-0 text-zinc-200 ${s.icon}`} />
      <span className="relative z-10 bg-gradient-to-b from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
        {label}
      </span>
    </span>
  );
};
