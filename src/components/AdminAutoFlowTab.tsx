import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Globe,
  Loader2,
  Play,
  Radio,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AutoFlowLeadInput, AutoFlowRunLog, Business } from '../types';
import { CATALOG_NICHES, NicheFilterId } from '../data/offerGenerator';
import { useLanguage } from '../contexts/LanguageContext';
import { getCityLabel, getNicheLabel } from '../utils/i18n';

interface AdminAutoFlowTabProps {
  businesses: Business[];
  onBulkInsertCompanies: (
    items: AutoFlowLeadInput[]
  ) => Promise<{ insertedCount: number; duplicateCount: number; error?: string }>;
  onNotify: (message: string) => void;
}

interface CsvImportReport {
  fileName: string;
  added: number;
  duplicates: number;
  filteredWithSite: number;
  errors: number;
}

interface CsvPreviewState {
  fileName: string;
  totalRows: number;
  cleanLeads: AutoFlowLeadInput[];
  filteredWithSite: number;
  duplicatesCount: number;
}

const AUTOFLOW_CITY_OPTIONS = [
  'Все 8 городов',
  'Москва',
  'Санкт-Петербург',
  'Екатеринбург',
  'Казань',
  'Новосибирск',
  'Краснодар',
  'Нижний Новгород',
  'Самара',
] as const;

const AUTOFLOW_NICHE_OPTIONS = [
  { id: 'all' as NicheFilterId, label: 'Все 6 ниш' },
  ...CATALOG_NICHES.filter((n) => n.id !== 'all').map((n) => ({
    id: n.id,
    label: n.label,
  })),
];

const RUN_LOGS_STORAGE_KEY = 'vesperx_autoflow_logs_v1';

function loadRunLogs(): AutoFlowRunLog[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RUN_LOGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AutoFlowRunLog[]) : [];
  } catch {
    return [];
  }
}

function saveRunLogs(logs: AutoFlowRunLog[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RUN_LOGS_STORAGE_KEY, JSON.stringify(logs.slice(0, 50)));
  } catch {
    // ignore storage quota errors
  }
}

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '').trim();
}

function normalizePhone10(value: string): string {
  const d = value.replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : '';
}

function hasStandaloneWebsite(rawWebsite?: string, rawHasWebsite?: string): boolean {
  if (rawHasWebsite) {
    const flag = rawHasWebsite.trim().toLowerCase();
    if (flag === 'true' || flag === '1' || flag === 'да' || flag === 'yes') {
      return true;
    }
  }
  if (!rawWebsite) return false;
  const trimmed = rawWebsite.trim().toLowerCase();
  if (
    !trimmed ||
    trimmed === '-' ||
    trimmed === '—' ||
    trimmed === 'нет' ||
    trimmed === 'none' ||
    trimmed === 'null' ||
    trimmed === 'false'
  ) {
    return false;
  }
  // Social profiles are not standalone websites
  if (
    /(^https?:\/\/)?(www\.)?(vk\.com|t\.me|telegram\.me|wa\.me|instagram\.com|ok\.ru)/i.test(
      trimmed
    )
  ) {
    return false;
  }
  return trimmed.includes('.');
}

function detectDelimiter(headerLine: string): string {
  const semi = (headerLine.match(/;/g) || []).length;
  const comma = (headerLine.match(/,/g) || []).length;
  const tab = (headerLine.match(/\t/g) || []).length;
  if (tab >= semi && tab >= comma && tab > 0) return '\t';
  if (semi >= comma && semi > 0) return ';';
  return ',';
}

function parseCsvLines(text: string): string[][] {
  const cleanText = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const firstNewline = cleanText.indexOf('\n');
  const headerSample = firstNewline >= 0 ? cleanText.slice(0, firstNewline) : cleanText;
  const delimiter = detectDelimiter(headerSample);

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleanText[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }

  return rows;
}

function findColumnIndex(headers: string[], aliases: string[]): number {
  const normHeaders = headers.map((h) => h.toLowerCase().trim());
  for (const alias of aliases) {
    const exact = normHeaders.findIndex((h) => h === alias);
    if (exact >= 0) return exact;
  }
  for (const alias of aliases) {
    const partial = normHeaders.findIndex((h) => h.includes(alias));
    if (partial >= 0) return partial;
  }
  return -1;
}

function formatRunTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const AdminAutoFlowTab: React.FC<AdminAutoFlowTabProps> = ({
  businesses,
  onBulkInsertCompanies,
  onNotify,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const [selectedCity, setSelectedCity] = useState<string>('Москва');
  const [selectedNiche, setSelectedNiche] = useState<NicheFilterId>('auto');
  const [collecting, setCollecting] = useState(false);
  const [collectResult, setCollectResult] = useState<{
    added: number;
    duplicates: number;
    filteredWithSite: number;
    sources: string[];
    warning?: string;
  } | null>(null);
  const [collectError, setCollectError] = useState<string | null>(null);

  const [runLogs, setRunLogs] = useState<AutoFlowRunLog[]>(() => loadRunLogs());

  // CSV Drag & Drop state
  const [isDragging, setIsDragging] = useState(false);
  const [csvPreview, setCsvPreview] = useState<CsvPreviewState | null>(null);
  const [csvImportReport, setCsvImportReport] = useState<CsvImportReport | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDownloadSampleCsv = () => {
    const header = 'Название;Город;Категория;Телефон;Telegram;WhatsApp;Сайт;Рейтинг;Отзывы';
    const sampleRows = [
      'ДентаЛюкс;Москва;Стоматология;+7 999 123-45-67;@dentalux_msk;+7 999 123-45-67;;4.9;84',
      'АвтоБлеск;Санкт-Петербург;Авто и детейлинг;+7 921 555-00-11;;+7 921 555-00-11;;4.8;52',
    ];
    const csvContent = `\uFEFF${header}\n${sampleRows.join('\n')}\n`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'vesperx_companies_sample.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify(isEn ? 'Sample CSV downloaded' : 'Пример CSV скачан');
  };

  const existingIndex = useMemo(() => {
    const nameCity = new Set<string>();
    const phones = new Set<string>();
    for (const b of businesses) {
      const nc = `${normalizeKey(b.name)}::${normalizeKey(b.city)}`;
      if (nc !== '::') nameCity.add(nc);
      const p = normalizePhone10(b.phone);
      if (p) phones.add(p);
    }
    return { nameCity, phones };
  }, [businesses]);

  const appendRunLog = (entry: Omit<AutoFlowRunLog, 'id' | 'createdAt'>) => {
    const next: AutoFlowRunLog = {
      id: `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      ...entry,
    };
    setRunLogs((prev) => {
      const updated = [next, ...prev].slice(0, 50);
      saveRunLogs(updated);
      return updated;
    });
  };

  const handleManualCollect = async () => {
    setCollecting(true);
    setCollectError(null);
    setCollectResult(null);

    try {
      const res = await fetch('/api/autoflow/collect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city: selectedCity === 'Все 8 городов' ? 'all' : selectedCity,
          niche: selectedNiche,
        }),
      });

      const payload = (await res.json()) as {
        items?: AutoFlowLeadInput[];
        sourcesUsed?: string[];
        filteredWithWebsite?: number;
        batchDuplicates?: number;
        warnings?: string[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(payload.error || `Ошибка сервера (${res.status})`);
      }

      const items = Array.isArray(payload.items) ? payload.items : [];
      const sourcesUsed =
        Array.isArray(payload.sourcesUsed) && payload.sourcesUsed.length > 0
          ? payload.sourcesUsed
          : ['OpenStreetMap'];
      const filteredWithSite = Number(payload.filteredWithWebsite ?? 0);
      const batchDups = Number(payload.batchDuplicates ?? 0);

      const insertRes = await onBulkInsertCompanies(items);
      if (insertRes.error) {
        setCollectError(insertRes.error);
        onNotify(insertRes.error);
        return;
      }

      const totalDuplicates = batchDups + insertRes.duplicateCount;
      const nicheLabel =
        AUTOFLOW_NICHE_OPTIONS.find((n) => n.id === selectedNiche)?.label ?? 'Все 6 ниш';

      appendRunLog({
        source: sourcesUsed.join(', '),
        scope: `${selectedCity} · ${nicheLabel}`,
        addedCount: insertRes.insertedCount,
        duplicatesCount: totalDuplicates,
        filteredWithSiteCount: filteredWithSite,
      });

      setCollectResult({
        added: insertRes.insertedCount,
        duplicates: totalDuplicates,
        filteredWithSite,
        sources: sourcesUsed,
        warning: payload.warnings?.[0],
      });

      onNotify(
        insertRes.insertedCount > 0
          ? `Автопоток добавил +${insertRes.insertedCount} чистых лидов в базу платформы`
          : 'Новых уникальных лидов без сайта не найдено (дубли отсеяны)'
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Не удалось выполнить цикл автосбора.';
      setCollectError(msg);
      onNotify(msg);
    } finally {
      setCollecting(false);
    }
  };

  const processCsvFile = async (file: File) => {
    setCsvError(null);
    setCsvPreview(null);

    if (!file.name.toLowerCase().endsWith('.csv') && !file.name.toLowerCase().endsWith('.txt')) {
      setCsvError('Загрузите файл в формате .csv (разделители «;», «,» или табуляция).');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      let text = new TextDecoder('utf-8').decode(buffer);
      // Fallback to Windows-1251 if UTF-8 produced replacement characters (common in Russian Excel/2GIS exports)
      if (text.includes('\uFFFD')) {
        try {
          text = new TextDecoder('windows-1251').decode(buffer);
        } catch {
          // keep utf-8 text
        }
      }

      const matrix = parseCsvLines(text);
      if (matrix.length < 2) {
        setCsvError('В файле должна быть строка заголовков и хотя бы одна строка с компанией.');
        return;
      }

      const headers = matrix[0];
      const nameIdx = findColumnIndex(headers, [
        'name',
        'название',
        'компания',
        'организация',
        'title',
        'фирма',
      ]);
      if (nameIdx < 0) {
        setCsvError(
          'Не найдена колонка названия компании (ожидается «Название», «Компания» или «name»).'
        );
        return;
      }

      const cityIdx = findColumnIndex(headers, ['city', 'город', 'регион', 'населённый пункт']);
      const categoryIdx = findColumnIndex(headers, [
        'category',
        'ниша',
        'сфера',
        'рубрика',
        'категория',
        'niche_label',
        'niche',
      ]);
      const phoneIdx = findColumnIndex(headers, ['phone', 'телефон', 'тел', 'номер']);
      const telegramIdx = findColumnIndex(headers, ['telegram', 'телеграм', 'тг', 'tg']);
      const whatsappIdx = findColumnIndex(headers, ['whatsapp', 'ватсап', 'вотсап', 'wa']);
      const websiteIdx = findColumnIndex(headers, [
        'website',
        'website_url',
        'сайт',
        'веб-сайт',
        'url',
        'домен',
      ]);
      const hasWebsiteIdx = findColumnIndex(headers, ['has_website', 'есть сайт']);
      const ratingIdx = findColumnIndex(headers, ['rating', 'рейтинг', 'оценка']);
      const reviewsIdx = findColumnIndex(headers, [
        'reviews_count',
        'review_count',
        'отзывы',
        'количество отзывов',
      ]);
      const addressIdx = findColumnIndex(headers, ['address', 'адрес']);
      const mapUrlIdx = findColumnIndex(headers, [
        'map_url',
        'yandex_maps_url',
        'карта',
        'яндекс карты',
        'ссылка на карту',
      ]);

      const seenNameCity = new Set(existingIndex.nameCity);
      const seenPhones = new Set(existingIndex.phones);

      const cleanLeads: AutoFlowLeadInput[] = [];
      let filteredWithSite = 0;
      let duplicatesCount = 0;
      let totalRows = 0;

      for (let i = 1; i < matrix.length; i++) {
        const cols = matrix[i];
        const name = (cols[nameIdx] ?? '').trim();
        if (name.length < 2) continue;
        totalRows += 1;

        const rawSite = websiteIdx >= 0 ? cols[websiteIdx] : '';
        const rawHasSite = hasWebsiteIdx >= 0 ? cols[hasWebsiteIdx] : '';
        if (hasStandaloneWebsite(rawSite, rawHasSite)) {
          filteredWithSite += 1;
          continue;
        }

        const city =
          (cityIdx >= 0 ? cols[cityIdx] : '').trim() ||
          (selectedCity !== 'Все 8 городов' ? selectedCity : 'Москва');
        const category = (categoryIdx >= 0 ? cols[categoryIdx] : '').trim() || 'Локальный бизнес';
        const phone = (phoneIdx >= 0 ? cols[phoneIdx] : '').trim();
        const telegram = (telegramIdx >= 0 ? cols[telegramIdx] : '').trim();
        const whatsapp = (whatsappIdx >= 0 ? cols[whatsappIdx] : '').trim();
        const address = (addressIdx >= 0 ? cols[addressIdx] : '').trim();
        const mapUrl = (mapUrlIdx >= 0 ? cols[mapUrlIdx] : '').trim();

        const rawRating = ratingIdx >= 0 ? (cols[ratingIdx] ?? '').replace(',', '.') : '';
        const parsedRating = Number(rawRating);
        const rating =
          Number.isFinite(parsedRating) && parsedRating > 0 && parsedRating <= 5
            ? parsedRating
            : 0;

        const rawReviews =
          reviewsIdx >= 0 ? (cols[reviewsIdx] ?? '').replace(/[^\d]/g, '') : '';
        const reviewsCount = rawReviews ? Number(rawReviews) : 0;

        const ncKey = `${normalizeKey(name)}::${normalizeKey(city)}`;
        const pKey = normalizePhone10(phone);

        if (seenNameCity.has(ncKey) || (pKey && seenPhones.has(pKey))) {
          duplicatesCount += 1;
          continue;
        }

        seenNameCity.add(ncKey);
        if (pKey) seenPhones.add(pKey);

        cleanLeads.push({
          name,
          city,
          category,
          niche: category.toLowerCase(),
          phone,
          telegram,
          whatsapp: whatsapp || phone,
          address,
          mapUrl,
          rating,
          reviewsCount,
          source: 'csv',
        });
      }

      if (totalRows === 0) {
        setCsvError('Не удалось распознать строки компаний в этом файле.');
        return;
      }

      setCsvPreview({
        fileName: file.name,
        totalRows,
        cleanLeads,
        filteredWithSite,
        duplicatesCount,
      });
    } catch {
      setCsvError('Не удалось прочитать CSV-файл. Проверьте кодировку (UTF-8 или Windows-1251).');
    }
  };

  const handleConfirmCsvImport = async () => {
    if (!csvPreview || csvPreview.cleanLeads.length === 0) return;
    setImportingCsv(true);
    setCsvError(null);
    setCsvImportReport(null);

    const res = await onBulkInsertCompanies(csvPreview.cleanLeads);
    setImportingCsv(false);

    if (res.error) {
      setCsvError(res.error);
      setCsvImportReport({
        fileName: csvPreview.fileName,
        added: 0,
        duplicates: csvPreview.duplicatesCount,
        filteredWithSite: csvPreview.filteredWithSite,
        errors: 1,
      });
      onNotify(res.error);
      return;
    }

    const totalDups = csvPreview.duplicatesCount + res.duplicateCount;
    appendRunLog({
      source: isEn ? 'CSV Import' : 'CSV-импорт',
      scope: `${csvPreview.fileName} (${csvPreview.totalRows})`,
      addedCount: res.insertedCount,
      duplicatesCount: totalDups,
      filteredWithSiteCount: csvPreview.filteredWithSite,
    });

    setCsvImportReport({
      fileName: csvPreview.fileName,
      added: res.insertedCount,
      duplicates: totalDups,
      filteredWithSite: csvPreview.filteredWithSite,
      errors: 0,
    });

    onNotify(
      isEn
        ? `Imported +${res.insertedCount} clean leads without websites`
        : `Импортировано +${res.insertedCount} чистых лидов без сайта в базу платформы`
    );
    setCsvPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processCsvFile(file);
    }
  };

  const handleClearLogs = () => {
    setRunLogs([]);
    saveRunLogs([]);
  };

  return (
    <div className="space-y-5">
      {/* 1. AUTO-COLLECTION CONTROL PANEL */}
      <div className="rounded-2xl border border-[#27272a] bg-[#121212]/90 p-5 backdrop-blur-md">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2">
              <Radio className="h-4 w-4 text-emerald-400" />
              <h3 className="font-display text-[16px] font-semibold text-white">
                {isEn
                  ? 'AutoFlow 24/7 — collect companies without a website'
                  : 'Автопоток 24/7 — сбор компаний без сайта'}
              </h3>
            </div>
            <p className="mt-1 text-[12.5px] text-neutral-400">
              {isEn
                ? 'Live collection from open OpenStreetMap geo-data with automatic website & duplicate filtering.'
                : 'Живой сбор организаций напрямую из открытых данных OpenStreetMap с автоотсевом компаний с сайтами и дублей.'}
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-neutral-200">OpenStreetMap</p>
              <p className="truncate font-mono text-[10.5px] text-neutral-500">
                {isEn ? 'Overpass Geo API · no key required' : 'Overpass Geo API · без ключа'}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {isEn ? 'Active' : 'Активен'}
            </span>
          </div>
        </div>

        {/* Selectors + Manual Run Button */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label className="text-[11.5px] text-neutral-400">
              {isEn ? 'Target city' : 'Город сбора'}
            </label>
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              disabled={collecting}
              className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white focus:border-white/30 focus:outline-none disabled:opacity-60"
            >
              {AUTOFLOW_CITY_OPTIONS.map((city) => (
                <option key={city} value={city} className="bg-[#09090b]">
                  {city === 'Все 8 городов'
                    ? isEn ? 'All 8 cities' : 'Все 8 городов'
                    : getCityLabel(city, language)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11.5px] text-neutral-400">
              {isEn ? 'Niche' : 'Ниша VesperX'}
            </label>
            <select
              value={selectedNiche}
              onChange={(e) => setSelectedNiche(e.target.value as NicheFilterId)}
              disabled={collecting}
              className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white focus:border-white/30 focus:outline-none disabled:opacity-60"
            >
              {AUTOFLOW_NICHE_OPTIONS.map((niche) => (
                <option key={niche.id} value={niche.id} className="bg-[#09090b]">
                  {niche.id === 'all'
                    ? isEn ? 'All 6 niches' : 'Все 6 ниш'
                    : getNicheLabel(niche.id, language)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={collecting}
            onClick={() => void handleManualCollect()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black whitespace-nowrap transition-all hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-60"
          >
            {collecting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{isEn ? 'Collecting...' : 'Собираем компании...'}</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-black" />
                <span>{isEn ? 'Run collection manually' : 'Запустить цикл сбора вручную'}</span>
              </>
            )}
          </button>
        </div>

        {/* Live Collect Result / Error Feedback */}
        {collectError && (
          <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{collectError}</span>
          </div>
        )}

        {collectResult && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-[12.5px] text-emerald-100">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                {isEn
                  ? `Done (${collectResult.sources.join(', ')}): added +${collectResult.added} without website, duplicates skipped: ${collectResult.duplicates}, with website skipped: ${collectResult.filteredWithSite}.`
                  : `Цикл завершён (${collectResult.sources.join(', ')}): добавлено +${collectResult.added} без сайта, отсеяно дублей: ${collectResult.duplicates}, с сайтом пропущено: ${collectResult.filteredWithSite}.`}
              </span>
            </div>
            {collectResult.warning && (
              <span className="text-[11.5px] text-amber-300">{collectResult.warning}</span>
            )}
          </div>
        )}
      </div>

      {/* 2. DRAG & DROP CSV IMPORT WITH SAMPLE DOWNLOAD, PREVIEW & REPORT */}
      <div className="rounded-2xl border border-[#27272a] bg-[#121212]/90 p-5 backdrop-blur-md">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-neutral-300" />
              <h3 className="font-display text-[15.5px] font-semibold text-white">
                {isEn ? 'CSV Import' : 'Импорт CSV'}
              </h3>
            </div>
            <p className="mt-1 text-[12.5px] text-neutral-400">
              {isEn
                ? 'Companies with websites and name/phone duplicates are filtered out automatically before saving.'
                : 'Компании с указанным сайтом и дубли по названию/телефону отфильтровываются автоматически до записи в базу.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadSampleCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[12.5px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isEn ? 'Download sample CSV' : 'Скачать пример CSV'}</span>
          </button>
        </div>

        {csvImportReport && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-[12.5px] text-emerald-100">
            <div className="flex flex-wrap items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                {isEn
                  ? `Import report (${csvImportReport.fileName}): added +${csvImportReport.added}, duplicates skipped: ${csvImportReport.duplicates}, with website skipped: ${csvImportReport.filteredWithSite}, errors: ${csvImportReport.errors}.`
                  : `Отчёт импорта (${csvImportReport.fileName}): добавлено +${csvImportReport.added}, пропущено дублей: ${csvImportReport.duplicates}, с сайтом отсеяно: ${csvImportReport.filteredWithSite}, ошибок: ${csvImportReport.errors}.`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCsvImportReport(null)}
              aria-label="Close"
              className="text-emerald-200 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.txt"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void processCsvFile(file);
          }}
        />

        {!csvPreview ? (
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-9 text-center transition-colors ${
              isDragging
                ? 'border-white/50 bg-white/[0.06]'
                : 'border-[#27272a] bg-[#09090b] hover:border-zinc-500 hover:bg-white/[0.02]'
            }`}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#27272a] bg-[#121212] text-neutral-200">
              <Upload className="h-5 w-5" />
            </div>
            <p className="mt-3 text-[13.5px] font-medium text-white">
              {isEn
                ? 'Drag a .csv file here or click to browse'
                : 'Перетащите .csv файл сюда или нажмите для выбора'}
            </p>
            <p className="mt-1 text-[12px] text-neutral-500">
              {isEn
                ? 'Columns: Name, City, Category, Phone, Telegram, WhatsApp, Website, Rating, Reviews'
                : 'Колонки: Название, Город, Ниша/Категория, Телефон, Telegram, WhatsApp, Сайт, Рейтинг, Отзывы'}
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#27272a] bg-[#09090b] px-4 py-3">
              <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
                <span className="font-mono font-medium text-white">{csvPreview.fileName}</span>
                <span className="text-neutral-600">·</span>
                <span className="text-neutral-400">
                  {isEn ? 'Rows:' : 'Строк:'}{' '}
                  <strong className="font-mono text-neutral-200">{csvPreview.totalRows}</strong>
                </span>
                <span className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11.5px] text-emerald-300">
                  {isEn ? 'No website:' : 'Чистых без сайта:'} {csvPreview.cleanLeads.length}
                </span>
                <span className="rounded-md border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 font-mono text-[11.5px] text-zinc-300">
                  {isEn ? 'With website:' : 'С сайтом отсеяно:'} {csvPreview.filteredWithSite}
                </span>
                <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[11.5px] text-amber-200">
                  {isEn ? 'Duplicates:' : 'Дублей:'} {csvPreview.duplicatesCount}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCsvPreview(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#27272a] text-neutral-400 hover:border-white/25 hover:text-white"
                aria-label="Сбросить файл"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {csvPreview.cleanLeads.length > 0 ? (
              <div className="max-h-64 overflow-auto rounded-xl border border-[#27272a] bg-[#09090b]">
                <table className="w-full text-left text-[12px]">
                  <thead className="sticky top-0 border-b border-[#27272a] bg-[#121212] text-[11px] text-neutral-400">
                    <tr>
                      <th className="px-3.5 py-2 font-medium">{isEn ? 'Company' : 'Компания'}</th>
                      <th className="px-3.5 py-2 font-medium">{isEn ? 'City' : 'Город'}</th>
                      <th className="px-3.5 py-2 font-medium">{isEn ? 'Niche' : 'Ниша'}</th>
                      <th className="px-3.5 py-2 font-medium">{isEn ? 'Phone' : 'Телефон'}</th>
                      <th className="px-3.5 py-2 text-right font-medium">{isEn ? 'Rating' : 'Рейтинг'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#27272a]/70 text-neutral-300">
                    {csvPreview.cleanLeads.slice(0, 50).map((lead, idx) => (
                      <tr key={`${lead.name}-${idx}`} className="hover:bg-white/[0.02]">
                        <td className="px-3.5 py-2 font-medium text-white">{lead.name}</td>
                        <td className="px-3.5 py-2">{lead.city}</td>
                        <td className="px-3.5 py-2 text-neutral-400">{lead.category}</td>
                        <td className="px-3.5 py-2 font-mono text-neutral-300">
                          {lead.phone || '—'}
                        </td>
                        <td className="px-3.5 py-2 text-right font-mono">
                          {lead.rating && lead.rating > 0 ? lead.rating.toFixed(1) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {csvPreview.cleanLeads.length > 50 && (
                  <p className="border-t border-[#27272a] px-3.5 py-2 text-[11.5px] text-neutral-500">
                    Показаны первые 50 из {csvPreview.cleanLeads.length} лидов — при импорте загрузятся все.
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-[#27272a] bg-[#09090b] p-5 text-center text-[12.5px] text-neutral-400">
                После фильтрации компаний с сайтами и дублей новых лидов для импорта не осталось.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setCsvPreview(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="h-9.5 rounded-xl border border-[#27272a] bg-[#09090b] px-4 text-[12.5px] font-medium text-neutral-300 hover:border-white/25 hover:text-white"
              >
                {isEn ? 'Cancel' : 'Отменить'}
              </button>
              <button
                type="button"
                disabled={importingCsv || csvPreview.cleanLeads.length === 0}
                onClick={() => void handleConfirmCsvImport()}
                className="inline-flex h-9.5 items-center gap-2 rounded-xl bg-white px-4 text-[12.5px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
              >
                {importingCsv ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{isEn ? 'Importing...' : 'Загружаем в базу...'}</span>
                  </>
                ) : (
                  <>
                    <Database className="h-3.5 w-3.5" />
                    <span>
                      {isEn
                        ? `Import ${csvPreview.cleanLeads.length} leads`
                        : `Импортировать ${csvPreview.cleanLeads.length} лидов в базу`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {csvError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{csvError}</span>
          </div>
        )}
      </div>

      {/* 3. RUNS LOG TABLE */}
      <div className="rounded-2xl border border-[#27272a] bg-[#121212]/90 p-5 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-[15.5px] font-semibold text-white">
              {isEn ? 'Recent AutoFlow runs' : 'Лог последних запусков автопотока'}
            </h3>
            <p className="mt-0.5 text-[12px] text-neutral-400">
              {isEn
                ? 'History of manual runs and CSV imports.'
                : 'История ручных циклов сбора и CSV-импортов.'}
            </p>
          </div>
          {runLogs.length > 0 && (
            <button
              type="button"
              onClick={handleClearLogs}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#27272a] bg-[#09090b] px-2.5 text-[12px] text-neutral-400 transition-colors hover:border-white/25 hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{isEn ? 'Clear log' : 'Очистить лог'}</span>
            </button>
          )}
        </div>

        {runLogs.length === 0 ? (
          <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-[#27272a] bg-[#09090b] px-5 py-8 text-center">
            <Globe className="h-5 w-5 text-neutral-500" />
            <p className="mt-2.5 text-[13px] font-medium text-neutral-300">
              {isEn ? 'No runs yet' : 'Запусков пока не было'}
            </p>
            <p className="mt-1 text-[12px] text-neutral-500">
              {isEn
                ? 'Run a collection cycle manually or import a .csv file above.'
                : 'Нажмите «Запустить цикл сбора вручную» или загрузите .csv файл выше — статистика каждого прогона появится здесь.'}
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-[#27272a] bg-[#09090b]">
            <table className="w-full min-w-[600px] text-left text-[12.5px]">
              <thead className="border-b border-[#27272a] bg-[#121212] text-[11px] text-neutral-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">{isEn ? 'Date' : 'Дата'}</th>
                  <th className="px-4 py-2.5 font-medium">{isEn ? 'Source' : 'Источник'}</th>
                  <th className="px-4 py-2.5 font-medium">{isEn ? 'City / Niche' : 'Город / Ниша'}</th>
                  <th className="px-4 py-2.5 text-right font-medium">{isEn ? 'Added (no site)' : 'Добавлено без сайта'}</th>
                  <th className="px-4 py-2.5 text-right font-medium">{isEn ? 'Duplicates skipped' : 'Отсеяно дублей'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272a]/70 text-neutral-300">
                {runLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5 font-mono text-[12px] text-neutral-400 whitespace-nowrap">
                      {formatRunTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-white">{log.source}</td>
                    <td className="px-4 py-2.5 text-neutral-300">{log.scope}</td>
                    <td className="px-4 py-2.5 text-right font-mono">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-[11.5px] font-semibold ${
                          log.addedCount > 0
                            ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                            : 'border-zinc-700 bg-zinc-800/70 text-zinc-400'
                        }`}
                      >
                        +{log.addedCount}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-neutral-400">
                      {log.duplicatesCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
