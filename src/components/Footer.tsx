import React from 'react';
import { ActiveTab } from '../types';
import { LegalDocType } from './LegalModal';

interface FooterProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenLegal: (doc: LegalDocType) => void;
  onOpenFounderCard: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onOpenLegal,
  onOpenFounderCard,
}) => {
  return (
    <footer className="relative z-10 border-t border-[#222222] bg-[#0a0a0a] pb-20 md:pb-0">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 text-[12px] text-neutral-500 sm:px-6">
        <div className="flex items-center gap-1.5">
          <span>© 2026 VesperX ·</span>
          <button
            type="button"
            onClick={onOpenFounderCard}
            className="text-neutral-400 transition-colors hover:text-white"
          >
            Ralph
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="text-neutral-400 transition-colors hover:text-white"
          >
            Политика конфиденциальности (152-ФЗ)
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('pdn')}
            className="text-neutral-400 transition-colors hover:text-white"
          >
            Обработка ПДн (152-ФЗ)
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="text-neutral-400 transition-colors hover:text-white"
          >
            Пользовательское соглашение
          </button>
        </div>
      </div>
    </footer>
  );
};
