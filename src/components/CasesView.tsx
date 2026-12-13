import React from 'react';
import { ArrowUpRight, Globe, ShieldCheck } from 'lucide-react';
import { CaseStudy } from '../types';
import { formatRub } from '../utils/vesperHelpers';

interface CasesViewProps {
  cases: CaseStudy[];
  onOpenUserProfile: (username: string) => void;
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url.replace(/^https?:\/\//, '');
  }
}

export const CasesView: React.FC<CasesViewProps> = ({ cases, onOpenUserProfile }) => {
  const avgCheck =
    cases.length > 0
      ? Math.round(cases.reduce((acc, c) => acc + c.checkAmount, 0) / cases.length)
      : 0;

  return (
    <div className="mx-auto max-w-[1220px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.06] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-[-0.02em] text-white sm:text-[28px]">
            Кейсы Vesper
          </h1>
          <p className="mt-1 text-[14px] text-neutral-400">
            Реальные сайты участников платформы — с превью, сроком запуска, чеком и профилем автора.
          </p>
        </div>

        <div className="flex items-center gap-6 text-[13px] text-neutral-400">
          <div>
            <span>Проектов: </span>
            <strong className="font-mono tabular-nums text-white">{cases.length}</strong>
          </div>
          <div>
            <span>Средний чек: </span>
            <strong className="font-mono tabular-nums text-white">
              {formatRub(avgCheck)}
            </strong>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {cases.map((item) => {
          const domain = extractDomain(item.liveUrl);
          return (
            <article
              key={item.id}
              className={`group vesper-glass vesper-glass-hover flex flex-col overflow-hidden rounded-3xl hover:-translate-y-0.5 ${
                item.isUserProject ? '!border-white/[0.18] !bg-white/[0.05]' : ''
              }`}
            >
              {/* 16:9 Website Preview Frame */}
              <div className="relative aspect-video w-full overflow-hidden border-b border-white/[0.06] bg-[#0B0B0E]">
                {/* Monochrome Apple Dark Glass browser fallback preview */}
                <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-br from-[#141418] via-[#0B0B0E] to-[#050507] p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-white/20" />
                      <span className="h-2 w-2 rounded-full bg-white/15" />
                      <span className="h-2 w-2 rounded-full bg-white/10" />
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-black/50 px-2 py-0.5 font-mono text-[10.5px] text-neutral-300">
                      <Globe className="h-3 w-3 text-neutral-400" />
                      {domain}
                    </span>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-neutral-400">
                      {item.nicheLabel}
                    </p>
                    <p className="mt-1 font-display text-[17px] font-bold text-white">
                      {item.clientName}
                    </p>
                  </div>
                </div>

                {item.previewImage && (
                  <img
                    src={item.previewImage}
                    alt={`Превью сайта ${item.clientName}`}
                    referrerPolicy="no-referrer"
                    className="relative z-10 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-[#0A0A0D]/80 via-transparent to-black/20"
                />

                {item.isUserProject && (
                  <span className="absolute left-3 top-3 z-30 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                    <ShieldCheck className="h-3.5 w-3.5 text-white" />
                    Ваш кейс
                  </span>
                )}
              </div>

              {/* Card Body */}
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <p className="text-[12px] text-neutral-400">
                    {item.nicheLabel} · {item.city}
                  </p>

                  <h2 className="mt-1.5 font-display text-[17.5px] font-semibold tracking-[-0.01em] text-white">
                    {item.clientName}
                  </h2>

                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-neutral-300">
                    {item.format}
                  </p>

                  <p className="mt-3 text-[12.5px] font-medium text-neutral-200">
                    {item.resultMetric}
                  </p>

                  {/* Clickable Author @username */}
                  <div className="mt-3 flex items-center gap-1.5 text-[12px] text-neutral-500">
                    <span>Автор:</span>
                    <button
                      type="button"
                      onClick={() => onOpenUserProfile(item.authorUsername)}
                      className="font-mono text-neutral-300 transition-colors hover:text-white hover:underline"
                    >
                      @{item.authorUsername}
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex items-end justify-between gap-3 border-t border-white/[0.06] pt-4">
                  <div className="flex items-center gap-4">
                    <div>
                      <p className="text-[11px] text-neutral-500">Чек</p>
                      <p className="font-mono text-[14.5px] font-semibold tabular-nums text-white">
                        {formatRub(item.checkAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-neutral-500">Срок</p>
                      <p className="font-mono text-[13.5px] tabular-nums text-neutral-300">
                        {item.duration}
                      </p>
                    </div>
                  </div>

                  <a
                    href={item.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[12.5px] font-medium text-neutral-200 transition-colors hover:border-white/[0.18] hover:bg-white/[0.1] hover:text-white whitespace-nowrap active:scale-[0.97]"
                  >
                    Сайт
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
