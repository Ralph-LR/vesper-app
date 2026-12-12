import React from 'react';
import { ActiveTab, UserProfile } from '../types';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  profile: UserProfile;
  level: number;
  hasOpenCompany: boolean;
  onResetCompany: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  profile,
  level,
  hasOpenCompany,
  onResetCompany,
}) => {
  const handleLogoClick = () => {
    onResetCompany();
    onSelectTab('vitrina');
  };

  const handleNavClick = (tab: ActiveTab) => {
    onResetCompany();
    onSelectTab(tab);
  };

  const firstName = profile.name.trim().split(/\s+/)[0] || 'Профиль';

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-white/[0.07] bg-[#08080A]/82 backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Minimalist Vesper Brand Wordmark */}
        <button
          type="button"
          onClick={handleLogoClick}
          className="group flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60 rounded-lg py-1"
          aria-label="Vesper — На главную"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#3B82F6] to-[#38BDF8] shadow-[0_0_20px_rgba(59,130,246,0.38)] transition-transform duration-200 group-hover:scale-105">
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M2.5 3.5L8 13L13.5 3.5"
                stroke="#08080A"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="font-display text-[19px] font-bold tracking-[-0.02em] text-white">
            Vesper
          </span>
        </button>

        {/* Zone 2: Center Navigation Switcher («Витрина» / «Волна» with pulsing dot) */}
        <nav
          aria-label="Основная навигация"
          className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#111116]/90 p-1"
        >
          <button
            type="button"
            onClick={() => handleNavClick('vitrina')}
            className={`relative flex items-center gap-2 rounded-lg px-4 py-1.5 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-all duration-150 ${
              activeTab === 'vitrina' && !hasOpenCompany
                ? 'bg-white/[0.1] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            Витрина
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('volna')}
            className={`relative flex items-center gap-2 rounded-lg px-4 py-1.5 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-all duration-150 ${
              activeTab === 'volna' && !hasOpenCompany
                ? 'bg-[#3B82F6]/20 text-white shadow-[inset_0_1px_0_rgba(56,189,248,0.22)]'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#38BDF8] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#38BDF8]" />
            </span>
            Волна
          </button>
        </nav>

        {/* Zone 3: User Profile Chip with Avatar, Name, and Level Badge */}
        <button
          type="button"
          onClick={() => handleNavClick('profile')}
          className={`flex items-center gap-2.5 rounded-full border py-1 pl-1.5 pr-3 transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60 ${
            activeTab === 'profile' && !hasOpenCompany
              ? 'border-[#38BDF8]/40 bg-[#3B82F6]/14 text-white'
              : 'border-white/[0.09] bg-[#111116]/90 text-zinc-200 hover:border-white/[0.18] hover:bg-[#17171E]'
          }`}
        >
          <div className="h-7 w-7 overflow-hidden rounded-full bg-zinc-800 ring-1 ring-white/10 shrink-0">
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
          <span className="hidden sm:inline text-[13.5px] font-medium text-zinc-100 max-w-[110px] truncate">
            {firstName}
          </span>
          <span className="rounded-md bg-[#3B82F6]/18 px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#7DD3FC]">
            Ур. {level}
          </span>
        </button>
      </div>
    </header>
  );
};
