import React, { useId } from 'react';

export type VesperLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
export type VesperLogoVariant = 'glass' | 'hero' | 'ceremony' | 'pro';

interface VesperLogoProps {
  size?: VesperLogoSize;
  variant?: VesperLogoVariant;
  sheen?: boolean;
  className?: string;
}

const CONTAINER_SIZES: Record<VesperLogoSize, string> = {
  xs: 'h-7 w-7 rounded-lg',
  sm: 'h-8 w-8 rounded-xl',
  md: 'h-10 w-10 rounded-xl',
  lg: 'h-12 w-12 rounded-2xl',
  xl: 'h-28 w-28 rounded-[28px]',
  '2xl': 'h-32 w-32 rounded-[32px]',
};

const GLYPH_SIZES: Record<VesperLogoSize, string> = {
  xs: 'h-4 w-4',
  sm: 'h-[19px] w-[19px]',
  md: 'h-6 w-6',
  lg: 'h-7 w-7',
  xl: 'h-16 w-16',
  '2xl': 'h-[74px] w-[74px]',
};

const VARIANT_STYLES: Record<VesperLogoVariant, string> = {
  glass:
    'border-white/15 bg-gradient-to-b from-white/[0.09] to-white/[0.03] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),0_4px_16px_rgba(0,0,0,0.45)]',
  hero:
    'border-white/15 bg-gradient-to-b from-white/[0.13] via-white/[0.05] to-white/[0.015] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.3),0_16px_40px_rgba(0,0,0,0.85)]',
  ceremony:
    'border-white/20 bg-gradient-to-b from-white/[0.15] via-white/[0.05] to-black shadow-[inset_0_1px_0_0_rgba(255,255,255,0.38),0_28px_80px_rgba(0,0,0,0.95)]',
  pro:
    'border-white/30 bg-gradient-to-b from-white/22 via-white/[0.07] to-black shadow-[inset_0_1px_0_0_rgba(255,255,255,0.48),0_32px_96px_rgba(255,255,255,0.14)]',
};

/**
 * Dimensional dual-facet geometric "V" glyph with precision diagonal bevel split
 * and soft internal specular drop-shadow (iOS / Apple Dark Glass aesthetic).
 */
export const VesperLogoGlyph: React.FC<{
  className?: string;
  elevated?: boolean;
}> = ({ className = 'h-[19px] w-[19px]', elevated = false }) => {
  const uid = useId();
  const leftGradId = `${uid}-v-left`;
  const rightGradId = `${uid}-v-right`;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${className} ${
        elevated
          ? 'drop-shadow-[0_0_14px_rgba(255,255,255,0.34)]'
          : 'drop-shadow-[0_0_6px_rgba(255,255,255,0.26)]'
      }`}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        {/* Left primary sculpted facet: luminous pure white to cool brushed silver */}
        <linearGradient id={leftGradId} x1="3.1" y1="4.5" x2="13.8" y2="19.7" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#F4F4F5" />
          <stop offset="100%" stopColor="#D4D4D8" />
        </linearGradient>

        {/* Right secondary chamfered facet: deeper titanium metallic gradient */}
        <linearGradient id={rightGradId} x1="19.5" y1="4.5" x2="12.9" y2="14.7" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E4E4E7" />
          <stop offset="52%" stopColor="#A1A1AA" />
          <stop offset="100%" stopColor="#71717A" />
        </linearGradient>
      </defs>

      {/* Left beveled facet extending into the precision bottom apex */}
      <path
        d="M3.1 4.5H7.25L14.05 16.15L12 19.7L3.1 4.5Z"
        fill={`url(#${leftGradId})`}
      />

      {/* Right beveled facet separated by a crisp architectural bevel gap */}
      <path
        d="M16.75 4.5H20.9L15.05 14.52L12.98 10.98L16.75 4.5Z"
        fill={`url(#${rightGradId})`}
      />
    </svg>
  );
};

/**
 * Unified dark glassmorphism VesperX brand mark with faceted metallic "V" emblem.
 */
export const VesperLogo: React.FC<VesperLogoProps> = ({
  size = 'sm',
  variant = 'glass',
  sheen = false,
  className = '',
}) => {
  const elevated = variant === 'ceremony' || variant === 'pro' || variant === 'hero';

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden border backdrop-blur-xl ${CONTAINER_SIZES[size]} ${VARIANT_STYLES[variant]} ${className}`}
    >
      {/* Soft top-edge glass specular highlight */}
      <span
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 100%)',
        }}
      />

      {sheen && (
        <span
          className="vesperx-splash-sheen pointer-events-none absolute inset-y-[-20%] left-0 w-18"
          style={{
            background:
              variant === 'pro'
                ? 'linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)'
                : 'linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)',
          }}
        />
      )}

      <VesperLogoGlyph
        className={`relative z-10 ${GLYPH_SIZES[size]}`}
        elevated={elevated}
      />
    </span>
  );
};
