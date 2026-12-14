import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, BookOpen, Globe2, Shield, X } from 'lucide-react';
import { ActiveTab, NewsItem, UserProfile } from '../types';
import { VesperLogo } from './VesperLogo';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  profile: UserProfile;
  isAdmin: boolean;
  level: number;
  news: NewsItem[];
  unreadNewsCount: number;
  onMarkNewsRead: (ids: string[]) => void;
  onOpenWelcome: () => void;
  onOpenFounderCard: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'search', label: 'Поиск' },
  { id: 'volna', label: 'Волна' },
  { id: 'scripts', label: 'Скрипты' },
  { id: 'cases', label: 'Кейсы' },
  { id: 'articles', label: 'Статьи' },
  { id: 'chats', label: 'Чаты' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  profile,
  isAdmin,
  level,
  news,
  unreadNewsCount,
  onMarkNewsRead,
  onOpenWelcome,
  onOpenFounderCard,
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
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#050507]/85 backdrop-blur-2xl">
        <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Left: VesperX Brand Wordmark (Founder Card) + Early Access Badge (Welcome Modal) */}
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenFounderCard}
              title="Визитка Ralph — основателя VesperX"
              className="group flex shrink-0 items-center gap-2.5 focus:outline-none active:scale-[0.98]"
            >
              <VesperLogo
                size="sm"
                className="transition-colors duration-150 group-hover:bg-white/[0.12]"
              />
              <span className="font-display text-[17px] font-bold tracking-[-0.02em] text-white">
                Vesper<span className="text-neutral-300">X</span>
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenWelcome}
              title="О платформе VesperX • Быстрый старт"
              className="hidden cursor-pointer rounded-md border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-wider text-neutral-400 transition-colors hover:border-white/[0.22] hover:bg-white/[0.09] hover:text-white active:scale-[0.97] sm:inline-block"
            >
              Early Access
            </button>
          </div>

          {/* Center: 6 Clean Desktop Navigation Items */}
          <nav aria-label="Основная навигация" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[13.5px] font-medium whitespace-nowrap transition-all duration-150 active:scale-[0.98] ${
                    isActive
                      ? 'bg-white text-black shadow-[0_2px_10px_rgba(255,255,255,0.12)]'
                      : 'text-neutral-400 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Mobile Articles Shortcut + Bell + Profile Chip */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectTab('articles')}
              aria-label="Статьи"
              title="Статьи"
              className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all md:hidden ${
                activeTab === 'articles'
                  ? 'border-white bg-white text-black'
                  : 'border-white/[0.08] bg-white/[0.035] text-neutral-300 hover:text-white'
              }`}
            >
              <BookOpen className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleOpenUpdates}
              aria-label="Обновления VesperX"
              title="Обновления VesperX"
              className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-150 active:scale-[0.96] ${
                updatesOpen
                  ? 'border-white/25 bg-white/[0.12] text-white'
                  : 'border-white/[0.08] bg-white/[0.035] text-neutral-300 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] hover:border-white/[0.16] hover:bg-white/[0.08] hover:text-white'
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

            {isAdmin && (
              <button
                type="button"
                onClick={() => onSelectTab('admin')}
                aria-label="Админ-панель"
                title="Админ-панель VesperX"
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all md:hidden ${
                  activeTab === 'admin'
                    ? 'border-white bg-white text-black'
                    : 'border-white/[0.14] bg-white/[0.05] text-white hover:bg-white/[0.12]'
                }`}
              >
                <Shield className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className={`hidden md:flex shrink-0 items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-left transition-all duration-150 active:scale-[0.98] ${
                activeTab === 'profile'
                  ? 'border-white/25 bg-white/[0.11] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14)]'
                  : 'border-white/[0.08] bg-white/[0.035] text-neutral-200 hover:border-white/[0.16] hover:bg-white/[0.07]'
              }`}
            >
              <span className="relative flex h-6.5 w-6.5 items-center justify-center overflow-hidden rounded-full bg-neutral-900 text-[10px] font-bold text-neutral-200 ring-1 ring-white/12">
                <span>{initials || 'VX'}</span>
                {profile.avatarUrl && (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                )}
              </span>
              <span className="max-w-[96px] truncate text-[12.5px] font-medium">{firstName}</span>
              <span className="font-mono text-[11px] text-neutral-400">Ур. {level}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => onSelectTab('admin')}
                title="Открыть админ-панель (/admin)"
                className={`hidden md:inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-all duration-150 active:scale-[0.98] ${
                  activeTab === 'admin'
                    ? 'border-white bg-white text-black shadow-[0_2px_10px_rgba(255,255,255,0.14)]'
                    : 'border-white/[0.14] bg-white/[0.05] text-neutral-100 hover:border-white/[0.26] hover:bg-white/[0.11] hover:text-white'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Админ</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Slide-Out Frosted-Glass Drawer: «Обновления VesperX» */}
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
              aria-label="Обновления VesperX"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex h-full w-full max-w-[420px] flex-col border-l border-white/[0.08] bg-[#09090C]/94 shadow-[-24px_0_70px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] px-6 py-5">
                <div>
                  <h2 className="font-display text-[17px] font-semibold text-white">
                    Обновления VesperX
                  </h2>
                  <p className="mt-0.5 text-[12px] text-neutral-400">
                    Открытый доступ, инструменты и релизы платформы
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUpdatesOpen(false)}
                  aria-label="Закрыть панель обновлений"
                  className="flex h-8.5 w-8.5 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-neutral-300 transition-colors hover:bg-white/[0.1] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto px-6 py-5">
                {news.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]"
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

              <div className="border-t border-white/[0.06] bg-white/[0.02] px-6 py-4">
                <div className="flex items-center gap-2 text-[12px] font-medium text-neutral-300">
                  <Globe2 className="h-4 w-4 text-neutral-400" />
                  <span>Облачная база VesperX · Realtime</span>
                </div>
                <p className="mt-1 text-[12px] text-neutral-500">
                  Все функции открыты бесплатно на этапе Early Access.
                </p>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
