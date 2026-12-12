import React, { useState } from 'react';
import { BookmarkPlus, Check, Copy } from 'lucide-react';
import { LIBRARY_SCRIPTS, LibraryScript } from '../data/offers';

interface ScriptsViewProps {
  onSaveToMyScripts: (title: string, category: 'outreach' | 'objection', body: string) => void;
  onNotify: (message: string) => void;
}

type ScriptFilter = 'all' | 'outreach' | 'objection';

export const ScriptsView: React.FC<ScriptsViewProps> = ({
  onSaveToMyScripts,
  onNotify,
}) => {
  const [filter, setFilter] = useState<ScriptFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleScripts =
    filter === 'all'
      ? LIBRARY_SCRIPTS
      : LIBRARY_SCRIPTS.filter((s) => s.category === filter);

  const handleCopy = async (script: LibraryScript) => {
    try {
      await navigator.clipboard.writeText(script.body);
      setCopiedId(script.id);
      onNotify(`Скрипт «${script.title}» скопирован`);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('Не удалось скопировать текст');
    }
  };

  return (
    <div className="mx-auto max-w-[1100px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-[-0.02em] text-white sm:text-[28px]">
            Скрипты и возражения
          </h1>
          <p className="mt-1 text-[14px] text-neutral-400">
            Проверенные первые сообщения для WhatsApp, Telegram и MAX и спокойные ответы на частые возражения.
          </p>
        </div>

        <div
          role="group"
          aria-label="Категория скриптов"
          className="inline-flex items-center gap-1 self-start rounded-xl border border-white/[0.09] bg-white/[0.04] p-1 backdrop-blur-2xl sm:self-auto"
        >
          {(
            [
              { id: 'all', label: 'Все' },
              { id: 'outreach', label: 'Первое сообщение' },
              { id: 'objection', label: 'Возражения' },
            ] as { id: ScriptFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-all active:scale-[0.98] ${
                filter === tab.id
                  ? 'bg-white text-black'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {visibleScripts.map((script) => {
          const isCopied = copiedId === script.id;
          return (
            <article
              key={script.id}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] backdrop-blur-2xl transition-all duration-150 hover:border-white/[0.18] hover:bg-white/[0.045]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-neutral-300">
                    {script.category === 'outreach' ? 'Первое сообщение' : 'Ответ на возражение'}
                  </span>
                  <span className="text-neutral-500">{script.trigger}</span>
                </div>

                <h2 className="mt-2 font-display text-[16px] font-semibold text-white">
                  {script.title}
                </h2>

                <p className="mt-3 text-[13.5px] leading-[1.65] text-neutral-300">
                  {script.body}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3.5">
                <button
                  type="button"
                  onClick={() => {
                    onSaveToMyScripts(script.title, script.category, script.body);
                    onNotify('Сохранено в «Мои скрипты» в профиле');
                  }}
                  className="inline-flex items-center gap-1.5 text-[12.5px] text-neutral-400 transition-colors hover:text-white active:scale-[0.98]"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  В мои скрипты
                </button>

                <button
                  type="button"
                  onClick={() => handleCopy(script)}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.06] px-3 text-[12.5px] font-medium text-white transition-all hover:border-white/[0.2] hover:bg-white/[0.12] active:scale-[0.97]"
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Скопировано
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Копировать
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
