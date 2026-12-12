import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { ActiveTab, NewsItem, UserProfile } from '../types';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  profile: UserProfile;
  level: number;
  news: NewsItem[];
  readNewsIds: string[];
  onMarkNewsRead: (ids: string[]) => void;
}

const NAV_ITEMS: { id: Exclude<ActiveTab, 'profile'>; label: string }[] = [
  { id: 'search', label: 'Поиск' },
  { id: 'volna', label: 'Волна' },
  { id: 'scripts', label: 'Скрипты' },
  { id: 'cases', label: 'Кейсы' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  profile,
  level,
  news,
  readNewsIds,
  onMarkNewsRead,
}) => {
  const [newsOpen, setNewsOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = news.filter((item) => !readNewsIds.includes(item.id)).length;
  const firstName = profile.name.trim().split(/\s+/)[0] || 'Профиль';

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setNewsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNewsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleToggleNews = () => {
    const next = !newsOpen;
    setNewsOpen(next);
    if (next && unreadCount > 0) {
      onMarkNewsRead(news.map((n) => n.id));
    }
  };

  return (
    <header className="sticky top-0 z-50 h-14 border-b border-white/[0.06] bg-[#08080A]/85 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Left: Minimalist Vesper Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('search')}
          className="group flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/50"
          aria-label="Vesper — Главная"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-[#3B82F6] to-[#38BDF8] shadow-[0_0_16px_rgba(59,130,246,0.35)] transition-transform duration-150 group-hover:scale-105">
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M2.5 3.5L8 13L13.5 3.5"
                stroke="#08080A"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="font-display text-[17px] font-bold tracking-[-0.02em] text-white">
            Vesper
          </span>
        </button>

        {/* Center: 4 Clean Navigation Sections */}
        <nav
          aria-label="Разделы платформы"
          className="flex items-center gap-1 sm:gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative px-2.5 py-1.5 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 -bottom-[11px] h-[1.5px] rounded-full bg-gradient-to-r from-[#3B82F6] to-[#38BDF8]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Bell (News & DB Updates) + Compact Profile Chip */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div ref={bellRef} className="relative">
            <button
              type="button"
              onClick={handleToggleNews}
              aria-label="Новости и обновления базы"
              className={`relative flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                newsOpen
                  ? 'border-white/[0.16] bg-white/[0.08] text-white'
                  : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/[0.15] hover:text-white'
              }`}
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#3B82F6] px-1 font-mono text-[10px] font-semibold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {newsOpen && (
              <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-white/[0.09] bg-[#111116]/98 shadow-[0_24px_60px_rgba(0,0,0,0.75)] backdrop-blur-xl">
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                  <span className="font-display text-[13.5px] font-semibold text-white">
                    Обновления Vesper
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11.5px] text-zinc-500">
                    <CheckCheck className="h-3.5 w-3.5 text-[#38BDF8]" />
                    Актуально
                  </span>
                </div>
                <div className="max-h-[360px] divide-y divide-white/[0.06] overflow-y-auto">
                  {news.map((item) => (
                    <div key={item.id} className="px-4 py-3.5">
                      <div className="flex items-center gap-2 text-[11.5px] text-zinc-500">
                        <span className="font-medium text-[#7DD3FC]">{item.tag}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.dateLabel}</span>
                      </div>
                      <p className="mt-1 text-[13px] font-medium leading-snug text-zinc-100">
                        {item.title}
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-zinc-400">
                        {item.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            className={`flex h-8 items-center gap-2 rounded-full border pl-1 pr-2.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/50 ${
              activeTab === 'profile'
                ? 'border-[#38BDF8]/40 bg-[#3B82F6]/14 text-white'
                : 'border-white/[0.08] bg-[#111116] text-zinc-200 hover:border-white/[0.16]'
            }`}
          >
            <div className="h-6 w-6 overflow-hidden rounded-full bg-zinc-800 shrink-0">
              <img
                src={profile.avatarUrl}
                alt={profile.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>
            <span className="hidden sm:inline text-[13px] font-medium text-zinc-100 max-w-[96px] truncate">
              {firstName}
            </span>
            <span className="font-mono text-[11px] font-semibold tabular-nums text-[#7DD3FC]">
              Ур. {level}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
