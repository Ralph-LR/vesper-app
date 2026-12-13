import React, { useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { CommunityScript } from '../types';
import { LIBRARY_SCRIPTS } from '../data/offers';
import { readFileAsDataUrl } from '../lib/supabase';

interface ScriptsViewProps {
  communityScripts: CommunityScript[];
  onSaveToMyScripts: (title: string, category: 'outreach' | 'objection', body: string) => void;
  onPublishCommunityScript: (params: {
    title: string;
    category: 'outreach' | 'objection';
    trigger: string;
    body: string;
    screenshotFile?: File | null;
  }) => Promise<{ error?: string }>;
  onOpenUserProfile: (username: string) => void;
  onNotify: (message: string) => void;
}

type SourceTab = 'team' | 'community';
type ScriptFilter = 'all' | 'outreach' | 'objection';

export const ScriptsView: React.FC<ScriptsViewProps> = ({
  communityScripts,
  onSaveToMyScripts,
  onPublishCommunityScript,
  onOpenUserProfile,
  onNotify,
}) => {
  const [sourceTab, setSourceTab] = useState<SourceTab>('team');
  const [filter, setFilter] = useState<ScriptFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  // Publish modal state
  const [publishOpen, setPublishOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'outreach' | 'objection'>('outreach');
  const [trigger, setTrigger] = useState('');
  const [body, setBody] = useState('');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleTeamScripts = useMemo(
    () =>
      filter === 'all'
        ? LIBRARY_SCRIPTS
        : LIBRARY_SCRIPTS.filter((s) => s.category === filter),
    [filter]
  );

  const visibleCommunityScripts = useMemo(
    () =>
      filter === 'all'
        ? communityScripts
        : communityScripts.filter((s) => s.category === filter),
    [communityScripts, filter]
  );

  const handleCopy = async (id: string, scriptTitle: string, scriptBody: string) => {
    try {
      await navigator.clipboard.writeText(scriptBody);
      setCopiedId(id);
      onNotify(`Скрипт «${scriptTitle}» скопирован`);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('Не удалось скопировать текст');
    }
  };

  const handlePickScreenshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      onNotify('Скриншот должен быть не больше 3 МБ');
      return;
    }
    setScreenshotFile(file);
    try {
      const url = await readFileAsDataUrl(file);
      setScreenshotPreview(url);
    } catch {
      setScreenshotPreview(null);
    }
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const res = await onPublishCommunityScript({
      title,
      category,
      trigger,
      body,
      screenshotFile,
    });
    setSubmitting(false);

    if (res.error) {
      onNotify(res.error);
      return;
    }

    setTitle('');
    setTrigger('');
    setBody('');
    setScreenshotFile(null);
    setScreenshotPreview(null);
    setPublishOpen(false);
    setSourceTab('community');
    onNotify('Скрипт опубликован в разделе «От участников»');
  };

  return (
    <div className="mx-auto max-w-[1140px] px-4 pb-24 pt-6 sm:px-6 md:pb-16 lg:px-8">
      {/* Sticky Header & Tabs */}
      <div className="sticky top-[56px] z-20 -mx-4 border-b border-white/[0.08] bg-black/82 px-4 pb-4 pt-3 backdrop-blur-2xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-col justify-between gap-3.5 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-[24px] font-bold tracking-[-0.02em] text-white sm:text-[28px]">
              Скрипты и возражения
            </h1>
            <p className="mt-1 text-[13.5px] text-neutral-400">
              Рабочие заходы для WhatsApp, Telegram и MAX — от команды VesperX и живого комьюнити.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setPublishOpen(true)}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            Опубликовать скрипт
          </button>
        </div>

        {/* Source Switcher + Category Filter */}
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.09] bg-white/[0.04] p-1">
            <button
              type="button"
              onClick={() => setSourceTab('team')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition-all ${
                sourceTab === 'team'
                  ? 'bg-white text-black'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              От команды VesperX
              <span className="font-mono text-[11px] opacity-70">{LIBRARY_SCRIPTS.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setSourceTab('community')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition-all ${
                sourceTab === 'community'
                  ? 'bg-white text-black'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              От участников
              <span className="font-mono text-[11px] opacity-70">{communityScripts.length}</span>
            </button>
          </div>

          <div
            role="group"
            aria-label="Категория скриптов"
            className="inline-flex items-center gap-1 self-start rounded-xl border border-white/[0.08] bg-black/50 p-1 sm:self-auto"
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
                className={`rounded-lg px-2.5 py-1 text-[12px] font-medium whitespace-nowrap transition-all ${
                  filter === tab.id
                    ? 'bg-white/[0.14] text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Team Scripts Grid */}
      {sourceTab === 'team' && (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleTeamScripts.map((script) => {
            const isCopied = copiedId === script.id;
            return (
              <article
                key={script.id}
                className="vesper-glass vesper-glass-hover flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="font-medium text-neutral-200">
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

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.08] pt-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveToMyScripts(script.title, script.category, script.body);
                      onNotify('Сохранено в «Мои скрипты» в профиле');
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-[12.5px] text-neutral-300 transition-colors hover:border-white/[0.18] hover:text-white active:scale-[0.98]"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    В мои скрипты
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy(script.id, script.title, script.body)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3.5 text-[12.5px] font-semibold text-black transition-all hover:bg-neutral-200 active:scale-[0.97]"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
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
      )}

      {/* Community Scripts Grid */}
      {sourceTab === 'community' && (
        <div className="mt-6">
          {visibleCommunityScripts.length === 0 ? (
            <div className="vesper-glass flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
              <Users className="h-7 w-7 text-neutral-400" />
              <h2 className="mt-3 font-display text-[18px] font-semibold text-white">
                Пока нет опубликованных скриптов от участников
              </h2>
              <p className="mt-1.5 max-w-md text-[13.5px] text-neutral-400">
                Поделитесь своей рабочей связкой и приложите скриншот переписки или отклика — ваш скрипт сразу появится здесь и в автоподстановке поиска.
              </p>
              <button
                type="button"
                onClick={() => setPublishOpen(true)}
                className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-[13px] font-semibold text-black hover:bg-neutral-200"
              >
                <Plus className="h-4 w-4" />
                Опубликовать первый скрипт
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {visibleCommunityScripts.map((script) => {
                const isCopied = copiedId === script.id;
                return (
                  <article
                    key={script.id}
                    className="vesper-glass vesper-glass-hover flex flex-col justify-between rounded-2xl p-5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <span className="font-medium text-neutral-200">
                          {script.category === 'outreach' ? 'Первое сообщение' : 'Возражение'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenUserProfile(script.authorUsername)}
                          className="font-mono text-neutral-300 transition-colors hover:text-white hover:underline"
                        >
                          @{script.authorUsername}
                        </button>
                      </div>

                      <h2 className="mt-2 font-display text-[16px] font-semibold text-white">
                        {script.title}
                      </h2>
                      <p className="mt-0.5 text-[12px] text-neutral-500">{script.trigger}</p>

                      <p className="mt-3 whitespace-pre-line text-[13.5px] leading-[1.65] text-neutral-300">
                        {script.body}
                      </p>

                      {script.screenshotUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxSrc(script.screenshotUrl!)}
                          className="mt-3.5 block w-full overflow-hidden rounded-xl border border-white/[0.1] bg-black/40"
                        >
                          <img
                            src={script.screenshotUrl}
                            alt={`Скриншот к скрипту ${script.title}`}
                            className="max-h-48 w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                          />
                        </button>
                      )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.08] pt-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSaveToMyScripts(script.title, script.category, script.body);
                          onNotify('Сохранено в «Мои скрипты»');
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-[12.5px] text-neutral-300 transition-colors hover:border-white/[0.18] hover:text-white"
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                        В мои скрипты
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(script.id, script.title, script.body)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3.5 text-[12.5px] font-semibold text-black hover:bg-neutral-200"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-700" />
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
          )}
        </div>
      )}

      {/* Modal: Publish Member Script */}
      {publishOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setPublishOpen(false)}
        >
          <div
            className="vesper-glass max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-3xl !bg-[#0A0A0E]/96 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
              <div>
                <h3 className="font-display text-[18px] font-bold text-white">
                  Опубликовать скрипт
                </h3>
                <p className="text-[12.5px] text-neutral-400">
                  Поддерживаются теги [Компания], [Город], [4.9], [200+]
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePublishSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="text-[11.5px] text-neutral-400">Название скрипта</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Например: Мягкий заход в автосервисы без сайта"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCategory('outreach')}
                  className={`h-9 rounded-xl text-[12.5px] font-semibold transition-colors ${
                    category === 'outreach'
                      ? 'bg-white text-black'
                      : 'border border-white/[0.1] bg-white/[0.03] text-neutral-400 hover:text-white'
                  }`}
                >
                  Первое сообщение
                </button>
                <button
                  type="button"
                  onClick={() => setCategory('objection')}
                  className={`h-9 rounded-xl text-[12.5px] font-semibold transition-colors ${
                    category === 'objection'
                      ? 'bg-white text-black'
                      : 'border border-white/[0.1] bg-white/[0.03] text-neutral-400 hover:text-white'
                  }`}
                >
                  Возражение
                </button>
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Когда срабатывает лучше всего</label>
                <input
                  type="text"
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value)}
                  placeholder="Например: Отвечают 3 из 10 в Telegram"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Текст скрипта</label>
                <textarea
                  rows={5}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Здравствуйте! Видел «[Компания]» в [Город]..."
                  className="mt-1 w-full resize-none rounded-xl border border-white/[0.1] bg-black/55 p-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                />
              </div>

              {/* Optional Screenshot Upload */}
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePickScreenshot}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/[0.18] bg-white/[0.03] px-3 py-3 text-[12.5px] text-neutral-300 transition-colors hover:border-white/35 hover:text-white"
                >
                  <ImagePlus className="h-4 w-4" />
                  {screenshotFile ? screenshotFile.name : 'Приложить скриншот переписки (необязательно)'}
                </button>
                {screenshotPreview && (
                  <div className="relative mt-2 overflow-hidden rounded-xl border border-white/[0.1]">
                    <img
                      src={screenshotPreview}
                      alt="Предпросмотр скриншота"
                      className="max-h-36 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setScreenshotFile(null);
                        setScreenshotPreview(null);
                      }}
                      className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || !title.trim() || !body.trim()}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white text-[13.5px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Опубликовать в комьюнити
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          onClick={() => setLightboxSrc(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/70 text-white"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxSrc}
            alt="Скриншот скрипта"
            className="max-h-[86vh] max-w-[92vw] rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
