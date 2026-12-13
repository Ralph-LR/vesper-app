import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Download,
  FileText,
  ImagePlus,
  Loader2,
  Paperclip,
  PenSquare,
  X,
} from 'lucide-react';
import { Article, ArticleTag } from '../types';
import { safeMediaUrl } from '../lib/supabase';

interface ArticlesViewProps {
  articles: Article[];
  onPublishArticle: (params: {
    title: string;
    tag: ArticleTag;
    body: string;
    imageFile?: File | null;
    attachmentFile?: File | null;
  }) => Promise<{ error?: string }>;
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

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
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
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  const visibleArticles = useMemo(() => {
    if (selectedTag === 'Все') return articles;
    return articles.filter((a) => a.tag === selectedTag);
  }, [articles, selectedTag]);

  const activeArticle = useMemo(
    () => (readingId ? articles.find((a) => a.id === readingId) ?? null : null),
    [articles, readingId]
  );

  const resetEditor = () => {
    setTitle('');
    setTag('Продажи');
    setBody('');
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImagePreviewUrl(null);
    setImageFile(null);
    setAttachmentFile(null);
    setFormError(null);
  };

  const handleSelectImage = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Для обложки выберите изображение (PNG, JPG или WebP).');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setFormError('Размер обложки не должен превышать 3 МБ.');
      return;
    }
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
    setFormError(null);
  };

  const handleSelectAttachment = (file: File | null) => {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setFormError('Размер прикреплённого файла не должен превышать 3 МБ.');
      return;
    }
    setAttachmentFile(file);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 5) {
      setFormError('Добавьте заголовок статьи (от 5 символов).');
      return;
    }
    if (body.trim().length < 25) {
      setFormError('Напишите основной текст статьи (от 25 символов).');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    const res = await onPublishArticle({
      title: title.trim(),
      tag,
      body: body.trim(),
      imageFile,
      attachmentFile,
    });
    setSubmitting(false);

    if (res.error) {
      setFormError(res.error);
      return;
    }

    resetEditor();
    setEditorOpen(false);
    setSelectedTag('Все');
    onNotify('Статья опубликована в ленте Vesper');
  };

  // Full Article Reading View
  if (activeArticle) {
    const paragraphs = activeArticle.body
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    const safeCover = safeMediaUrl(activeArticle.imageUrl);
    const safeFile = safeMediaUrl(activeArticle.fileUrl);

    return (
      <div className="mx-auto max-w-[820px] px-4 pb-20 pt-8 sm:px-6">
        <button
          type="button"
          onClick={() => setReadingId(null)}
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-[13px] font-medium text-neutral-300 transition-colors hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-white active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" />
          Все статьи
        </button>

        <article className="vesper-glass mt-5 overflow-hidden rounded-3xl">
          {safeCover && (
            <div className="aspect-video w-full overflow-hidden border-b border-white/[0.06] bg-black/50">
              <img
                src={safeCover}
                alt={activeArticle.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          )}

          <div className="p-6 sm:p-9">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-neutral-400">
              <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-medium text-neutral-200">
                {activeArticle.tag}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatDate(activeArticle.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono">
                <Clock className="h-3 w-3" />
                {activeArticle.readMinutes} мин
              </span>
            </div>

            <h1 className="mt-4 font-display text-[24px] font-bold leading-snug tracking-[-0.02em] text-white sm:text-[30px]">
              {activeArticle.title}
            </h1>

            <div className="mt-5 flex items-center justify-between gap-3 border-y border-white/[0.06] py-3.5">
              <div className="flex items-center gap-2.5 text-[13px]">
                <span className="text-neutral-500">Автор:</span>
                <button
                  type="button"
                  onClick={() => onOpenUserProfile(activeArticle.authorUsername)}
                  className="font-medium text-white transition-colors hover:underline"
                >
                  {activeArticle.authorName}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenUserProfile(activeArticle.authorUsername)}
                  className="font-mono text-[12px] text-neutral-400 transition-colors hover:text-white"
                >
                  @{activeArticle.authorUsername}
                </button>
              </div>
              <span className="hidden text-[12px] text-neutral-500 sm:inline">
                {activeArticle.authorRole}
              </span>
            </div>

            <div className="mt-6 space-y-4 text-[15px] leading-[1.75] text-neutral-200">
              {paragraphs.map((para, idx) => (
                <p key={idx} className="whitespace-pre-line">
                  {para}
                </p>
              ))}
            </div>

            {safeFile && (
              <div className="mt-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.05] text-neutral-200">
                    <FileText className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-white">
                      {activeArticle.fileName || 'Прикреплённый материал'}
                    </p>
                    <p className="text-[11.5px] text-neutral-500">
                      Чек-лист / шаблон к статье
                    </p>
                  </div>
                </div>
                <a
                  href={safeFile}
                  download={activeArticle.fileName || 'material'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-[12.5px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Скачать файл
                </a>
              </div>
            )}
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1120px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.06] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-[-0.02em] text-white sm:text-[28px]">
            Статьи
          </h1>
          <p className="mt-1 text-[14px] text-neutral-400">
            База знаний и разборы участников Vesper — гайды, чек-листы, шаблоны смет и кейсы продаж.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditorOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
        >
          <PenSquare className="h-4 w-4" />
          Написать статью
        </button>
      </div>

      {/* Tag Filters */}
      <div className="mt-5 flex flex-wrap items-center gap-1.5">
        {(['Все', ...ARTICLE_TAGS] as const).map((t) => {
          const active = selectedTag === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setSelectedTag(t)}
              className={`rounded-xl px-3.5 py-1.5 text-[13px] font-medium transition-all active:scale-[0.98] ${
                active
                  ? 'bg-white text-black'
                  : 'border border-white/[0.06] bg-white/[0.025] text-neutral-400 hover:border-white/[0.14] hover:text-white'
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>

      {/* Articles Feed or Clean Empty State */}
      {visibleArticles.length === 0 ? (
        <div className="vesper-glass mt-8 flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-neutral-300">
            <BookOpen className="h-5 w-5" />
          </div>
          <p className="mt-4 font-display text-[17.5px] font-semibold text-white">
            {articles.length === 0
              ? 'В базе знаний пока нет статей'
              : `По тегу «${selectedTag}» пока нет публикаций`}
          </p>
          <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-neutral-400">
            Поделитесь рабочим гайдом, разбором сделки или прикрепите шаблон договора / сметы для участников платформы.
          </p>
          <button
            type="button"
            onClick={() => setEditorOpen(true)}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-4.5 py-2.5 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
          >
            <PenSquare className="h-4 w-4" />
            Написать первую статью
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleArticles.map((article) => {
            const excerpt = article.body.replace(/\s+/g, ' ').trim();
            const safeCover = safeMediaUrl(article.imageUrl);
            const safeFile = safeMediaUrl(article.fileUrl);

            return (
              <article
                key={article.id}
                onClick={() => setReadingId(article.id)}
                className="vesper-glass vesper-glass-hover group flex cursor-pointer flex-col justify-between overflow-hidden rounded-3xl"
              >
                <div>
                  {safeCover && (
                    <div className="aspect-video w-full overflow-hidden border-b border-white/[0.06] bg-black/40">
                      <img
                        src={safeCover}
                        alt={article.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                    </div>
                  )}

                  <div className="p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-2 text-[11.5px] text-neutral-500">
                      <span className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 font-medium text-neutral-300">
                        {article.tag}
                      </span>
                      <div className="flex items-center gap-2 font-mono">
                        <span>{formatDate(article.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{article.readMinutes} мин</span>
                      </div>
                    </div>

                    <h2 className="mt-3 font-display text-[18px] font-semibold leading-snug tracking-[-0.015em] text-white transition-colors group-hover:text-neutral-100">
                      {article.title}
                    </h2>

                    <p className="mt-2.5 line-clamp-3 text-[13.5px] leading-relaxed text-neutral-400">
                      {excerpt}
                    </p>

                    {safeFile && (
                      <div
                        className="mt-4 inline-flex max-w-full items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[12px] text-neutral-300"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Paperclip className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                        <a
                          href={safeFile}
                          download={article.fileName || 'material'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="truncate hover:text-white hover:underline"
                        >
                          {article.fileName || 'Скачать вложение'}
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                <div
                  className="mx-5 mb-5 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3.5 sm:mx-6 sm:mb-6"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onOpenUserProfile(article.authorUsername)}
                    className="flex min-w-0 items-center gap-1.5 text-left text-[12.5px] text-neutral-400 transition-colors hover:text-white"
                  >
                    <span className="truncate font-medium text-neutral-200 hover:underline">
                      {article.authorName}
                    </span>
                    <span className="shrink-0 font-mono text-[11.5px] text-neutral-500">
                      @{article.authorUsername}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReadingId(article.id)}
                    className="shrink-0 text-[12.5px] font-medium text-neutral-300 transition-colors hover:text-white"
                  >
                    Читать →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Article Editor Modal with Cover Image + File Attachment */}
      <AnimatePresence>
        {editorOpen && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditorOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-md"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Написать статью"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex max-h-[90vh] w-full max-w-[660px] flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0A0A0D]/95 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_32px_90px_rgba(0,0,0,0.92)] backdrop-blur-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] px-6 py-4">
                <div>
                  <h2 className="font-display text-[17px] font-semibold text-white">
                    Новая статья
                  </h2>
                  <p className="text-[12px] text-neutral-500">
                    Публикация сохранится в облачной базе и сразу появится в ленте «Статьи»
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  aria-label="Закрыть редактор"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-neutral-400 transition-colors hover:bg-white/[0.1] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-6 py-5">
                <div>
                  <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                    Заголовок
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Например: Как мы закрыли клинику на 140 000 ₽ с одного разбора"
                    className="w-full rounded-xl border border-white/[0.08] bg-black/50 px-3.5 py-2.5 text-[14px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                    Тег
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {ARTICLE_TAGS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTag(t)}
                        className={`rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                          tag === t
                            ? 'bg-white text-black'
                            : 'border border-white/[0.08] bg-white/[0.03] text-neutral-400 hover:text-white'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                    Текст статьи
                  </label>
                  <textarea
                    rows={7}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Поделитесь практическим опытом, структурой оффера, ошибками или рабочими цифрами..."
                    className="w-full resize-y rounded-2xl border border-white/[0.08] bg-black/50 p-3.5 text-[13.5px] leading-relaxed text-neutral-100 placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                  />
                </div>

                {/* Attachments Row: Cover Image + File (Checklist / Estimate / Contract) */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                      Обложка / фото
                    </label>
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleSelectImage(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                    />
                    {imagePreviewUrl ? (
                      <div className="relative overflow-hidden rounded-xl border border-white/[0.1]">
                        <img
                          src={imagePreviewUrl}
                          alt="Обложка статьи"
                          className="h-24 w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
                            setImagePreviewUrl(null);
                            setImageFile(null);
                          }}
                          className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/80 text-white hover:bg-black"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        className="flex h-24 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/[0.12] bg-white/[0.02] px-3 text-center text-[12px] text-neutral-400 transition-colors hover:border-white/[0.24] hover:bg-white/[0.05] hover:text-white"
                      >
                        <ImagePlus className="h-4 w-4" />
                        <span>Прикрепить фото</span>
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                      Файл (чек-лист, смета, договор)
                    </label>
                    <input
                      ref={docInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.md,.zip,.fig,.png,.jpg,.jpeg"
                      className="hidden"
                      onChange={(e) => {
                        handleSelectAttachment(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                    />
                    {attachmentFile ? (
                      <div className="flex h-24 flex-col justify-between rounded-xl border border-white/[0.1] bg-white/[0.04] p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-neutral-300" />
                            <span className="truncate text-[12.5px] font-medium text-white">
                              {attachmentFile.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setAttachmentFile(null)}
                            className="shrink-0 text-neutral-400 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="font-mono text-[11px] text-neutral-500">
                          {formatFileSize(attachmentFile.size)}
                        </p>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => docInputRef.current?.click()}
                        className="flex h-24 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/[0.12] bg-white/[0.02] px-3 text-center text-[12px] text-neutral-400 transition-colors hover:border-white/[0.24] hover:bg-white/[0.05] hover:text-white"
                      >
                        <Paperclip className="h-4 w-4" />
                        <span>Прикрепить файл (до 3 МБ)</span>
                      </button>
                    )}
                  </div>
                </div>

                {formError && <p className="text-[12.5px] text-rose-300">{formError}</p>}

                <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.06] pt-4">
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-4 py-2 text-[13px] font-medium text-neutral-300 transition-colors hover:bg-white/[0.08] hover:text-white"
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-4.5 py-2 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50"
                  >
                    {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>{submitting ? 'Публикуем...' : 'Опубликовать'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
