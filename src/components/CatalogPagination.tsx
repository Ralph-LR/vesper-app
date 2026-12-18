import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface CatalogPaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
}

function buildPageTokens(currentPage: number, totalPages: number): (number | 'ellipsis-left' | 'ellipsis-right')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const tokens: (number | 'ellipsis-left' | 'ellipsis-right')[] = [1];

  let start = Math.max(2, currentPage - 1);
  let end = Math.min(totalPages - 1, currentPage + 1);

  if (currentPage <= 3) {
    start = 2;
    end = 4;
  } else if (currentPage >= totalPages - 2) {
    start = totalPages - 3;
    end = totalPages - 1;
  }

  if (start > 2) {
    tokens.push('ellipsis-left');
  }

  for (let p = start; p <= end; p += 1) {
    tokens.push(p);
  }

  if (end < totalPages - 1) {
    tokens.push('ellipsis-right');
  }

  tokens.push(totalPages);
  return tokens;
}

export const CatalogPagination: React.FC<CatalogPaginationProps> = ({
  currentPage,
  totalItems,
  pageSize = 20,
  onPageChange,
  itemLabel,
}) => {
  const { language, copy } = useLanguage();
  if (totalItems === 0) return null;

  const resolvedLabel = itemLabel ?? copy.search.companiesWord;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, safePage * pageSize);
  const pageTokens = buildPageTokens(safePage, totalPages);

  return (
    <nav
      aria-label={language === 'en' ? 'Catalog pagination' : 'Пагинация каталога'}
      className="vesper-glass mt-6 flex flex-col items-center justify-between gap-3 rounded-2xl px-4 py-3.5 sm:flex-row sm:px-5"
    >
      <p className="font-mono text-[12px] tabular-nums text-neutral-400">
        {copy.search.showingRange}{' '}
        <span className="font-semibold text-white">
          {startItem}–{endItem}
        </span>{' '}
        {copy.search.ofWord}{' '}
        <span className="font-semibold text-white">
          {totalItems.toLocaleString(language === 'en' ? 'en-US' : 'ru-RU')}
        </span>{' '}
        {resolvedLabel}
      </p>

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.035] px-3 text-[12.5px] font-medium text-neutral-200 transition-all hover:border-white/[0.2] hover:bg-white/[0.08] hover:text-white active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35 whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{copy.search.prevPage}</span>
          </button>

          <div className="flex items-center gap-1">
            {pageTokens.map((token) => {
              if (token === 'ellipsis-left' || token === 'ellipsis-right') {
                return (
                  <span
                    key={token}
                    aria-hidden="true"
                    className="flex h-9 w-7 items-center justify-center font-mono text-[12px] text-neutral-500 select-none"
                  >
                    …
                  </span>
                );
              }
              const isActive = token === safePage;
              return (
                <button
                  key={token}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onPageChange(token)}
                  className={`flex h-9 min-w-[36px] items-center justify-center rounded-xl px-2 font-mono text-[12.5px] font-medium tabular-nums transition-all active:scale-[0.96] ${
                    isActive
                      ? 'bg-white font-semibold text-black shadow-[0_2px_12px_rgba(255,255,255,0.16)]'
                      : 'border border-white/[0.07] bg-white/[0.03] text-neutral-400 hover:border-white/[0.18] hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {token}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.035] px-3 text-[12.5px] font-medium text-neutral-200 transition-all hover:border-white/[0.2] hover:bg-white/[0.08] hover:text-white active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35 whitespace-nowrap"
          >
            <span>{copy.search.nextPage}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </nav>
  );
};
