import React from 'react';
import {
  Briefcase,
  FileCheck2,
  FileText,
  MessageSquare,
  Radio,
  Search,
} from 'lucide-react';
import { ActiveTab } from '../types';

interface MobileTabBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
}

const MOBILE_TABS: {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'search', label: 'Поиск', icon: Search },
  { id: 'volna', label: 'Волна', icon: Radio },
  { id: 'scripts', label: 'Скрипты', icon: FileText },
  { id: 'articles', label: 'Документы', icon: FileCheck2 },
  { id: 'chats', label: 'Чаты', icon: MessageSquare },
  { id: 'profile', label: 'Сделки', icon: Briefcase },
];

export const MobileTabBar: React.FC<MobileTabBarProps> = ({
  activeTab,
  onSelectTab,
}) => {
  return (
    <nav
      aria-label="Мобильная навигация"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#27272a] bg-[#09090b]/95 px-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto grid max-w-[480px] grid-cols-6 gap-0.5">
        {MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-lg py-1.5 transition-colors active:scale-95 ${
                isActive
                  ? 'bg-[#1a1a1f] text-white'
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
