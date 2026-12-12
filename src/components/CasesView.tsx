import React from 'react';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { CaseStudy } from '../types';
import { formatRub } from '../utils/vesperHelpers';

interface CasesViewProps {
  cases: CaseStudy[];
}

export const CasesView: React.FC<CasesViewProps> = ({ cases }) => {
  const avgCheck =
    cases.length > 0
      ? Math.round(cases.reduce((acc, c) => acc + c.checkAmount, 0) / cases.length)
      : 0;

  return (
    <div className="mx-auto max-w-[1160px] px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.06] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-[-0.02em] text-white">
            Кейсы Vesper
          </h1>
          <p className="mt-1 text-[14px] text-zinc-400">
            Реальные сайты, закрытые через платформу — с нишей, сроком запуска и итоговым чеком.
          </p>
        </div>

        <div className="flex items-center gap-6 text-[13px] text-zinc-400">
          <div>
            <span>Проектов: </span>
            <strong className="font-mono tabular-nums text-white">{cases.length}</strong>
          </div>
          <div>
            <span>Средний чек: </span>
            <strong className="font-mono tabular-nums text-white">{formatRub(avgCheck)}</strong>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cases.map((item) => (
          <article
            key={item.id}
            className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
              item.isUserProject
                ? 'border-[#38BDF8]/30 bg-[#111521]'
                : 'border-white/[0.07] bg-[#111116]/95 hover:border-white/[0.14]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="text-zinc-400">
                  {item.nicheLabel} · {item.city}
                </span>
                {item.isUserProject && (
                  <span className="inline-flex items-center gap-1 font-medium text-[#7DD3FC]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Ваш кейс
                  </span>
                )}
              </div>

              <h2 className="mt-2 font-display text-[17px] font-semibold tracking-[-0.01em] text-white">
                {item.clientName}
              </h2>

              <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-300">
                {item.format}
              </p>

              <p className="mt-3 text-[12.5px] text-emerald-300/90">
                {item.resultMetric}
              </p>
            </div>

            <div className="mt-5 flex items-end justify-between gap-3 border-t border-white/[0.06] pt-4">
              <div className="flex items-center gap-4">
                <div>
                  <p className="text-[11px] text-zinc-500">Чек</p>
                  <p className="font-mono text-[14.5px] font-semibold tabular-nums text-white">
                    {formatRub(item.checkAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-500">Срок</p>
                  <p className="font-mono text-[13.5px] tabular-nums text-zinc-300">
                    {item.duration}
                  </p>
                </div>
              </div>

              <a
                href={item.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[12.5px] font-medium text-zinc-300 transition-colors hover:text-[#7DD3FC] whitespace-nowrap"
              >
                Сайт
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
