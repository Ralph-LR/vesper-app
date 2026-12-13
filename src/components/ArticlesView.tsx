import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Clock, PenSquare, X } from 'lucide-react';
import { Article, ArticleTag } from '../types';

interface ArticlesViewProps {
  articles: Article[];
  onPublishArticle: (params: { title: string; tag: ArticleTag; body: string }) => void;
  onOpenUserProfile: (username: string) => void;
  onNotify: (message: string) => void;
}

const ARTICLE_TAGS: ArticleTag[] = ['Продажи', 'Дизайн', 'Разработка', 'Офферы', 'Кейсы'];

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
    });
  } catch {
    return '';
  }
}

export const ArticlesView: React.FC<ArticlesViewProps> = ({
  articles,
  onPublishArticle,
  onOpenUserProfile,
  onNotify,
}) => {
  const [selectedTag, setSelectedTag] = useState<'Все' | ArticleTag>('Все');
  const [readingId, setReadingId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [tag, setTag] = useState<ArticleTag>('Продажи');
  const [body, setBody] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const visibleArticles = useMemo(() => {
    if (selectedTag === 'Все') return articles;
    return articles.filter((a) => a.tag === selectedTag);
  }, [articles, selectedTag]);

  const activeArticle = useMemo(
    () => (readingId ? articles.find((a) => a.id === readingId) ?? null : null),
    [articles, readingId]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 5) {
      setFormError('Добавьте заголовок статьи (от 5 символов).');
      return;
    }
    if (body.trim().length < 25) {
      setFormError('Напишите основной текст статьи (от 25 символов).');
      return;
    }

    onPublishArticle({ title, tag, body });
    setTitle('');
    setBody('');
    setTag('Продажи');
    setFormError(null);
    setEditorOpen(false);
    setSelectedTag('Все');
    onNotify('Статья опубликована в ленте');
  };

  if (activeArticle) {
    return (
      <div className="mx-auto max-w-[820px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => setReadingId(null)}
          className="inline-flex items-center gap-1.5 text-[13px] text-neutral-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Все статьи
        </button>

        <article className="vesper-glass mt-5 rounded-3xl p-6 sm:p-9">
          <div className="flex flex-wrap items-center gap-2.5 text-[12px] text-neutral-400">
            <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-medium text-neutral-200">
              {activeArticle.tag}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-neutral-500">
              <Clock className="h-3.5 w-3.5" />
              {activeArticle.readMinutes} мин
            </span>
            <span aria-hidden="true" className="text-neutral-600">
              ·
            </span>
            <span>{formatDate(activeArticle.createdAt)}</span>
          </div>

          <h1 className="mt-4 font-display text-[24px] font-bold leading-snug tracking-[-0.02em] text-white sm:text-[30px]">
            {activeArticle.title}
          </h1>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-white/[0.06] py-3.5 text-[13px]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenUserProfile(activeArticle.authorUsername)}
                className="font-medium text-white hover:underline"
              >
                {activeArticle.authorName}
              </button>
              <button
                type="button"
                onClick={() => onOpenUserProfile(activeArticle.authorUsername)}
                className="font-mono text-[12px] text-neutral-400 hover:text-white"
              >
                @{activeArticle.authorUsername}
              </button>
              <span aria-hidden="true" className="text-neutral-600">
                ·
              </span>
              <span className="text-neutral-500">{activeArticle.authorRole}</span>
            </div>
          </div>

          <div className="mt-6 space-y-4 text-[15px] leading-[1.75] text-neutral-200">
            {activeArticle.body.split('\n\n').map((paragraph, idx) => (
              <p key={idx} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1100px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.06] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-[-0.02em] text-white sm:text-[28px]">
            Статьи
          </h1>
          <p className="mt-1 text-[14px] text-neutral-400">
            Гайды, разборы сделок и практические заметки участников Vesper.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditorOpen(true);
            setFormError(null);
          }}
          className="inline-flex h-9.5 items-center gap-2 self-start rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] sm:self-auto"
        >
          <PenSquare className="h-4 w-4" />
          Написать статью
        </button>
      </div>

      {/* Tag Filter Bar */}
      <div className="no-scrollbar mt-5 flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['Все', ...ARTICLE_TAGS] as const).map((t) => {
          const active = selectedTag === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setSelectedTag(t)}
              className={`rounded-xl border px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-colors active:scale-[0.98] ${
                active
                  ? 'border-white/25 bg-white text-black'
                  : 'border-white/[0.06] bg-white/[0.03] text-neutral-400 hover:border-white/[0.14] hover:text-white'
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>

      {/* Articles Feed */}
      <div className="mt-5 space-y-3">
        {visibleArticles.map((article) => (
          <article
            key={article.id}
            onClick={() => setReadingId(article.id)}
            className="vesper-glass vesper-glass-hover group cursor-pointer rounded-2xl p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-medium text-neutral-200">
                  {article.tag}
                </span>
                {article.isUserArticle && (
                  <span className="font-mono text-[11px] text-neutral-300">
                    · ваша публикация
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 font-mono text-[11.5px] text-neutral-500">
                <span>{formatDate(article.createdAt)}</span>
                <span aria-hidden="true">·</span>
                <span>{article.readMinutes} мин</span>
              </div>
            </div>

            <h2 className="mt-3 font-display text-[18.5px] font-semibold leading-snug tracking-[-0.01em] text-white transition-colors group-hover:text-white">
              {article.title}
            </h2>

            <p className="mt-2 line-clamp-2 text-[14px] leading-[1.65] text-neutral-400">
              {article.body}
            </p>

            <div
              className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3.5 text-[12.5px]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenUserProfile(article.authorUsername)}
                  className="font-medium text-neutral-200 hover:text-white hover:underline"
                >
                  {article.authorName}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenUserProfile(article.authorUsername)}
                  className="font-mono text-[12px] text-neutral-400 hover:text-white"
                >
                  @{article.authorUsername}
                </button>
                <span className="hidden sm:inline text-neutral-600">·</span>
                <span className="hidden sm:inline text-neutral-500">{article.authorRole}</span>
              </div>

              <button
                type="button"
                onClick={() => setReadingId(article.id)}
                className="text-[12.5px] font-medium text-neutral-400 transition-colors hover:text-white"
              >
                Читать →
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Frosted-Glass Article Editor Modal */}
      <AnimatePresence>
        {editorOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Новая статья"
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setEditorOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-md"
            />

            <motion.form
              onSubmit={handleSubmit}
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-[640px] overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0B0B0F]/95 p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1),0_32px_90px_rgba(0,0,0,0.92)] backdrop-blur-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
                <div>
                  <h2 className="font-display text-[18px] font-semibold text-white">
                    Новая публикация
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-neutral-400">
                    Поделитесь разбором сделки, кейсом или рабочим приёмом с участниками Vesper.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  aria-label="Закрыть редактор"
                  className="flex h-8.5 w-8.5 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-neutral-400 hover:bg-white/[0.1] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="block text-[12px] font-medium text-neutral-400">
                    Заголовок
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Например: Как я закрыл 3 лендинга в Казани за две недели"
                    className="mt-1.5 h-10.5 w-full rounded-xl border border-white/[0.08] bg-black/50 px-3.5 text-[14px] text-white placeholder:text-neutral-500 focus:border-white/[0.22] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-neutral-400">Тег</label>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {ARTICLE_TAGS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTag(t)}
                        className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                          tag === t
                            ? 'border-white/25 bg-white text-black'
                            : 'border-white/[0.08] bg-white/[0.03] text-neutral-400 hover:text-white'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-neutral-400">
                    Текст статьи
                  </label>
                  <textarea
                    rows={8}
                    value={body}
                    onChange={(e) => {
                      setBody(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Опишите задачу клиента, решение, сроки и результат..."
                    className="mt-1.5 w-full resize-none rounded-xl border border-white/[0.08] bg-black/50 p-3.5 text-[14px] leading-[1.65] text-white placeholder:text-neutral-500 focus:border-white/[0.22] focus:outline-none"
                  />
                </div>

                {formError && <p className="text-[12.5px] text-rose-400">{formError}</p>}

                <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.06] pt-4">
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="h-10 rounded-xl px-4 text-[13px] font-medium text-neutral-400 hover:text-white"
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    className="h-10 rounded-xl bg-white px-5 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                  >
                    Опубликовать
                  </button>
                </div>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
