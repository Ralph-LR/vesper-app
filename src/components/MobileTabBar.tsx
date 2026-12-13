import React from 'react';
import {
  Briefcase,
  FileText,
  MessageSquare,
  Radio,
  Search,
  User,
} from 'lucide-react';
import { ActiveTab } from '../types';

interface MobileTabBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
}

const MOBILE_TABS: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'search', label: 'Поиск', icon: Search },
  { id: 'volna', label: 'Волна', icon: Radio },
  { id: 'scripts', label: 'Скрипты', icon: FileText },
  { id: 'cases', label: 'Кейсы', icon: Briefcase },
  { id: 'chats', label: 'Чаты', icon: MessageSquare },
  { id: 'profile', label: 'Профиль', icon: User },
];

export const MobileTabBar: React.FC<MobileTabBarProps> = ({
  activeTab,
  onSelectTab,
}) => {
  return (
    <nav
      aria-label="Мобильная навигация"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.1] bg-[#060609]/88 px-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-16px_44px_rgba(0,0,0,0.85)] backdrop-blur-2xl md:hidden"
    >
      <div className="mx-auto grid max-w-[460px] grid-cols-6 gap-0.5">
        {MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition-all active:scale-95 ${
                isActive
                  ? 'bg-white/[0.12] text-white'
                  : 'text-neutral-500 hover:text-neutral-200'
              }`}
            >
              <Icon className={`h-[18px] w-[18px] ${isActive ? 'text-white' : 'text-neutral-400'}`} />
              <span className="text-[10px] font-medium leading-none tracking-[-0.01em]">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
