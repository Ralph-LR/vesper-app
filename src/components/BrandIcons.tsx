import React from 'react';
import {
  Armchair,
  Building2,
  Car,
  Coffee,
  Dumbbell,
  Hammer,
  Scale,
  Sparkles,
  Stethoscope,
} from 'lucide-react';

interface CompanyLogoProps {
  niche: string;
  gradient?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const CompanyLogo: React.FC<CompanyLogoProps> = ({
  niche,
  size = 'md',
}) => {
  const dim =
    size === 'sm'
      ? 'h-10 w-10 rounded-xl'
      : size === 'lg'
        ? 'h-13 w-13 rounded-2xl'
        : 'h-11 w-11 rounded-xl';
  const iconSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-5.5 w-5.5' : 'h-5 w-5';

  const renderIcon = () => {
    switch (niche) {
      case 'auto':
        return <Car className={iconSize} strokeWidth={1.75} />;
      case 'medicine':
        return <Stethoscope className={iconSize} strokeWidth={1.75} />;
      case 'construction':
        return <Hammer className={iconSize} strokeWidth={1.75} />;
      case 'beauty':
        return <Sparkles className={iconSize} strokeWidth={1.75} />;
      case 'food':
        return <Coffee className={iconSize} strokeWidth={1.75} />;
      case 'sport':
        return <Dumbbell className={iconSize} strokeWidth={1.75} />;
      case 'legal':
        return <Scale className={iconSize} strokeWidth={1.75} />;
      case 'realestate':
        return <Building2 className={iconSize} strokeWidth={1.75} />;
      default:
        return <Armchair className={iconSize} strokeWidth={1.75} />;
    }
  };

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center border border-white/[0.1] bg-white/[0.05] text-white/85 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] backdrop-blur-xl ${dim}`}
    >
      <span className="relative z-10">{renderIcon()}</span>
    </div>
  );
};

interface SourceBadgesProps {
  sources: ('yandex' | '2gis')[];
  compact?: boolean;
}

export const SourceBadges: React.FC<SourceBadgesProps> = ({
  sources,
  compact = false,
}) => {
  return (
    <span className="inline-flex items-center gap-1.5 shrink-0">
      {sources.includes('yandex') && (
        <span
          title="Подтверждено на Яндекс Картах"
          className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-neutral-300"
        >
          <svg
            width="11"
            height="11"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M8 1.5C4.96 1.5 2.5 3.96 2.5 7C2.5 10.95 8 15 8 15C8 15 13.5 10.95 13.5 7C13.5 3.96 11.04 1.5 8 1.5Z"
              fill="#FC3F1D"
            />
            <circle cx="8" cy="7" r="2.2" fill="#FFFFFF" />
          </svg>
          <span>{compact ? 'Я.Карты' : 'Яндекс Карты'}</span>
        </span>
      )}
      {sources.includes('2gis') && (
        <span
          title="Подтверждено в 2ГИС"
          className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-neutral-300"
        >
          <svg
            width="11"
            height="11"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <circle cx="8" cy="8" r="6.5" fill="#1FA84F" />
            <circle cx="8" cy="8" r="2.5" fill="#FFFFFF" />
          </svg>
          <span>2ГИС</span>
        </span>
      )}
    </span>
  );
};

export const WhatsAppLogo: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M20.52 3.48A11.82 11.82 0 0 0 12.06 0C5.5 0 .16 5.33.16 11.9c0 2.1.55 4.14 1.59 5.95L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42Zm-8.46 18.3h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.22-3.75.99 1-3.66-.24-.38a9.84 9.84 0 0 1-1.51-5.24c0-5.45 4.44-9.88 9.9-9.88 2.64 0 5.13 1.03 7 2.9a9.82 9.82 0 0 1 2.9 6.99c0 5.45-4.44 9.88-9.89 9.88Zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.18-.3-.02-.46.13-.6.13-.14.3-.35.44-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.27-.2-.57-.35Z"
      fill="currentColor"
    />
  </svg>
);

export const TelegramLogo: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M21.93 3.74a1.38 1.38 0 0 0-1.47-.22L2.76 10.67a1.25 1.25 0 0 0 .06 2.34l4.46 1.46 1.68 5.28a1.1 1.1 0 0 0 1.82.46l2.49-2.42 4.53 3.36a1.34 1.34 0 0 0 2.11-.8l2.58-15.25a1.38 1.38 0 0 0-.56-1.36ZM18.4 7.36l-7.9 7.12a.68.68 0 0 0-.22.41l-.31 2.75-.99-3.17a.64.64 0 0 1 .27-.74l8.83-5.64c.3-.19.6.19.32.47Z"
      fill="currentColor"
    />
  </svg>
);

export const MaxLogo: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect width="24" height="24" rx="6" fill="#2688EB" />
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12.15 4.7C7.92 4.7 4.7 7.82 4.7 11.86C4.7 13.78 5.42 15.52 6.62 16.82L5.72 19.3C5.64 19.52 5.86 19.72 6.08 19.63L8.88 18.49C9.88 18.88 10.99 19.09 12.15 19.09C16.38 19.09 19.3 15.98 19.3 11.86C19.3 7.82 16.38 4.7 12.15 4.7ZM9.15 14.35V9.55C9.15 9.15 9.61 8.93 9.93 9.17L12.08 10.82L14.23 9.17C14.55 8.93 15.01 9.15 15.01 9.55V14.35C15.01 14.68 14.74 14.95 14.41 14.95C14.08 14.95 13.81 14.68 13.81 14.35V11.02L12.44 12.07C12.23 12.23 11.93 12.23 11.72 12.07L10.35 11.02V14.35C10.35 14.68 10.08 14.95 9.75 14.95C9.42 14.95 9.15 14.68 9.15 14.35Z"
      fill="#FFFFFF"
    />
  </svg>
);
