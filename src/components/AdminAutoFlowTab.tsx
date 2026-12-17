import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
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

interface AdminAutoFlowTabProps {
  businesses: Business[];
  onBulkInsertCompanies: (
    items: AutoFlowLeadInput[]
  ) => Promise<{ insertedCount: number; duplicateCount: number; error?: string }>;
  onNotify: (message: string) => void;
}

interface ProviderStatusState {
  twogis: { connected: boolean; envVar: string | null };
  yandex: { connected: boolean; envVar: string | null };
  osm: { connected: boolean; envVar: string | null };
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
  const [selectedCity, setSelectedCity] = useState<string>('Москва');
  const [selectedNiche, setSelectedNiche] = useState<NicheFilterId>('auto');
  const [providers, setProviders] = useState<ProviderStatusState>({
    twogis: { connected: false, envVar: 'TWOGIS_API_KEY' },
    yandex: { connected: false, envVar: 'YANDEX_GEOSEARCH_API_KEY' },
    osm: { connected: true, envVar: null },
  });
  const [loadingStatus, setLoadingStatus] = useState(true);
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
  const [csvError, setCsvError] = useState<string | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const res = await fetch('/api/autoflow/status');
        if (res.ok) {
          const data = (await res.json()) as { providers?: ProviderStatusState };
          if (active && data.providers) {
            setProviders(data.providers);
          }
        }
      } catch {
        // keep defaults
      } finally {
        if (active) setLoadingStatus(false);
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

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

    const res = await onBulkInsertCompanies(csvPreview.cleanLeads);
    setImportingCsv(false);

    if (res.error) {
      setCsvError(res.error);
      onNotify(res.error);
      return;
    }

    const totalDups = csvPreview.duplicatesCount + res.duplicateCount;
    appendRunLog({
      source: 'CSV-импорт',
      scope: `${csvPreview.fileName} (${csvPreview.totalRows} строк)`,
      addedCount: res.insertedCount,
      duplicatesCount: totalDups,
      filteredWithSiteCount: csvPreview.filteredWithSite,
    });

    onNotify(`Импортировано +${res.insertedCount} чистых лидов без сайта в базу платформы`);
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
                Автопоток 24/7 — сбор компаний без сайта
              </h3>
            </div>
            <p className="mt-1 text-[12.5px] text-neutral-400">
              Живой сбор организаций напрямую из открытых и подключённых гео-API с автоотсевом компаний с сайтами и дублей перед записью в{' '}
              <span className="font-mono text-neutral-300">public.companies</span>.
            </p>
          </div>
        </div>

        {/* API Connection Status Row */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-neutral-200">2ГИС Places API</p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-neutral-500">
                {providers.twogis.connected ? 'Ключ активен' : 'Env: TWOGIS_API_KEY'}
              </p>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                loadingStatus
                  ? 'border-white/10 bg-white/[0.04] text-neutral-400'
                  : providers.twogis.connected
                    ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-700 bg-zinc-800/70 text-zinc-400'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  providers.twogis.connected ? 'bg-emerald-400' : 'bg-zinc-500'
                }`}
              />
              {loadingStatus ? '...' : providers.twogis.connected ? 'Подключён' : 'Нужен ключ'}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-neutral-200">Яндекс Геопоиск</p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-neutral-500">
                {providers.yandex.connected ? 'Ключ активен' : 'Env: YANDEX_GEOSEARCH_API_KEY'}
              </p>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                loadingStatus
                  ? 'border-white/10 bg-white/[0.04] text-neutral-400'
                  : providers.yandex.connected
                    ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-700 bg-zinc-800/70 text-zinc-400'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  providers.yandex.connected ? 'bg-emerald-400' : 'bg-zinc-500'
                }`}
              />
              {loadingStatus ? '...' : providers.yandex.connected ? 'Подключён' : 'Нужен ключ'}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-neutral-200">OpenStreetMap</p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-neutral-500">
                Overpass Geo API · без ключа
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Активен
            </span>
          </div>
        </div>

        {/* Selectors + Manual Run Button */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label className="text-[11.5px] text-neutral-400">Город сбора</label>
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              disabled={collecting}
              className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white focus:border-white/30 focus:outline-none disabled:opacity-60"
            >
              {AUTOFLOW_CITY_OPTIONS.map((city) => (
                <option key={city} value={city} className="bg-[#09090b]">
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11.5px] text-neutral-400">Ниша VesperX</label>
            <select
              value={selectedNiche}
              onChange={(e) => setSelectedNiche(e.target.value as NicheFilterId)}
              disabled={collecting}
              className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white focus:border-white/30 focus:outline-none disabled:opacity-60"
            >
              {AUTOFLOW_NICHE_OPTIONS.map((niche) => (
                <option key={niche.id} value={niche.id} className="bg-[#09090b]">
                  {niche.label}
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
                <span>Собираем компании...</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-black" />
                <span>Запустить цикл сбора вручную</span>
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
                Цикл завершён ({collectResult.sources.join(', ')}): добавлено{' '}
                <strong className="font-mono text-white">+{collectResult.added}</strong> без сайта,
                отсеяно дублей:{' '}
                <strong className="font-mono text-white">{collectResult.duplicates}</strong>,
                с сайтом пропущено:{' '}
                <strong className="font-mono text-white">{collectResult.filteredWithSite}</strong>.
              </span>
            </div>
            {collectResult.warning && (
              <span className="text-[11.5px] text-amber-300">{collectResult.warning}</span>
            )}
          </div>
        )}
      </div>

      {/* 2. DRAG & DROP CSV IMPORT WITH AUTO-FILTER & PREVIEW */}
      <div className="rounded-2xl border border-[#27272a] bg-[#121212]/90 p-5 backdrop-blur-md">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-neutral-300" />
              <h3 className="font-display text-[15.5px] font-semibold text-white">
                Импорт CSV-выгрузок (2ГИС / Яндекс / парсеры)
              </h3>
            </div>
            <p className="mt-1 text-[12.5px] text-neutral-400">
              Компании с указанным сайтом и дубли по названию/телефону отфильтровываются автоматически до записи в облачную базу.
            </p>
          </div>
        </div>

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
              Перетащите .csv файл сюда или нажмите для выбора
            </p>
            <p className="mt-1 text-[12px] text-neutral-500">
              Колонки: Название, Город, Ниша/Категория, Телефон, Telegram, WhatsApp, Сайт, Рейтинг, Отзывы
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#27272a] bg-[#09090b] px-4 py-3">
              <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
                <span className="font-mono font-medium text-white">{csvPreview.fileName}</span>
                <span className="text-neutral-600">·</span>
                <span className="text-neutral-400">
                  Строк: <strong className="font-mono text-neutral-200">{csvPreview.totalRows}</strong>
                </span>
                <span className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11.5px] text-emerald-300">
                  Чистых без сайта: {csvPreview.cleanLeads.length}
                </span>
                <span className="rounded-md border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 font-mono text-[11.5px] text-zinc-300">
                  С сайтом отсеяно: {csvPreview.filteredWithSite}
                </span>
                <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[11.5px] text-amber-200">
                  Дублей: {csvPreview.duplicatesCount}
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
                      <th className="px-3.5 py-2 font-medium">Компания</th>
                      <th className="px-3.5 py-2 font-medium">Город</th>
                      <th className="px-3.5 py-2 font-medium">Ниша</th>
                      <th className="px-3.5 py-2 font-medium">Телефон</th>
                      <th className="px-3.5 py-2 text-right font-medium">Рейтинг</th>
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
                Отменить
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
                    <span>Загружаем в базу...</span>
                  </>
                ) : (
                  <>
                    <Database className="h-3.5 w-3.5" />
                    <span>Импортировать {csvPreview.cleanLeads.length} лидов в базу</span>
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
              Лог последних запусков автопотока
            </h3>
            <p className="mt-0.5 text-[12px] text-neutral-400">
              История ручных циклов сбора и CSV-импортов в таблицу{' '}
              <span className="font-mono text-neutral-300">public.companies</span>.
            </p>
          </div>
          {runLogs.length > 0 && (
            <button
              type="button"
              onClick={handleClearLogs}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#27272a] bg-[#09090b] px-2.5 text-[12px] text-neutral-400 transition-colors hover:border-white/25 hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Очистить лог</span>
            </button>
          )}
        </div>

        {runLogs.length === 0 ? (
          <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-[#27272a] bg-[#09090b] px-5 py-8 text-center">
            <Globe className="h-5 w-5 text-neutral-500" />
            <p className="mt-2.5 text-[13px] font-medium text-neutral-300">
              Запусков пока не было
            </p>
            <p className="mt-1 text-[12px] text-neutral-500">
              Нажмите «Запустить цикл сбора вручную» или загрузите .csv файл выше — статистика каждого прогона появится здесь.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-[#27272a] bg-[#09090b]">
            <table className="w-full min-w-[600px] text-left text-[12.5px]">
              <thead className="border-b border-[#27272a] bg-[#121212] text-[11px] text-neutral-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Дата</th>
                  <th className="px-4 py-2.5 font-medium">Источник</th>
                  <th className="px-4 py-2.5 font-medium">Город / Ниша</th>
                  <th className="px-4 py-2.5 text-right font-medium">Добавлено без сайта</th>
                  <th className="px-4 py-2.5 text-right font-medium">Отсеяно дублей</th>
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
