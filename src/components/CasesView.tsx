import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Globe,
  ImagePlus,
  Loader2,
  Plus,
  X,
} from 'lucide-react';
import { CaseStudy } from '../types';
import { formatRub } from '../utils/vesperHelpers';
import { safeHref } from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { getCityLabel, getNicheLabel } from '../utils/i18n';
import autoDetailingPreview from '../assets/images/case_auto_detailing_1797366164539.jpg';
import repairQuizPreview from '../assets/images/case_repair_quiz_1797366165146.jpg';
import dentalClinicPreview from '../assets/images/case_dental_clinic_1797366164963.jpg';
import cafeDeliveryPreview from '../assets/images/case_cafe_delivery_1797366165830.jpg';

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

type ShowcaseNicheFilter = 'all' | 'auto' | 'repair' | 'medical' | 'food';

interface ShowcaseCardItem extends CaseStudy {
  isStarter?: boolean;
}

const NICHE_CHIPS: {
  id: ShowcaseNicheFilter;
  label: string;
  pattern?: RegExp;
}[] = [
  { id: 'all', label: 'Все ниши' },
  {
    id: 'auto',
    label: 'Авто и детейлинг',
    pattern: /(авто|детейлинг|сто\b|шиномонтаж|мойк|оклейк|тюнинг|auto|car)/i,
  },
  {
    id: 'repair',
    label: 'Ремонт и стройка',
    pattern: /(ремонт|строй|строител|отделк|интерьер|кровл|окна|мебел|квиз|repair|build)/i,
  },
  {
    id: 'medical',
    label: 'Медицина',
    pattern: /(медицин|стоматолог|клиник|врач|медцентр|здоров|dental|clinic|med)/i,
  },
  {
    id: 'food',
    label: 'Кафе и доставка',
    pattern: /(кафе|доставк|ресторан|кофейн|меню|еда|пицц|суши|пекарн|cafe|food)/i,
  },
];

const STARTER_SHOWCASE_CASES: ShowcaseCardItem[] = [
  {
    id: 'starter-auto-detailing',
    clientName: 'Лендинг + расчёт стоимости оклейки',
    city: 'Москва',
    nicheLabel: 'Авто и детейлинг',
    format: 'Лендинг с калькулятором услуг и быстрой заявкой в Telegram/WhatsApp',
    duration: '5 дней',
    checkAmount: 45000,
    resultMetric: '28 заявок на расчёт оклейки за первые 2 недели',
    liveUrl: 'https://vesperx.ru/examples/auto-detailing',
    previewImage: autoDetailingPreview,
    authorUsername: 'ralph',
    authorName: 'VesperX',
    isStarter: true,
  },
  {
    id: 'starter-repair-quiz',
    clientName: 'Квиз-сайт с калькулятором ремонта',
    city: 'Санкт-Петербург',
    nicheLabel: 'Ремонт и стройка',
    format: 'Пошаговый расчёт сметы ремонта квартиры с передачей лида в мессенджер',
    duration: '7 дней',
    checkAmount: 60000,
    resultMetric: 'Конверсия в заявку 9,4% с горячего поиска',
    liveUrl: 'https://vesperx.ru/examples/repair-quiz',
    previewImage: repairQuizPreview,
    authorUsername: 'ralph',
    authorName: 'VesperX',
    isStarter: true,
  },
  {
    id: 'starter-dental-clinic',
    clientName: 'Сайт клиники с онлайн-записью',
    city: 'Казань',
    nicheLabel: 'Медицина и стоматология',
    format: 'Структура услуг, карточки врачей и запись на приём в два клика',
    duration: '10 дней',
    checkAmount: 75000,
    resultMetric: '+34% первичных записей на консультацию за первый месяц',
    liveUrl: 'https://vesperx.ru/examples/dental-clinic',
    previewImage: dentalClinicPreview,
    authorUsername: 'ralph',
    authorName: 'VesperX',
    isStarter: true,
  },
  {
    id: 'starter-cafe-delivery',
    clientName: 'Витрина меню с заказом в WhatsApp/Telegram',
    city: 'Екатеринбург',
    nicheLabel: 'Кафе и доставка',
    format: 'Мобильная витрина меню и быстрый заказ без комиссий агрегаторов',
    duration: '4 дня',
    checkAmount: 35000,
    resultMetric: 'Прямые заказы в мессенджер без комиссии с первого дня',
    liveUrl: 'https://vesperx.ru/examples/cafe-delivery',
    previewImage: cafeDeliveryPreview,
    authorUsername: 'ralph',
    authorName: 'VesperX',
    isStarter: true,
  },
];

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url.replace(/^https?:\/\//, '');
  }
}

function matchesShowcaseNiche(
  item: ShowcaseCardItem,
  filter: ShowcaseNicheFilter
): boolean {
  if (filter === 'all') return true;
  const chip = NICHE_CHIPS.find((c) => c.id === filter);
  if (!chip?.pattern) return true;
  const haystack = `${item.nicheLabel} ${item.clientName} ${item.format}`;
  return chip.pattern.test(haystack);
}

export const CasesView: React.FC<CasesViewProps> = ({
  cases,
  defaultCity,
  onPublishCase,
  onOpenUserProfile,
  onNotify,
}) => {
  const { language } = useLanguage();
  const [nicheFilter, setNicheFilter] = useState<ShowcaseNicheFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Add project modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [clientName, setClientName] = useState('');
  const [city, setCity] = useState(defaultCity || '');
  const [nicheLabel, setNicheLabel] = useState('');
  const [format, setFormat] = useState('');
  const [duration, setDuration] = useState('7 дней');
  const [checkAmount, setCheckAmount] = useState('50000');
  const [resultMetric, setResultMetric] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const sourceItems: ShowcaseCardItem[] = useMemo(() => {
    if (cases.length > 0) return cases;
    return STARTER_SHOWCASE_CASES;
  }, [cases]);

  const filteredItems = useMemo(
    () => sourceItems.filter((item) => matchesShowcaseNiche(item, nicheFilter)),
    [sourceItems, nicheFilter]
  );

  const resetForm = () => {
    setClientName('');
    setCity(defaultCity || '');
    setNicheLabel('');
    setFormat('');
    setDuration('7 дней');
    setCheckAmount('50000');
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
      setFormError('Выберите изображение в формате PNG, JPG или WebP.');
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

  const handleCopyForClient = async (item: ShowcaseCardItem) => {
    const text = `Вот пример того, как мы упаковываем сайт под вашу нишу с фокусом на заявки: ${item.liveUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(item.id);
      onNotify('Сообщение с примером скопировано для отправки клиенту');
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('Не удалось скопировать ссылку');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clientName.trim().length < 2) {
      setFormError('Укажите название проекта.');
      return;
    }
    if (!safeHref(liveUrl)) {
      setFormError('Укажите корректную ссылку на сайт (например, https://example.ru).');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    const res = await onPublishCase({
      clientName: clientName.trim(),
      city: city.trim() || defaultCity || 'Россия',
      nicheLabel: nicheLabel.trim() || 'Авто и детейлинг',
      format: format.trim() || 'Разработка сайта под заявки',
      duration: duration.trim() || '7 дней',
      checkAmount: Math.max(0, Number(checkAmount) || 0),
      resultMetric: resultMetric.trim() || 'Сайт запущен и принимает заявки',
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
    onNotify('Проект добавлен в витрину примеров');
  };

  return (
    <div className="min-h-[calc(100vh-106px)] pb-20 md:pb-12">
      <div className="mx-auto max-w-[1220px] px-4 pt-6 sm:px-6 lg:px-8">
        {/* Header + Niche Filter Chips + Add CTA */}
        <header className="border-b border-[#27272a] pb-4">
          <div className="flex flex-col justify-between gap-3.5 sm:flex-row sm:items-end">
            <div>
              <h1 className="font-display text-[22px] font-bold tracking-[-0.02em] text-white sm:text-[26px]">
                {language === 'en' ? 'Website Examples by Niche' : 'Примеры сайтов по нишам'}
              </h1>
              <p className="mt-1 text-[13.5px] text-neutral-400">
                {language === 'en'
                  ? 'Ready concepts and community projects you can share with clients as visual references'
                  : 'Готовые концепты и работы участников, которые можно отправлять клиентам в переписке как референс'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex h-9.5 shrink-0 items-center justify-center gap-1.5 self-start rounded-lg bg-white px-4 text-[13px] font-semibold text-black whitespace-nowrap transition-colors hover:bg-neutral-200 active:scale-[0.98] sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              <span>{language === 'en' ? 'Add project' : 'Добавить проект'}</span>
            </button>
          </div>

          {/* Horizontal Niche Filter Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label={language === 'en' ? 'Filter by niche' : 'Фильтр по нишам'}
              className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto py-0.5"
            >
              {NICHE_CHIPS.map((chip) => {
                const isActive = nicheFilter === chip.id;
                const chipLabel =
                  chip.id === 'all' || chip.id === 'auto' || chip.id === 'repair' || chip.id === 'medical' || chip.id === 'food'
                    ? getNicheLabel(chip.id, language)
                    : chip.label;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setNicheFilter(chip.id)}
                    className={`h-8 shrink-0 rounded-md border px-3 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? 'border-neutral-500 bg-[#222226] text-white'
                        : 'border-[#27272a] bg-[#121212] text-neutral-400 hover:border-[#3a3a3f] hover:text-neutral-200'
                    }`}
                  >
                    {chipLabel}
                  </button>
                );
              })}
            </div>

            <span className="hidden font-mono text-[12px] tabular-nums text-neutral-500 sm:inline">
              {filteredItems.length}{' '}
              {language === 'en'
                ? filteredItems.length === 1
                  ? 'project'
                  : 'projects'
                : filteredItems.length === 1
                  ? 'проект'
                  : filteredItems.length >= 2 && filteredItems.length <= 4
                    ? 'проекта'
                    : 'проектов'}
            </span>
          </div>
        </header>

        {/* Portfolio Grid */}
        {filteredItems.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-[#27272a] bg-[#121212] px-6 py-14 text-center">
            <p className="font-display text-[17px] font-semibold text-white">
              {language === 'en' ? 'No examples in this niche yet' : 'В этой нише пока нет примеров'}
            </p>
            <p className="mt-1.5 max-w-md text-[13px] text-neutral-400">
              {language === 'en'
                ? 'Switch the filter to "All niches" or add your own project to showcase it to clients.'
                : 'Переключите фильтр на «Все ниши» или добавьте свой проект, чтобы показывать его клиентам.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setNicheFilter('all')}
                className="inline-flex h-9 items-center rounded-lg border border-[#27272a] bg-[#09090b] px-4 text-[13px] font-medium text-neutral-200 transition-colors hover:border-neutral-500 hover:text-white"
              >
                {getNicheLabel('all', language)}
              </button>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200"
              >
                <Plus className="h-4 w-4" />
                <span>{language === 'en' ? 'Add project' : 'Добавить проект'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredItems.map((item) => {
              const safeUrl = safeHref(item.liveUrl) ?? '#';
              const domain = extractDomain(item.liveUrl);
              const isCopied = copiedId === item.id;
              const showImage = Boolean(item.previewImage) && !failedImages[item.id];

              return (
                <article
                  key={item.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-[#27272a] bg-[#121212] transition-colors hover:border-[#3f3f46]"
                >
                  {/* 16:9 Website Preview or Stylish Dark Niche Fallback */}
                  <div className="relative aspect-video w-full overflow-hidden border-b border-[#27272a] bg-[#0c0c0f]">
                    {showImage ? (
                      <>
                        <img
                          src={item.previewImage}
                          alt={`Превью проекта ${item.clientName}`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#121212]/70 via-transparent to-black/15"
                        />
                      </>
                    ) : (
                      <div className="flex h-full w-full flex-col justify-between bg-[#0d0d10] p-5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-neutral-500">
                            {domain}
                          </span>
                          <Globe className="h-4 w-4 text-neutral-600" />
                        </div>
                        <div>
                          <p className="text-[12px] font-medium text-neutral-400">
                            {item.nicheLabel}
                          </p>
                          <p className="mt-1 font-display text-[18px] font-bold leading-snug text-white">
                            {item.clientName}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Content */}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      {/* Niche · City · Author (clean unboxed metadata) */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-neutral-400">
                        <span>
                          {item.nicheLabel} · {getCityLabel(item.city, language)}
                        </span>
                        {item.isStarter ? (
                          <span className="text-neutral-500">
                            {language === 'en' ? 'VesperX Reference' : 'Референс VesperX'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenUserProfile(item.authorUsername)}
                            className="font-mono text-neutral-400 transition-colors hover:text-white hover:underline"
                          >
                            @{item.authorUsername}
                          </button>
                        )}
                      </div>

                      <h2 className="mt-2 font-display text-[17.5px] font-semibold leading-snug text-white">
                        {item.clientName}
                      </h2>

                      {item.format && (
                        <p className="mt-1.5 text-[13px] leading-[1.6] text-neutral-400">
                          {item.format}
                        </p>
                      )}

                      {item.resultMetric && (
                        <p className="mt-3 text-[13px] font-medium text-neutral-200">
                          {language === 'en' ? 'Result:' : 'Результат:'}{' '}
                          <span className="font-normal text-neutral-300">{item.resultMetric}</span>
                        </p>
                      )}

                      {/* Key Metrics Row: Launch Time & Average Check */}
                      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#27272a] pt-3.5 text-[12.5px]">
                        <div>
                          <span className="text-neutral-500">
                            {language === 'en' ? 'Timeline: ' : 'Срок: '}
                          </span>
                          <span className="font-mono tabular-nums text-neutral-200">
                            {item.duration}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-500">
                            {language === 'en' ? 'Price: ' : 'Чек: '}
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-white">
                            {formatRub(item.checkAmount)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Footer Action Buttons: Open Site + Copy for Client */}
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#27272a] pt-4">
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9.5 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#27272a] bg-[#09090b] px-3.5 text-[13px] font-medium text-neutral-200 whitespace-nowrap transition-colors hover:border-neutral-500 hover:text-white"
                      >
                        <span>{language === 'en' ? 'Open website' : 'Открыть сайт'}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>

                      <button
                        type="button"
                        onClick={() => handleCopyForClient(item)}
                        className="inline-flex h-9.5 flex-1 items-center justify-center gap-1.5 rounded-lg bg-white px-3.5 text-[13px] font-semibold text-black whitespace-nowrap transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-700" />
                            <span>{language === 'en' ? 'Copied' : 'Скопировано'}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>{language === 'en' ? 'Copy for client' : 'Скопировать для клиента'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: Add Project to Showcase (no technical jargon) */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Добавить проект"
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex max-h-[88vh] w-full max-w-[580px] flex-col overflow-hidden rounded-xl border border-[#27272a] bg-[#121212]"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#27272a] px-6 py-4">
                <div>
                  <h2 className="font-display text-[17px] font-semibold text-white">
                    Добавить проект в витрину
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-neutral-400">
                    Проект появится в общем каталоге примеров и в вашем портфолио
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Закрыть окно"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272a] bg-[#09090b] text-neutral-400 transition-colors hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-6 py-5">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-neutral-300">
                      Название проекта *
                    </label>
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Например: Сайт автосервиса с калькулятором"
                      className="h-10 w-full rounded-lg border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-neutral-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-neutral-300">
                      Город
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Москва"
                      className="h-10 w-full rounded-lg border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-neutral-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-neutral-300">
                      Ниша
                    </label>
                    <input
                      type="text"
                      value={nicheLabel}
                      onChange={(e) => setNicheLabel(e.target.value)}
                      placeholder="Авто и детейлинг, Медицина..."
                      className="h-10 w-full rounded-lg border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-neutral-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-neutral-300">
                      Что сделано
                    </label>
                    <input
                      type="text"
                      value={format}
                      onChange={(e) => setFormat(e.target.value)}
                      placeholder="Лендинг + онлайн-запись в Telegram"
                      className="h-10 w-full rounded-lg border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-neutral-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-neutral-300">
                      Средний чек (₽)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={checkAmount}
                      onChange={(e) => setCheckAmount(e.target.value)}
                      className="h-10 w-full rounded-lg border border-[#27272a] bg-[#09090b] px-3 font-mono text-[13.5px] text-white focus:border-neutral-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-neutral-300">
                      Срок запуска
                    </label>
                    <input
                      type="text"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      placeholder="7 дней"
                      className="h-10 w-full rounded-lg border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white focus:border-neutral-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-neutral-300">
                      Ссылка на сайт *
                    </label>
                    <input
                      type="url"
                      required
                      value={liveUrl}
                      onChange={(e) => setLiveUrl(e.target.value)}
                      placeholder="https://site.ru"
                      className="h-10 w-full rounded-lg border border-[#27272a] bg-[#09090b] px-3 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-neutral-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-neutral-300">
                    Результат проекта
                  </label>
                  <input
                    type="text"
                    value={resultMetric}
                    onChange={(e) => setResultMetric(e.target.value)}
                    placeholder="Например: +32 заявки в первый месяц после запуска"
                    className="h-10 w-full rounded-lg border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-neutral-500 focus:outline-none"
                  />
                </div>

                {/* Optional 16:9 Preview Upload */}
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-neutral-300">
                    Скриншот сайта 16:9 (необязательно)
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
                    <div className="relative overflow-hidden rounded-lg border border-[#27272a]">
                      <img
                        src={previewUrl}
                        alt="Предпросмотр проекта"
                        className="aspect-video w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (previewUrl) URL.revokeObjectURL(previewUrl);
                          setPreviewUrl(null);
                          setPreviewFile(null);
                        }}
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-md bg-black/80 text-white hover:bg-black"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#27272a] bg-[#09090b] px-4 py-3.5 text-[13px] text-neutral-400 transition-colors hover:border-neutral-500 hover:text-white"
                    >
                      <ImagePlus className="h-4 w-4" />
                      <span>Загрузить скриншот сайта (до 3 МБ)</span>
                    </button>
                  )}
                </div>

                {formError && <p className="text-[12.5px] text-rose-400">{formError}</p>}

                <div className="flex items-center justify-end gap-2 border-t border-[#27272a] pt-4">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="h-9.5 rounded-lg border border-[#27272a] bg-[#09090b] px-4 text-[13px] font-medium text-neutral-300 transition-colors hover:border-neutral-500 hover:text-white"
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50"
                  >
                    {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>{submitting ? 'Сохраняем...' : 'Опубликовать проект'}</span>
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
