import React, { useId } from 'react';

export type LevelTier = 'base' | 'reinforced' | 'faceted' | 'prestige';

export function getLevelTier(level: number): LevelTier {
  const safe = Math.max(1, Math.floor(level || 1));
  if (safe >= 15) return 'prestige';
  if (safe >= 10) return 'faceted';
  if (safe >= 5) return 'reinforced';
  return 'base';
}

interface VesperLevelIconProps {
  level: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const ICON_PX: Record<'xs' | 'sm' | 'md' | 'lg', number> = {
  xs: 15,
  sm: 17,
  md: 20,
  lg: 24,
};

/**
 * Minimalist geometric VesperX level emblem inspired by competitive rank crests.
 * Evolves across 4 visual tiers:
 * - 1–4:   Base single-contour hexagon
 * - 5–9:   Reinforced frame with chevron core & corner notches
 * - 10–14: Double-faceted layered prism with twin chevrons
 * - 15+:   Prestige multi-faceted crest with restrained cool-silver glow
 */
export const VesperLevelIcon: React.FC<VesperLevelIconProps> = ({
  level,
  size = 'sm',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const tier = getLevelTier(level);
  const px = ICON_PX[size];

  const strokeGradId = `vx-lvl-s-${uid}`;
  const fillGradId = `vx-lvl-f-${uid}`;
  const coreGradId = `vx-lvl-c-${uid}`;
  const glowFilterId = `vx-lvl-g-${uid}`;

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${
        tier === 'prestige'
          ? 'drop-shadow-[0_0_6px_rgba(226,232,240,0.42)]'
          : tier === 'faceted'
            ? 'drop-shadow-[0_0_4px_rgba(255,255,255,0.18)]'
            : ''
      } ${className}`}
    >
      <defs>
        <linearGradient id={strokeGradId} x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
          {tier === 'prestige' ? (
            <>
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="48%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#F8FAFC" />
            </>
          ) : tier === 'faceted' ? (
            <>
              <stop offset="0%" stopColor="#F4F4F5" />
              <stop offset="55%" stopColor="#A1A1AA" />
              <stop offset="100%" stopColor="#E4E4E7" />
            </>
          ) : tier === 'reinforced' ? (
            <>
              <stop offset="0%" stopColor="#E4E4E7" />
              <stop offset="100%" stopColor="#71717A" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#A1A1AA" />
              <stop offset="100%" stopColor="#52525B" />
            </>
          )}
        </linearGradient>

        <linearGradient id={fillGradId} x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
          {tier === 'prestige' ? (
            <>
              <stop offset="0%" stopColor="#272A32" />
              <stop offset="55%" stopColor="#121318" />
              <stop offset="100%" stopColor="#1D2028" />
            </>
          ) : tier === 'faceted' ? (
            <>
              <stop offset="0%" stopColor="#232328" />
              <stop offset="100%" stopColor="#0E0E12" />
            </>
          ) : tier === 'reinforced' ? (
            <>
              <stop offset="0%" stopColor="#1C1C21" />
              <stop offset="100%" stopColor="#0D0D10" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#16161A" />
              <stop offset="100%" stopColor="#0B0B0D" />
            </>
          )}
        </linearGradient>

        <linearGradient id={coreGradId} x1="12" y1="6" x2="12" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor={tier === 'prestige' ? '#CBD5E1' : '#A1A1AA'} />
        </linearGradient>

        {tier === 'prestige' && (
          <filter id={glowFilterId} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="0.9" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>

      {/* TIER 1: Levels 1–4 — Clean base contour */}
      {tier === 'base' && (
        <>
          <path
            d="M12 2.75L19.75 7.2V16.8L12 21.25L4.25 16.8V7.2L12 2.75Z"
            fill={`url(#${fillGradId})`}
            stroke={`url(#${strokeGradId})`}
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 13.6L12 10.2L15.5 13.6"
            stroke="#D4D4D8"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {/* TIER 2: Levels 5–9 — Reinforced frame + side notches + bold chevron */}
      {tier === 'reinforced' && (
        <>
          <path
            d="M12 2.4L20.1 7.05V16.95L12 21.6L3.9 16.95V7.05L12 2.4Z"
            fill={`url(#${fillGradId})`}
            stroke={`url(#${strokeGradId})`}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M12 5.3L17.6 8.5V15.5L12 18.7L6.4 15.5V8.5L12 5.3Z"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* Subtle top wing accents */}
          <path
            d="M4.2 8.2L6.2 9.4M19.8 8.2L17.8 9.4"
            stroke="#E4E4E7"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          {/* Crisp filled chevron */}
          <path
            d="M8.4 13.4L12 9.6L15.6 13.4L14.2 14.7L12 12.4L9.8 14.7L8.4 13.4Z"
            fill={`url(#${coreGradId})`}
          />
        </>
      )}

      {/* TIER 3: Levels 10–14 — Double-faceted layered shield + twin chevrons */}
      {tier === 'faceted' && (
        <>
          {/* Outer sharp chamfered crest */}
          <path
            d="M12 1.9L20.6 6.8V17.2L12 22.1L3.4 17.2V6.8L12 1.9Z"
            fill={`url(#${fillGradId})`}
            stroke={`url(#${strokeGradId})`}
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          {/* Inner facet rim */}
          <path
            d="M12 4.6L18.2 8.15V15.85L12 19.4L5.8 15.85V8.15L12 4.6Z"
            fill="rgba(255,255,255,0.035)"
            stroke="rgba(255,255,255,0.42)"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Top-left & top-right prism specular lines */}
          <path
            d="M12 1.9V4.6M3.4 6.8L5.8 8.15M20.6 6.8L18.2 8.15M12 19.4V22.1"
            stroke="rgba(255,255,255,0.38)"
            strokeWidth="0.85"
          />
          {/* Twin stacked chevrons */}
          <path
            d="M8.6 11.7L12 8.2L15.4 11.7"
            stroke={`url(#${coreGradId})`}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.1 15L12 12.1L14.9 15"
            stroke="#D4D4D8"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {/* TIER 4: Levels 15+ — Prestige multi-faceted crest + luminous silver core */}
      {tier === 'prestige' && (
        <g filter={`url(#${glowFilterId})`}>
          {/* Outer prestige shield */}
          <path
            d="M12 1.5L21 6.4V17.4L12 22.5L3 17.4V6.4L12 1.5Z"
            fill={`url(#${fillGradId})`}
            stroke={`url(#${strokeGradId})`}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Diagonal facet bevels */}
          <path
            d="M12 1.5L12 5.2M21 6.4L17.9 8.2M3 6.4L6.1 8.2M21 17.4L17.9 15.6M3 17.4L6.1 15.6M12 22.5L12 18.8"
            stroke="rgba(226,232,240,0.48)"
            strokeWidth="0.85"
          />
          {/* Secondary inner frame */}
          <path
            d="M12 4.3L18.4 7.9V16L12 19.6L5.6 16V7.9L12 4.3Z"
            fill="rgba(226,232,240,0.06)"
            stroke="rgba(255,255,255,0.62)"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          {/* Top apex crown glint */}
          <path
            d="M9.2 3.1L12 1.5L14.8 3.1"
            stroke="#FFFFFF"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Inner sharp diamond emblem */}
          <path
            d="M12 7.2L15.6 11.95L12 16.7L8.4 11.95L12 7.2Z"
            fill={`url(#${coreGradId})`}
          />
          {/* Dark negative-space inner facet slit */}
          <path
            d="M12 9.4L13.5 11.95L12 14.5L10.5 11.95L12 9.4Z"
            fill="#121318"
          />
        </g>
      )}
    </svg>
  );
};

interface VesperLevelBadgeProps {
  level: number;
  labelPrefix?: string;
  suffix?: string;
  size?: 'xs' | 'sm' | 'md';
  variant?: 'inline' | 'pill';
  className?: string;
}

/**
 * Combines the evolving geometric SVG level emblem with crisp monochrome typography.
 */
export const VesperLevelBadge: React.FC<VesperLevelBadgeProps> = ({
  level,
  labelPrefix = 'Lv.',
  suffix,
  size = 'sm',
  variant = 'inline',
  className = '',
}) => {
  const tier = getLevelTier(level);
  const safeLevel = Math.max(1, Math.floor(level || 1));

  const pillTierClasses: Record<LevelTier, string> = {
    base: 'border-white/[0.1] bg-white/[0.03] text-neutral-300',
    reinforced: 'border-white/[0.16] bg-white/[0.05] text-zinc-200',
    faceted: 'border-white/[0.24] bg-gradient-to-br from-white/[0.09] to-white/[0.02] text-white',
    prestige:
      'border-slate-200/35 bg-gradient-to-br from-slate-200/[0.13] via-[#13151c] to-white/[0.04] text-white shadow-[0_0_12px_rgba(226,232,240,0.12),inset_0_1px_0_rgba(255,255,255,0.22)]',
  };

  const inlineTextClasses: Record<LevelTier, string> = {
    base: 'text-neutral-400',
    reinforced: 'text-zinc-300',
    faceted: 'text-zinc-100',
    prestige: 'text-white',
  };

  const sizeWrap =
    size === 'xs'
      ? 'gap-1 text-[11px]'
      : size === 'md'
        ? 'gap-1.5 text-[12.5px]'
        : 'gap-1.5 text-[11.5px]';

  const pillPad =
    size === 'xs'
      ? 'rounded-md px-1.5 py-0.5'
      : size === 'md'
        ? 'rounded-lg px-2.5 py-1'
        : 'rounded-lg px-2 py-0.5';

  const iconSize = size === 'xs' ? 'xs' : size === 'md' ? 'md' : 'sm';

  return (
    <span
      className={`inline-flex shrink-0 items-center font-mono leading-none tabular-nums ${sizeWrap} ${
        variant === 'pill'
          ? `border ${pillPad} ${pillTierClasses[tier]}`
          : inlineTextClasses[tier]
      } ${className}`}
    >
      <VesperLevelIcon level={safeLevel} size={iconSize} />
      <span className="font-semibold">
        {labelPrefix} {safeLevel}
      </span>
      {suffix && (
        <>
          <span aria-hidden="true" className="opacity-45">
            ·
          </span>
          <span className="font-sans font-medium opacity-90">{suffix}</span>
        </>
      )}
    </span>
  );
};
