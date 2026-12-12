import React from 'react';
import { Globe2 } from 'lucide-react';
import { ActiveTab } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onNotify: (message: string) => void;
}

const FOOTER_NAV: { id: ActiveTab; label: string }[] = [
  { id: 'search', label: 'Поиск' },
  { id: 'volna', label: 'Волна' },
  { id: 'scripts', label: 'Скрипты' },
  { id: 'cases', label: 'Кейсы' },
  { id: 'support', label: 'Поддержка' },
  { id: 'profile', label: 'Профиль' },
];

const RF_CITIES = [
  'Москва',
  'Химки',
  'Красногорск',
  'Санкт-Петербург',
  'Казань',
  'Екатеринбург',
  'Новосибирск',
  'Краснодар',
  'Сочи',
  'Самара',
  'Тюмень',
  'Нижний Новгород',
];

export const Footer: React.FC<FooterProps> = ({ activeTab, onSelectTab, onNotify }) => {
  return (
    <footer className="relative z-10 mt-14 border-t border-white/[0.08] bg-black/80 backdrop-blur-2xl">
      <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.2fr_1.4fr_auto] lg:items-start">
          {/* Brand & Tagline */}
          <div>
            <button
              type="button"
              onClick={() => onSelectTab('search')}
              className="group inline-flex items-center gap-2.5 text-left"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.06] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14)]">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path
                    d="M4.5 6.5L12 19L19.5 6.5"
                    stroke="#FFFFFF"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="font-display text-[17px] font-bold tracking-[-0.02em] text-white">
                Vesper
              </span>
            </button>
            <p className="mt-3 max-w-[340px] text-[13px] leading-relaxed text-neutral-400">
              B2B-маркетплейс локального бизнеса и ИИ-ассистент сделки для веб-разработчиков, дизайнеров и студий по всей России.
            </p>
            <p className="mt-3 text-[12px] text-neutral-500">
              Все инструменты, «Волна» и Gemini-усиление открыты полностью
            </p>
          </div>

          {/* Navigation + Cities Cloud */}
          <div className="space-y-5">
            <div>
              <p className="text-[12px] font-medium text-neutral-500">Разделы платформы</p>
              <nav aria-label="Навигация в подвале" className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2">
                {FOOTER_NAV.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      className={`text-[13.5px] font-medium transition-colors ${
                        isActive ? 'text-white' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div>
              <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-neutral-500">
                <Globe2 className="h-3.5 w-3.5 text-neutral-400" />
                База 12 городов РФ · Яндекс Карты и 2ГИС
              </p>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-neutral-400">
                {RF_CITIES.join(' · ')}
              </p>
            </div>
          </div>

          {/* PWA Install CTA */}
          <div className="flex flex-col items-start gap-2.5 lg:items-end">
            <PWAInstallButton variant="full" onNotify={onNotify} />
            <p className="text-[12px] text-neutral-500 lg:text-right">
              Работает на macOS, Windows, iOS и Android
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-white/[0.07] pt-5 text-[12px] text-neutral-500 sm:flex-row sm:items-center">
          <span>© 2026 Vesper · Платформа поиска клиентов для веб-студий и дизайнеров</span>
          <span className="font-mono text-neutral-500">WhatsApp · Telegram · MAX</span>
        </div>
      </div>
    </footer>
  );
};
