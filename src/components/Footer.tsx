import React, { useId } from 'react';
import { ActiveTab } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { AppLanguage, getCityLabel } from '../utils/i18n';
import { triggerCookieSettingsReset } from './CookieBanner';
import { LegalDocType } from './LegalModal';
import { VesperLogo } from './VesperLogo';
import { TelegramLogo } from './BrandIcons';

interface FooterProps {
  activeTab: ActiveTab;
  language?: AppLanguage;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenLegal: (doc: LegalDocType) => void;
  onOpenFounderCard: () => void;
}

const RF_CITIES = [
  'Москва',
  'Санкт-Петербург',
  'Екатеринбург',
  'Казань',
  'Новосибирск',
  'Краснодар',
  'Нижний Новгород',
  'Самара',
];

export const Footer: React.FC<FooterProps> = ({
  activeTab,
  onSelectTab,
  onOpenLegal,
  onOpenFounderCard,
}) => {
  const uid = useId();
  const arcGradId = `${uid}-footer-arc`;
  const textGradId = `${uid}-footer-text`;
  const { language, copy } = useLanguage();

  const platformLinks: { id: ActiveTab; label: string }[] = [
    { id: 'search', label: copy.nav.search },
    { id: 'scripts', label: copy.nav.scripts },
    { id: 'articles', label: copy.nav.documents },
    { id: 'chats', label: copy.nav.chats },
    { id: 'profile', label: copy.nav.deals },
  ];

  const handleGoHome = () => {
    onSelectTab('search');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative z-10 overflow-hidden border-t border-white/[0.08] bg-[#0a0a0d]/90 pb-20 backdrop-blur-xl md:pb-0">
      <div className="mx-auto max-w-[1440px] px-4 pb-8 pt-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-[1.55fr_0.85fr_1.15fr_1fr]">
          {/* Brand Column */}
          <div>
            <button
              type="button"
              onClick={handleGoHome}
              title={copy.nav.goHomeTitle}
              className="group inline-flex cursor-pointer items-center gap-2.5 text-left"
            >
              <VesperLogo size="md" />
              <span className="font-display text-[20px] font-bold tracking-[0.06em] text-white transition-opacity group-hover:opacity-90">
                VESPERX
              </span>
            </button>
            <p className="mt-3 max-w-[360px] text-[13px] leading-relaxed text-neutral-400">
              {copy.nav.brandDesc}
            </p>
          </div>

          {/* Navigation Column */}
          <div>
            <p className="text-[11.5px] font-medium uppercase tracking-[0.08em] text-neutral-500">
              {copy.nav.sectionsTitle}
            </p>
            <ul className="mt-3 space-y-2">
              {platformLinks.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`cursor-pointer text-[13px] transition-colors ${
                        isActive
                          ? 'font-medium text-white'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* RF Cities Column */}
          <div>
            <p className="text-[11.5px] font-medium uppercase tracking-[0.08em] text-neutral-500">
              {copy.nav.citiesTitle}
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px] text-neutral-400">
              {RF_CITIES.map((city) => (
                <li key={city} className="truncate">
                  {getCityLabel(city, language)}
                </li>
              ))}
            </ul>
          </div>

          {/* Contact & Community Telegram Column */}
          <div>
            <p className="text-[11.5px] font-medium uppercase tracking-[0.08em] text-neutral-500">
              {copy.nav.contactTitle}
            </p>
            <p className="mt-3 text-[12.5px] leading-relaxed text-neutral-400">
              {copy.nav.contactDesc}
            </p>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <a
                href="https://t.me/ralphnco"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2.5 rounded-xl border border-[#0088cc]/35 bg-[#0088cc]/15 px-4 text-[13px] font-medium text-[#38bdf8] transition-all hover:border-[#0088cc]/55 hover:bg-[#0088cc]/25"
              >
                <TelegramLogo className="h-4 w-4 shrink-0 text-[#38bdf8]" />
                <span>{copy.nav.telegramWrite}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Large Stylish Accent VESPERX Brand Showcase (Bottom V emblem triggers Founder Card Easter Egg) */}
        <div className="relative mt-10 overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-b from-white/[0.025] via-[#0e0e12] to-[#09090b] px-5 py-7 sm:px-8 sm:py-9">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-white/[0.04] blur-3xl"
          />
          <div className="relative flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex items-center gap-4 sm:gap-5">
              <button
                type="button"
                onClick={onOpenFounderCard}
                aria-label="Founder Card"
                className="group relative shrink-0 cursor-pointer rounded-2xl transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97] focus:outline-none"
              >
                <VesperLogo size="lg" variant="hero" sheen />
              </button>
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-display text-[32px] font-extrabold tracking-[0.22em] text-transparent bg-clip-text bg-gradient-to-r from-white via-zinc-200 to-zinc-500 sm:text-[46px] lg:text-[58px] leading-none select-none">
                    VESPERX
                  </span>
                </div>
                <p className="mt-1.5 text-[11.5px] font-medium uppercase tracking-[0.18em] text-zinc-500 sm:text-[12px]">
                  OUTREACH &amp; LEAD ENGINE · 2026
                </p>
              </div>
            </div>

            {/* Orbital signature curve */}
            <svg
              aria-hidden="true"
              viewBox="0 0 360 72"
              fill="none"
              className="hidden h-14 w-[280px] shrink-0 lg:block xl:w-[340px]"
            >
              <defs>
                <linearGradient id={arcGradId} x1="0" y1="64" x2="352" y2="8" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#52525b" stopOpacity="0.15" />
                  <stop offset="55%" stopColor="#e4e4e7" stopOpacity="0.7" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0.15" />
                </linearGradient>
                <linearGradient id={textGradId} x1="250" y1="60" x2="345" y2="12" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#a1a1aa" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0.95" />
                </linearGradient>
              </defs>
              <path
                d="M8 62 C110 18 228 8 350 18"
                stroke={`url(#${arcGradId})`}
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="M276 58 C296 34 322 18 352 10"
                stroke={`url(#${textGradId})`}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M286 18 L322 52"
                stroke="#d4d4d8"
                strokeOpacity="0.45"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* Bottom Copyright & Legal Bar */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 border-t border-white/[0.07] pt-5 text-[12px] text-neutral-500">
          <div className="flex items-center gap-1.5">
            <span>
              {language === 'en'
                ? '© 2026 VesperX · Created by Ralph'
                : '© 2026 VesperX · Создано Ralph'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="cursor-pointer text-neutral-400 transition-colors hover:text-white"
            >
              {copy.nav.privacy}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('pdn')}
              className="cursor-pointer text-neutral-400 transition-colors hover:text-white"
            >
              {copy.nav.pdn}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="cursor-pointer text-neutral-400 transition-colors hover:text-white"
            >
              {copy.nav.terms}
            </button>
            <button
              type="button"
              onClick={triggerCookieSettingsReset}
              className="cursor-pointer text-neutral-400 transition-colors hover:text-white"
            >
              {copy.nav.cookieSettings}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
