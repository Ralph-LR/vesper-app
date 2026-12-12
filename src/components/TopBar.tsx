import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Globe2, X } from 'lucide-react';
import { ActiveTab, NewsItem, UserProfile } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  profile: UserProfile;
  level: number;
  news: NewsItem[];
  unreadNewsCount: number;
  onMarkNewsRead: (ids: string[]) => void;
  onNotify: (message: string) => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'search', label: 'Поиск' },
  { id: 'volna', label: 'Волна' },
  { id: 'scripts', label: 'Скрипты' },
  { id: 'cases', label: 'Кейсы' },
  { id: 'support', label: 'Поддержка' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  profile,
  level,
  news,
  unreadNewsCount,
  onMarkNewsRead,
  onNotify,
}) => {
  const [updatesOpen, setUpdatesOpen] = useState(false);

  const firstName = profile.name.trim().split(/\s+/)[0] || 'Профиль';
  const initials = profile.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  useEffect(() => {
    if (!updatesOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUpdatesOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [updatesOpen]);

  const handleOpenUpdates = () => {
    setUpdatesOpen(true);
    if (unreadNewsCount > 0) {
      onMarkNewsRead(news.map((item) => item.id));
    }
  };

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#050507]/80 backdrop-blur-2xl">
        <div className="mx-auto flex h-15 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Monochrome Apple Dark Glass Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('search')}
            className="group flex items-center gap-2.5 shrink-0 focus:outline-none active:scale-[0.98]"
          >
            <span className="flex h-7.5 w-7.5 items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.06] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)] transition-colors duration-150 group-hover:bg-white/[0.11]">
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

          {/* Center: 5 Clean Sections */}
          <nav aria-label="Основная навигация" className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98] ${
                    isActive
                      ? 'bg-white text-black shadow-[0_2px_12px_rgba(255,255,255,0.15)]'
                      : 'text-neutral-400 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Compact PWA Install + Frosted Bell Updates Trigger + Profile Chip */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="compact" onNotify={onNotify} />

            <button
              type="button"
              onClick={handleOpenUpdates}
              aria-label="Обновления базы и платформы"
              title="Обновления базы и платформы"
              className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-150 active:scale-[0.96] ${
                updatesOpen
                  ? 'border-white/30 bg-white/[0.14] text-white'
                  : 'border-white/[0.1] bg-white/[0.04] text-neutral-300 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] hover:border-white/[0.2] hover:bg-white/[0.1] hover:text-white'
              }`}
            >
              <Bell className="h-4 w-4" />
              {unreadNewsCount > 0 && (
                <span
                  aria-label="Есть новые обновления"
                  className="absolute right-2 top-2 h-2 w-2 rounded-full bg-white ring-2 ring-[#050507]"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-left transition-all duration-150 shrink-0 active:scale-[0.98] ${
                activeTab === 'profile'
                  ? 'border-white/30 bg-white/[0.12] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)]'
                  : 'border-white/[0.1] bg-white/[0.04] text-neutral-200 hover:border-white/[0.2] hover:bg-white/[0.08]'
              }`}
            >
              <span className="relative flex h-6.5 w-6.5 items-center justify-center overflow-hidden rounded-full bg-neutral-900 text-[10px] font-bold text-neutral-200 ring-1 ring-white/15">
                <span>{initials || 'V'}</span>
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              </span>
              <span className="max-w-[84px] truncate text-[12.5px] font-medium">{firstName}</span>
              <span className="font-mono text-[11px] text-neutral-400">Ур. {level}</span>
            </button>
          </div>
        </div>

        {/* Compact Mobile Navigation Row */}
        <div className="no-scrollbar flex md:hidden items-center gap-1 overflow-x-auto border-t border-white/[0.07] px-3 py-1.5">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isActive ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
                }`}
              >
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Slide-Out Frosted-Glass Drawer: «Обновления базы и платформы» */}
      <AnimatePresence>
        {updatesOpen && (
          <div className="fixed inset-0 z-[90] flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setUpdatesOpen(false)}
              className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            />

            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Обновления базы и платформы"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex h-full w-full max-w-[420px] flex-col border-l border-white/[0.1] bg-[#09090C]/92 shadow-[-24px_0_70px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-5">
                <div>
                  <h2 className="font-display text-[17px] font-semibold text-white">
                    Обновления базы и платформы
                  </h2>
                  <p className="mt-0.5 text-[12px] text-neutral-400">
                    Свежие города, функции и улучшения Vesper
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUpdatesOpen(false)}
                  aria-label="Закрыть панель обновлений"
                  className="flex h-8.5 w-8.5 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05] text-neutral-300 transition-colors hover:bg-white/[0.12] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto px-6 py-5">
                {news.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07)]"
                  >
                    <div className="flex items-center gap-2 text-[11.5px] text-neutral-500">
                      <span className="font-medium text-neutral-300">{item.tag}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{item.dateLabel}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-[14.5px] font-semibold leading-snug text-white">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-neutral-400">
                      {item.description}
                    </p>
                  </article>
                ))}
              </div>

              <div className="border-t border-white/[0.08] bg-white/[0.02] px-6 py-4">
                <div className="flex items-center gap-2 text-[12px] font-medium text-neutral-300">
                  <Globe2 className="h-4 w-4 text-neutral-400" />
                  <span>Мониторинг 12 городов РФ · Яндекс Карты и 2ГИС</span>
                </div>
                <p className="mt-1 text-[12px] text-neutral-500">
                  Москва, Химки, Красногорск, Санкт-Петербург, Казань, Екатеринбург, Новосибирск, Краснодар, Сочи, Самара, Тюмень, Нижний Новгород.
                </p>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
