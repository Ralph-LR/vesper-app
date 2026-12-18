import React from 'react';
import {
  Briefcase,
  FileCheck2,
  FileText,
  MessageSquare,
  Search,
} from 'lucide-react';
import { ActiveTab } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { AppLanguage } from '../utils/i18n';

interface MobileTabBarProps {
  activeTab: ActiveTab;
  language?: AppLanguage;
  onSelectTab: (tab: ActiveTab) => void;
}

export const MobileTabBar: React.FC<MobileTabBarProps> = ({
  activeTab,
  onSelectTab,
}) => {
  const { copy } = useLanguage();
  const mobileTabs: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'search', label: copy.nav.search, icon: Search },
    { id: 'scripts', label: copy.nav.scripts, icon: FileText },
    { id: 'articles', label: copy.nav.documents, icon: FileCheck2 },
    { id: 'chats', label: copy.nav.chats, icon: MessageSquare },
    { id: 'profile', label: copy.nav.dealsShort, icon: Briefcase },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#27272a] bg-[#09090b]/95 px-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto grid max-w-[480px] grid-cols-5 gap-0.5">
        {mobileTabs.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg py-1.5 transition-colors active:scale-95 ${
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
