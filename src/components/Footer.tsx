import React from 'react';
import { Globe2 } from 'lucide-react';
import { ActiveTab } from '../types';
import { MaxLogo, TelegramLogo, WhatsAppLogo } from './BrandIcons';
import { VesperLogo } from './VesperLogo';
import { LegalDocType } from './LegalModal';

interface FooterProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenLegal: (doc: LegalDocType) => void;
  onOpenFounderCard: () => void;
}

const FOOTER_NAV: { id: ActiveTab; label: string }[] = [
  { id: 'search', label: 'Поиск' },
  { id: 'volna', label: 'Волна' },
  { id: 'scripts', label: 'Скрипты' },
  { id: 'cases', label: 'Кейсы' },
  { id: 'articles', label: 'Статьи' },
  { id: 'chats', label: 'Чаты' },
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

export const Footer: React.FC<FooterProps> = ({
  activeTab,
  onSelectTab,
  onOpenLegal,
  onOpenFounderCard,
}) => {
  return (
    <footer className="relative z-10 mt-10 border-t border-white/[0.06] bg-black/78 pb-20 backdrop-blur-2xl md:pb-0">
      <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.15fr_1.6fr] lg:items-start">
          {/* Brand & Tagline */}
          <div>
            <button
              type="button"
              onClick={() => onSelectTab('search')}
              className="group inline-flex items-center gap-2.5 text-left"
            >
              <VesperLogo size="sm" />
              <span className="font-display text-[17px] font-bold tracking-[-0.02em] text-white">
                Vesper<span className="text-neutral-300">X</span>
              </span>
            </button>
            <p className="mt-3 max-w-[380px] text-[13px] leading-relaxed text-neutral-400">
              Открытая платформа поиска локального бизнеса РФ (Яндекс Карты и 2ГИС), CRM-канбана и комьюнити разработчиков и дизайнеров.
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
                База локального бизнеса РФ · Яндекс Карты и 2ГИС
              </p>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-neutral-400">
                {RF_CITIES.join(' · ')}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Legal & Official Messenger Icons Row */}
        <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-white/[0.06] pt-5 text-[12px] text-neutral-500 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>© 2026 VesperX · 100% Early Access</span>
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="text-neutral-400 underline underline-offset-2 transition-colors hover:text-white"
            >
              Политика конфиденциальности (152-ФЗ)
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="text-neutral-400 underline underline-offset-2 transition-colors hover:text-white"
            >
              Пользовательское соглашение
            </button>
            <button
              type="button"
              onClick={onOpenFounderCard}
              className="text-neutral-400 underline underline-offset-2 transition-colors hover:text-white"
            >
              Создано Ralph
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[12.5px] font-medium text-neutral-300">
            <span className="inline-flex items-center gap-1.5">
              <WhatsAppLogo className="h-4 w-4 text-[#25D366]" />
              <span>WhatsApp</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <TelegramLogo className="h-4 w-4 text-[#29A9EB]" />
              <span>Telegram</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MaxLogo className="h-4 w-4" />
              <span>MAX</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
