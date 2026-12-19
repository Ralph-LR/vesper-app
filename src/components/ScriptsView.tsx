import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Eye,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { CommunityScript, CustomScript } from '../types';
import {
  fillScriptPreview,
  LIBRARY_SCRIPTS,
  SCRIPT_VARIABLES,
} from '../data/offers';
import { useLanguage } from '../contexts/LanguageContext';

interface ScriptsViewProps {
  customScripts: CustomScript[];
  communityScripts: CommunityScript[];
  onSaveToMyScripts: (title: string, category: 'outreach' | 'objection', body: string) => void;
  onDeleteCustomScript?: (id: string) => void;
  onPublishCommunityScript: (params: {
    title: string;
    category: 'outreach' | 'objection';
    trigger: string;
    body: string;
    screenshotFile?: File | null;
  }) => Promise<{ error?: string }>;
  onOpenUserProfile: (username: string) => void;
  onOpenSearch?: () => void;
  onNotify: (message: string) => void;
}

type ScriptTab = 'all' | 'outreach' | 'objection' | 'mine';

interface DisplayScript {
  id: string;
  title: string;
  category: 'outreach' | 'objection';
  subtitle: string;
  body: string;
  isCustom: boolean;
  customId?: string;
}


const TAG_SPLIT_RE = /(\[(?:Компания|Город|Ниша|Рейтинг|Отзывы|4\.9|200\+)\])/gi;

function renderFormattedBody(body: string, usePreview: boolean): React.ReactNode {
  if (usePreview) {
    return fillScriptPreview(body);
  }
  const parts = body.split(TAG_SPLIT_RE);
  return parts.map((part, idx) => {
    if (TAG_SPLIT_RE.test(part)) {
      TAG_SPLIT_RE.lastIndex = 0;
      return (
        <span
          key={idx}
          className="rounded border border-[#27272a] bg-[#09090b] px-1.5 py-0.5 font-mono text-[12px] text-neutral-200"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const ScriptsView: React.FC<ScriptsViewProps> = ({
  customScripts,
  onSaveToMyScripts,
  onDeleteCustomScript,
  onOpenSearch,
  onNotify,
}) => {
  const { language, copy } = useLanguage();
  const [activeTab, setActiveTab] = useState<ScriptTab>('all');
  const [livePreview, setLivePreview] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const scriptTabs: { id: ScriptTab; label: string }[] = [
    { id: 'all', label: copy.scripts.tabAll },
    { id: 'outreach', label: copy.scripts.tabOutreach },
    { id: 'objection', label: copy.scripts.tabObjection },
    { id: 'mine', label: copy.scripts.tabMine },
  ];

  // Add custom script modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'outreach' | 'objection'>('outreach');
  const [body, setBody] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const savedKeys = useMemo(() => {
    const set = new Set<string>();
    for (const s of customScripts) {
      set.add(`${s.title.trim().toLowerCase()}::${s.body.trim().toLowerCase()}`);
    }
    return set;
  }, [customScripts]);

  const unifiedScripts = useMemo<DisplayScript[]>(() => {
    const starter: DisplayScript[] = LIBRARY_SCRIPTS.map((s) => ({
      id: s.id,
      title: s.title,
      category: s.category,
      subtitle: s.trigger,
      body: s.body,
      isCustom: false,
    }));

    const starterBodies = new Set(
      LIBRARY_SCRIPTS.map((s) => s.body.trim().toLowerCase())
    );

    const mine: DisplayScript[] = customScripts.map((s) => ({
      id: `custom-${s.id}`,
      customId: s.id,
      title: s.title,
      category: s.category,
      subtitle: copy.scripts.tabMine,
      body: s.body,
      isCustom: true,
    }));

    if (activeTab === 'mine') {
      return mine;
    }

    // In All / Outreach / Objection, include starter scripts + unique custom scripts not cloned verbatim from starter
    const extraCustom = mine.filter(
      (m) => !starterBodies.has(m.body.trim().toLowerCase())
    );
    const combined = [...extraCustom, ...starter];

    if (activeTab === 'outreach') {
      return combined.filter((s) => s.category === 'outreach');
    }
    if (activeTab === 'objection') {
      return combined.filter((s) => s.category === 'objection');
    }
    return combined;
  }, [activeTab, customScripts, copy.scripts.tabMine]);

  const handleCopy = async (script: DisplayScript) => {
    const textToCopy = livePreview ? fillScriptPreview(script.body) : script.body;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedId(script.id);
      onNotify(
        language === 'en'
          ? `Copied "${script.title}"`
          : livePreview
            ? `Пример текста «${script.title}» скопирован`
            : `Скрипт «${script.title}» скопирован`
      );
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      onNotify(language === 'en' ? 'Failed to copy text' : 'Не удалось скопировать текст');
    }
  };

  const handleUseInSearch = (script: DisplayScript) => {
    const key = `${script.title.trim().toLowerCase()}::${script.body.trim().toLowerCase()}`;
    if (!script.isCustom && !savedKeys.has(key)) {
      onSaveToMyScripts(script.title, script.category, script.body);
      onNotify(
        language === 'en'
          ? 'Saved to My Scripts — available in Search'
          : 'Сохранено в «Мои скрипты» — доступно в разделе «Поиск»'
      );
      return;
    }
    if (onOpenSearch) {
      onNotify(
        language === 'en'
          ? `"${script.title}" is ready to use in Search`
          : `Скрипт «${script.title}» готов к выбору в карточке компании`
      );
      onOpenSearch();
    } else {
      onNotify(
        language === 'en'
          ? 'Script is already in My Scripts and available in Search'
          : 'Скрипт уже в «Моих скриптах» и доступен в разделе «Поиск»'
      );
    }
  };

  const handleInsertVariable = (variable: string) => {
    const el = textareaRef.current;
    if (!el) {
      setBody((prev) => (prev ? `${prev} ${variable}` : variable));
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = `${body.slice(0, start)}${variable}${body.slice(end)}`;
    setBody(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const caret = start + variable.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const handleCreateScript = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle || !cleanBody) return;
    onSaveToMyScripts(cleanTitle, category, cleanBody);
    setTitle('');
    setBody('');
    setCategory('outreach');
    setModalOpen(false);
    setActiveTab('mine');
    onNotify(
      language === 'en'
        ? 'Script saved to My Scripts and available in Search'
        : 'Скрипт добавлен в «Мои скрипты» и доступен в разделе «Поиск»'
    );
  };

  return (
    <div className="min-h-[calc(100vh-106px)] pb-20 md:pb-12">
      <div className="mx-auto max-w-[1160px] px-4 pt-6 sm:px-6 lg:px-8">
        {/* Header + 4 Tabs + Primary White CTA */}
        <header className="border-b border-[#27272a] pb-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h1 className="font-display text-[22px] font-bold tracking-[-0.02em] text-white sm:text-[26px]">
                {copy.scripts.title}
              </h1>
              <p className="mt-1 text-[13px] text-neutral-400">
                {copy.scripts.subtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex h-9.5 shrink-0 items-center justify-center gap-1.5 self-start rounded-lg bg-white px-4 text-[13px] font-semibold text-black whitespace-nowrap transition-colors hover:bg-neutral-200 active:scale-[0.98] sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              <span>{copy.scripts.addCustomBtn}</span>
            </button>
          </div>

          {/* 4 Unified Tabs */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label={copy.scripts.title}
              className="no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-[#27272a] bg-[#121212] p-1"
            >
              {scriptTabs.map((tab) => {
                const isActive = activeTab === tab.id;
                const count =
                  tab.id === 'mine' ? customScripts.length : undefined;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-[#222226] text-white'
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {count !== undefined && count > 0 && (
                      <span className="font-mono text-[11px] tabular-nums text-neutral-400">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* Compact Live Variable Preview Bar */}
        <section
          aria-label={copy.scripts.livePreviewTitle}
          className="mt-4 flex flex-col justify-between gap-2.5 rounded-xl border border-[#27272a] bg-[#121212] px-4 py-2.5 sm:flex-row sm:items-center"
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
            <span className="font-medium text-neutral-300">
              {copy.scripts.livePreviewTitle}
            </span>
            <span aria-hidden="true" className="text-neutral-700">
              ·
            </span>
            <span className="text-neutral-500">
              {copy.scripts.livePreviewSample}
            </span>
          </div>

          <div
            role="group"
            aria-label={copy.scripts.livePreviewTitle}
            className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg border border-[#27272a] bg-[#09090b] p-0.5 sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setLivePreview(false)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium whitespace-nowrap transition-colors ${
                !livePreview
                  ? 'bg-[#222226] text-white'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Tag className="h-3 w-3" />
              <span>{copy.scripts.modeTags}</span>
            </button>
            <button
              type="button"
              onClick={() => setLivePreview(true)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium whitespace-nowrap transition-colors ${
                livePreview
                  ? 'bg-white text-black'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Eye className="h-3 w-3" />
              <span>{copy.scripts.modePreview}</span>
            </button>
          </div>
        </section>

        {/* Scripts Grid / Empty State for «Мои скрипты» */}
        {unifiedScripts.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-[#27272a] bg-[#121212] px-6 py-14 text-center">
            <p className="font-display text-[17px] font-semibold text-white">
              {copy.scripts.emptyMineTitle}
            </p>
            <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-neutral-400">
              {copy.scripts.emptyMineDesc}
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="mt-5 inline-flex h-9.5 items-center gap-1.5 rounded-lg bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200"
            >
              <Plus className="h-4 w-4" />
              <span>{copy.scripts.addCustomBtn}</span>
            </button>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {unifiedScripts.map((script) => {
              const isCopied = copiedId === script.id;
              const key = `${script.title.trim().toLowerCase()}::${script.body.trim().toLowerCase()}`;
              const isSavedInMine = script.isCustom || savedKeys.has(key);

              return (
                <article
                  key={script.id}
                  className="flex flex-col justify-between rounded-xl border border-[#27272a] bg-[#121212] p-5 transition-colors hover:border-[#3a3a3f] sm:p-6"
                >
                  <div>
                    {/* Quiet unboxed metadata line */}
                    <div className="flex items-center justify-between gap-2 text-[12px] text-neutral-500">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="font-medium text-neutral-300">
                          {script.category === 'outreach'
                            ? copy.scripts.tabOutreach
                            : copy.scripts.tabObjection}
                        </span>
                        <span aria-hidden="true" className="text-neutral-700">
                          ·
                        </span>
                        <span className="truncate">{script.subtitle}</span>
                      </div>

                      {script.isCustom && script.customId && onDeleteCustomScript && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCustomScript(script.customId!);
                            onNotify(
                              language === 'en'
                                ? 'Script removed'
                                : 'Скрипт удалён из «Моих скриптов»'
                            );
                          }}
                          title={copy.scripts.deleteBtn}
                          aria-label={copy.scripts.deleteBtn}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-white/[0.06] hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <h2 className="mt-2 font-display text-[16px] font-semibold leading-snug text-white">
                      {script.title}
                    </h2>

                    <p className="mt-3.5 whitespace-pre-line text-[14px] leading-[1.78] text-neutral-200">
                      {renderFormattedBody(script.body, livePreview)}
                    </p>
                  </div>

                  {/* Two clear card footer actions */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#27272a] pt-4">
                    <button
                      type="button"
                      onClick={() => handleUseInSearch(script)}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium whitespace-nowrap transition-colors active:scale-[0.98] ${
                        isSavedInMine
                          ? 'border-[#333338] bg-[#18181b] text-neutral-200 hover:border-neutral-500 hover:text-white'
                          : 'border-[#27272a] bg-[#09090b] text-neutral-300 hover:border-neutral-500 hover:text-white'
                      }`}
                    >
                      {isSavedInMine ? (
                        <>
                          <ArrowUpRight className="h-3.5 w-3.5 text-neutral-400" />
                          <span>{copy.scripts.useInSearchBtn}</span>
                        </>
                      ) : (
                        <>
                          <Search className="h-3.5 w-3.5 text-neutral-400" />
                          <span>{copy.scripts.useInSearchBtn}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopy(script)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3.5 text-[12.5px] font-semibold text-black whitespace-nowrap transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-700" />
                          <span>{copy.scripts.copiedBtn}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>{copy.scripts.copyBtn}</span>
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

      {/* Modal: «Добавить свой скрипт» with clickable variable chips */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={copy.scripts.modalTitle}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-[520px] rounded-xl border border-[#27272a] bg-[#121212] p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#27272a] pb-4">
              <div>
                <h2 className="font-display text-[18px] font-bold text-white">
                  {copy.scripts.modalTitle}
                </h2>
                <p className="mt-0.5 text-[12.5px] text-neutral-400">
                  {copy.scripts.emptyMineDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label={copy.scripts.modalCancelBtn}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272a] bg-[#09090b] text-neutral-400 transition-colors hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateScript} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="custom-script-title"
                  className="text-[12px] font-medium text-neutral-300"
                >
                  {copy.scripts.modalNameLabel}
                </label>
                <input
                  id="custom-script-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={language === 'en' ? 'e.g. Quick intro for auto shops' : 'Например: Короткий заход для автосервисов'}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-neutral-500 focus:outline-none"
                />
              </div>

              <div>
                <span className="text-[12px] font-medium text-neutral-300">
                  {copy.scripts.modalCategoryLabel}
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCategory('outreach')}
                    className={`h-9 rounded-lg text-[12.5px] font-medium transition-colors ${
                      category === 'outreach'
                        ? 'bg-white text-black'
                        : 'border border-[#27272a] bg-[#09090b] text-neutral-400 hover:text-white'
                    }`}
                  >
                    {copy.scripts.tabOutreach}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategory('objection')}
                    className={`h-9 rounded-lg text-[12.5px] font-medium transition-colors ${
                      category === 'objection'
                        ? 'bg-white text-black'
                        : 'border border-[#27272a] bg-[#09090b] text-neutral-400 hover:text-white'
                    }`}
                  >
                    {copy.scripts.tabObjection}
                  </button>
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="custom-script-body"
                    className="text-[12px] font-medium text-neutral-300"
                  >
                    {copy.scripts.modalBodyLabel}
                  </label>
                  <span className="text-[11.5px] text-neutral-500">
                    {language === 'en' ? 'Click tag to insert:' : 'Нажмите, чтобы вставить тег:'}
                  </span>
                </div>

                {/* Clickable Variable Chips */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {SCRIPT_VARIABLES.map((variable) => (
                    <button
                      key={variable}
                      type="button"
                      onClick={() => handleInsertVariable(variable)}
                      className="rounded-md border border-[#27272a] bg-[#09090b] px-2.5 py-1 font-mono text-[11.5px] text-neutral-200 transition-colors hover:border-neutral-500 hover:bg-[#18181b] hover:text-white active:scale-[0.97]"
                    >
                      {variable}
                    </button>
                  ))}
                </div>

                <textarea
                  ref={textareaRef}
                  id="custom-script-body"
                  rows={5}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={
                    language === 'en'
                      ? 'Hi! Found [Компания] in [Город] — great [Рейтинг] rating and [Отзывы] reviews...'
                      : 'Добрый день! Нашёл [Компания] в [Город] — у вас рейтинг [Рейтинг] и [Отзывы] отзывов...'
                  }
                  className="mt-2 w-full resize-none rounded-lg border border-[#27272a] bg-[#09090b] p-3 text-[13.5px] leading-[1.65] text-white placeholder:text-neutral-600 focus:border-neutral-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9.5 rounded-lg border border-[#27272a] bg-[#09090b] px-4 text-[13px] font-medium text-neutral-300 transition-colors hover:border-neutral-500 hover:text-white"
                >
                  {copy.scripts.modalCancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={!title.trim() || !body.trim()}
                  className="inline-flex h-9.5 items-center gap-1.5 rounded-lg bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:opacity-45"
                >
                  <Plus className="h-4 w-4" />
                  <span>{copy.scripts.modalSaveBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
