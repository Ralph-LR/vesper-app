import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  FolderPlus,
  Globe,
  ImagePlus,
  Loader2,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import { CaseStudy } from '../types';
import { formatRub } from '../utils/vesperHelpers';
import { safeHref } from '../lib/supabase';

interface CasesViewProps {
  cases: CaseStudy[];
  defaultCity: string;
  onPublishCase: (params: {
    clientName: string;
    city: string;
    nicheLabel: string;
    format: string;
    duration: string;
    checkAmount: number;
    resultMetric: string;
    liveUrl: string;
    previewFile?: File | null;
  }) => Promise<{ error?: string }>;
  onOpenUserProfile: (username: string) => void;
  onNotify: (message: string) => void;
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url.replace(/^https?:\/\//, '');
  }
}

export const CasesView: React.FC<CasesViewProps> = ({
  cases,
  defaultCity,
  onPublishCase,
  onOpenUserProfile,
  onNotify,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [clientName, setClientName] = useState('');
  const [city, setCity] = useState(defaultCity || '');
  const [nicheLabel, setNicheLabel] = useState('');
  const [format, setFormat] = useState('');
  const [duration, setDuration] = useState('14 дней');
  const [checkAmount, setCheckAmount] = useState('65000');
  const [resultMetric, setResultMetric] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const avgCheck =
    cases.length > 0
      ? Math.round(cases.reduce((acc, c) => acc + c.checkAmount, 0) / cases.length)
      : 0;

  const resetForm = () => {
    setClientName('');
    setCity(defaultCity || '');
    setNicheLabel('');
    setFormat('');
    setDuration('14 дней');
    setCheckAmount('65000');
    setResultMetric('');
    setLiveUrl('');
    setPreviewFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setFormError(null);
  };

  const handleSelectPreview = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Для обложки кейса выберите изображение (PNG, JPG или WebP).');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setFormError('Размер изображения не должен превышать 3 МБ.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clientName.trim().length < 2) {
      setFormError('Укажите название клиента или проекта.');
      return;
    }
    if (!safeHref(liveUrl)) {
      setFormError('Укажите корректную ссылку на готовый сайт (например, https://example.ru).');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    const res = await onPublishCase({
      clientName: clientName.trim(),
      city: city.trim() || defaultCity || 'Россия',
      nicheLabel: nicheLabel.trim() || 'Веб-разработка',
      format: format.trim() || 'Разработка сайта',
      duration: duration.trim() || '14 дней',
      checkAmount: Math.max(0, Number(checkAmount) || 0),
      resultMetric: resultMetric.trim() || 'Сайт запущен на домене клиента',
      liveUrl: liveUrl.trim(),
      previewFile,
    });
    setSubmitting(false);

    if (res.error) {
      setFormError(res.error);
      return;
    }

    resetForm();
    setModalOpen(false);
    onNotify('Кейс опубликован в облачной базе Vesper');
  };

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

        <div className="flex flex-wrap items-center gap-4">
          {cases.length > 0 && (
            <div className="flex items-center gap-5 text-[13px] text-neutral-400">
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
          )}

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Добавить кейс
          </button>
        </div>
      </div>

      {cases.length === 0 ? (
        <div className="vesper-glass mt-10 flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-neutral-300">
            <FolderPlus className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-[18px] font-semibold text-white">
            В каталоге пока нет опубликованных кейсов
          </h2>
          <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-neutral-400">
            Добавьте свой первый завершённый проект со ссылкой на сайт, чеком и результатом — он сразу появится в общей ленте и в вашем профиле.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-4.5 py-2.5 text-[13.5px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Опубликовать первый кейс
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {cases.map((item) => {
            const domain = extractDomain(item.liveUrl);
            const safeUrl = safeHref(item.liveUrl) ?? '#';
            return (
              <article
                key={item.id}
                className={`group vesper-glass vesper-glass-hover flex flex-col overflow-hidden rounded-3xl hover:-translate-y-0.5 ${
                  item.isUserProject ? '!border-white/[0.16] !bg-white/[0.045]' : ''
                }`}
              >
                {/* 16:9 Website Preview Frame */}
                <div className="relative aspect-video w-full overflow-hidden border-b border-white/[0.06] bg-[#0B0B0E]">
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
                      href={safeUrl}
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
      )}

      {/* Create Case Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-md"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Добавить кейс"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex max-h-[88vh] w-full max-w-[600px] flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0A0A0D]/95 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_32px_90px_rgba(0,0,0,0.92)] backdrop-blur-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] px-6 py-4">
                <div>
                  <h2 className="font-display text-[17px] font-semibold text-white">
                    Опубликовать кейс
                  </h2>
                  <p className="text-[12px] text-neutral-500">
                    Запись сохранится в облачной таблице кейсов с вашим профилем автора
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Закрыть окно"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-neutral-400 transition-colors hover:bg-white/[0.1] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-6 py-5">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                      Клиент / проект *
                    </label>
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Например: Клиника «НордДент»"
                      className="w-full rounded-xl border border-white/[0.08] bg-black/50 px-3.5 py-2.5 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                      Город
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Москва"
                      className="w-full rounded-xl border border-white/[0.08] bg-black/50 px-3.5 py-2.5 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                      Ниша
                    </label>
                    <input
                      type="text"
                      value={nicheLabel}
                      onChange={(e) => setNicheLabel(e.target.value)}
                      placeholder="Стоматология, автосервис..."
                      className="w-full rounded-xl border border-white/[0.08] bg-black/50 px-3.5 py-2.5 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                      Формат работы
                    </label>
                    <input
                      type="text"
                      value={format}
                      onChange={(e) => setFormat(e.target.value)}
                      placeholder="Лендинг + калькулятор заявки"
                      className="w-full rounded-xl border border-white/[0.08] bg-black/50 px-3.5 py-2.5 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                      Чек (₽)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={checkAmount}
                      onChange={(e) => setCheckAmount(e.target.value)}
                      className="w-full rounded-xl border border-white/[0.08] bg-black/50 px-3.5 py-2.5 font-mono text-[13.5px] text-white focus:border-white/25 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                      Срок запуска
                    </label>
                    <input
                      type="text"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      placeholder="14 дней"
                      className="w-full rounded-xl border border-white/[0.08] bg-black/50 px-3.5 py-2.5 text-[13.5px] text-white focus:border-white/25 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                      Ссылка на сайт *
                    </label>
                    <input
                      type="url"
                      required
                      value={liveUrl}
                      onChange={(e) => setLiveUrl(e.target.value)}
                      placeholder="https://site.ru"
                      className="w-full rounded-xl border border-white/[0.08] bg-black/50 px-3.5 py-2.5 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                    Результат / метрика
                  </label>
                  <input
                    type="text"
                    value={resultMetric}
                    onChange={(e) => setResultMetric(e.target.value)}
                    placeholder="Например: +32 заявки в первый месяц после запуска"
                    className="w-full rounded-xl border border-white/[0.08] bg-black/50 px-3.5 py-2.5 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                  />
                </div>

                {/* Optional Preview Image Upload */}
                <div>
                  <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
                    Превью сайта (скриншот 16:9, опционально)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleSelectPreview(e.target.files?.[0] ?? null);
                      e.target.value = '';
                    }}
                  />
                  {previewUrl ? (
                    <div className="relative overflow-hidden rounded-2xl border border-white/[0.1]">
                      <img
                        src={previewUrl}
                        alt="Превью кейса"
                        className="aspect-video w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (previewUrl) URL.revokeObjectURL(previewUrl);
                          setPreviewUrl(null);
                          setPreviewFile(null);
                        }}
                        className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/80 text-white hover:bg-black"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/[0.12] bg-white/[0.02] px-4 py-4 text-[13px] text-neutral-400 transition-colors hover:border-white/[0.24] hover:bg-white/[0.05] hover:text-white"
                    >
                      <ImagePlus className="h-4 w-4" />
                      <span>Загрузить скриншот сайта (до 3 МБ)</span>
                    </button>
                  )}
                </div>

                {formError && <p className="text-[12.5px] text-rose-300">{formError}</p>}

                <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.06] pt-4">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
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
                    <span>{submitting ? 'Публикуем...' : 'Опубликовать кейс'}</span>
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
