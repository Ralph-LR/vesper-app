import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  ChevronDown,
  Compass,
  FileText,
  Globe,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Business,
  DealRecord,
  MoscowOkrugId,
  NicheId,
  RegionFilter,
  SiteStatus,
  VitrinaViewMode,
} from '../types';
import { MOSCOW_OKRUGS, NICHES } from '../data/businesses';
import { BusinessCard } from './BusinessCard';
import { VesperMap } from './VesperMap';

interface VitrinaViewProps {
  businesses: Business[];
  favorites: string[];
  deals: Record<string, DealRecord>;
  onOpenBusiness: (business: Business) => void;
  onToggleFavorite: (businessId: string) => void;
  onCopyPhone: (phone: string, companyName: string) => void;
  onOpenOffer: (business: Business | null, channel: 'whatsapp' | 'telegram') => void;
}

type CollectionKey = 'none' | 'no_site' | 'running_ads' | 'moscow_mo';

const ALL_CITIES = [
  'Москва',
  'Санкт-Петербург',
  'Химки',
  'Красногорск',
  'Одинцово',
  'Мытищи',
  'Казань',
  'Екатеринбург',
  'Краснодар',
  'Новосибирск',
];

const SMART_PRESET_SUGGESTIONS = [
  { label: 'детейлинг Москва', sub: 'Авто и мото · Москва' },
  { label: 'кофейня Казань', sub: 'Еда и кофейни · Казань' },
  { label: 'Химки', sub: 'Московская область' },
  { label: 'Даниловский', sub: 'Москва, ЮАО' },
  { label: 'Пресненский', sub: 'Москва, ЦАО' },
  { label: 'стоматология', sub: 'Медицина' },
  { label: 'Екатеринбург', sub: 'Урал · 2 компании' },
  { label: 'Санкт-Петербург', sub: 'Северная столица · 2 компании' },
];

export const VitrinaView: React.FC<VitrinaViewProps> = ({
  businesses,
  favorites,
  deals,
  onOpenBusiness,
  onToggleFavorite,
  onCopyPhone,
  onOpenOffer,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all');
  const [customCity, setCustomCity] = useState('');
  const [regionMenuOpen, setRegionMenuOpen] = useState(false);
  const [moscowOkrug, setMoscowOkrug] = useState<MoscowOkrugId>('all');
  const [moscowDistrict, setMoscowDistrict] = useState<string>('all');
  const [nicheFilter, setNicheFilter] = useState<NicheId>('all');
  const [statusFilter, setStatusFilter] = useState<SiteStatus | 'all'>('all');
  const [activeCollection, setActiveCollection] = useState<CollectionKey>('none');
  const [viewMode, setViewMode] = useState<VitrinaViewMode>('cards');
  const [hoveredBusinessId, setHoveredBusinessId] = useState<string | null>(null);

  const regionDropdownRef = useRef<HTMLDivElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (regionDropdownRef.current && !regionDropdownRef.current.contains(e.target as Node)) {
        setRegionMenuOpen(false);
      }
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Live smart autocomplete items derived from real catalog + quick presets
  const autocompleteSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SMART_PRESET_SUGGESTIONS.slice(0, 6);

    const results: { label: string; sub: string }[] = [];
    const seen = new Set<string>();

    const pushUnique = (label: string, sub: string) => {
      const key = label.toLowerCase();
      if (!seen.has(key) && results.length < 7) {
        seen.add(key);
        results.push({ label, sub });
      }
    };

    ALL_CITIES.forEach((city) => {
      if (city.toLowerCase().includes(q)) {
        pushUnique(city, 'Город');
      }
    });

    MOSCOW_OKRUGS.forEach((okrug) => {
      okrug.districts.forEach((dist) => {
        if (dist.toLowerCase().includes(q)) {
          pushUnique(dist, `Москва, ${okrug.label}`);
        }
      });
    });

    NICHES.forEach((niche) => {
      if (niche.id !== 'all' && niche.label.toLowerCase().includes(q)) {
        pushUnique(niche.label, 'Направление');
      }
    });

    businesses.forEach((biz) => {
      const hay = `${biz.name} ${biz.city} ${biz.district ?? ''} ${biz.metro ?? ''} ${biz.nicheLabel} ${biz.howToHelp}`.toLowerCase();
      if (hay.includes(q)) {
        pushUnique(
          biz.name,
          `${biz.city}${biz.district ? `, ${biz.district}` : ''} · ${biz.nicheLabel}`
        );
      }
    });

    return results;
  }, [searchQuery, businesses]);

  const currentOkrugObj = useMemo(
    () => MOSCOW_OKRUGS.find((o) => o.id === moscowOkrug) ?? MOSCOW_OKRUGS[0],
    [moscowOkrug]
  );

  // Available districts for Moscow filter (either chosen okrug or all represented districts)
  const visibleMoscowDistricts = useMemo(() => {
    if (moscowOkrug !== 'all') {
      return currentOkrugObj.districts;
    }
    const present = Array.from(
      new Set(businesses.filter((b) => b.region === 'moscow' && b.district).map((b) => b.district!))
    );
    return present;
  }, [moscowOkrug, currentOkrugObj, businesses]);

  const filteredBusinesses = useMemo(() => {
    const tokens = searchQuery
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    return businesses.filter((b) => {
      // Collection-level special Moscow + MO filter
      if (activeCollection === 'moscow_mo') {
        if (b.region !== 'moscow' && b.region !== 'mo') return false;
      }

      // Status filter
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;

      // Niche filter
      if (nicheFilter !== 'all' && b.niche !== nicheFilter) return false;

      // Region filter
      if (regionFilter === 'moscow') {
        if (b.region !== 'moscow') return false;
        if (moscowOkrug !== 'all' && b.okrug !== moscowOkrug) return false;
        if (moscowDistrict !== 'all' && b.district !== moscowDistrict) return false;
      } else if (regionFilter === 'mo') {
        if (b.region !== 'mo') return false;
      } else if (regionFilter === 'spb') {
        if (b.region !== 'spb') return false;
      } else if (regionFilter === 'custom' && customCity.trim()) {
        const targetCity = customCity.trim().toLowerCase();
        if (!b.city.toLowerCase().includes(targetCity)) return false;
      }

      // Smart search multi-token match across name, city, district, metro, niche, address, pitch
      if (tokens.length > 0) {
        const searchable = [
          b.name,
          b.city,
          b.district ?? '',
          b.okrug ?? '',
          b.metro ?? '',
          b.address,
          b.nicheLabel,
          b.howToHelp,
          b.recommendedFormat,
        ]
          .join(' ')
          .toLowerCase();
        const matchesAll = tokens.every((t) => searchable.includes(t));
        if (!matchesAll) return false;
      }

      return true;
    });
  }, [
    businesses,
    activeCollection,
    statusFilter,
    nicheFilter,
    regionFilter,
    moscowOkrug,
    moscowDistrict,
    customCity,
    searchQuery,
  ]);

  const mapRegionKey = useMemo(() => {
    if (regionFilter === 'custom' && customCity.trim()) {
      const exact = ALL_CITIES.find(
        (c) => c.toLowerCase() === customCity.trim().toLowerCase()
      );
      if (exact) return exact;
    }
    if (regionFilter === 'moscow') return 'moscow';
    if (regionFilter === 'mo') return 'mo';
    if (regionFilter === 'spb') return 'spb';
    if (activeCollection === 'moscow_mo') return 'moscow';
    if (filteredBusinesses.length > 0) {
      const uniqueCities = new Set(filteredBusinesses.map((b) => b.city));
      if (uniqueCities.size === 1) {
        return filteredBusinesses[0].city;
      }
    }
    return 'all';
  }, [regionFilter, customCity, activeCollection, filteredBusinesses]);

  const handleCollectionClick = (key: CollectionKey) => {
    if (activeCollection === key) {
      setActiveCollection('none');
      setStatusFilter('all');
      return;
    }
    setActiveCollection(key);
    if (key === 'no_site') {
      setStatusFilter('no_site');
    } else if (key === 'running_ads') {
      setStatusFilter('running_ads');
    } else if (key === 'moscow_mo') {
      setStatusFilter('all');
      setRegionFilter('all');
      setCustomCity('');
      setMoscowOkrug('all');
      setMoscowDistrict('all');
    }
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setRegionFilter('all');
    setCustomCity('');
    setMoscowOkrug('all');
    setMoscowDistrict('all');
    setNicheFilter('all');
    setStatusFilter('all');
    setActiveCollection('none');
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    regionFilter !== 'all' ||
    nicheFilter !== 'all' ||
    statusFilter !== 'all' ||
    activeCollection !== 'none';

  const regionButtonLabel = useMemo(() => {
    if (regionFilter === 'moscow') {
      if (moscowDistrict !== 'all') return `Москва · ${moscowDistrict}`;
      if (moscowOkrug !== 'all') return `Москва · ${moscowOkrug}`;
      return 'Москва (132 района)';
    }
    if (regionFilter === 'mo') return 'Московская область';
    if (regionFilter === 'spb') return 'Санкт-Петербург';
    if (regionFilter === 'custom' && customCity.trim()) return customCity.trim();
    return 'Вся Россия';
  }, [regionFilter, moscowOkrug, moscowDistrict, customCity]);

  const noSiteCount = useMemo(
    () => businesses.filter((b) => b.status === 'no_site').length,
    [businesses]
  );
  const runningAdsCount = useMemo(
    () => businesses.filter((b) => b.status === 'running_ads').length,
    [businesses]
  );
  const moscowMoCount = useMemo(
    () => businesses.filter((b) => b.region === 'moscow' || b.region === 'mo').length,
    [businesses]
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-7 sm:px-6 lg:px-8">
      {/* Editorial Section Intro (airy, uncluttered) */}
      <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-[-0.025em] text-white sm:text-[30px]">
            Витрина локального бизнеса
          </h1>
          <p className="mt-1 text-[14.5px] text-zinc-400">
            Проверенные компании по всей России, которым сейчас нужен современный сайт или редизайн.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-[12.5px] tabular-nums text-zinc-400">
          <span>Найдено</span>
          <span className="font-semibold text-white">{filteredBusinesses.length}</span>
          <span>из {businesses.length}</span>
        </div>
      </div>

      {/* 4 Horizontal Curated Collection Cards with Soft Gradient Glow */}
      <section aria-label="Подборки" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => handleCollectionClick('no_site')}
          className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 ${
            activeCollection === 'no_site'
              ? 'border-amber-400/50 bg-[#171513] shadow-[0_0_32px_-8px_rgba(251,191,36,0.28)]'
              : 'border-white/[0.08] bg-[#111116]/95 hover:border-white/[0.16]'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-amber-400/18 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
          />
          <div className="relative flex items-center justify-between">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/14 text-amber-300">
              <Globe className="h-4 w-4" />
            </span>
            <span className="font-mono text-[12px] tabular-nums text-zinc-400">
              {noSiteCount} компаний
            </span>
          </div>
          <h2 className="relative mt-3 font-display text-[15.5px] font-semibold text-white">
            Без своего сайта
          </h2>
          <p className="relative mt-1 text-[12.5px] leading-relaxed text-zinc-400">
            Высокий рейтинг на Картах, но собственного сайта ещё нет.
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleCollectionClick('running_ads')}
          className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 ${
            activeCollection === 'running_ads'
              ? 'border-emerald-400/50 bg-[#101816] shadow-[0_0_32px_-8px_rgba(52,211,153,0.25)]'
              : 'border-white/[0.08] bg-[#111116]/95 hover:border-white/[0.16]'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-emerald-400/18 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
          />
          <div className="relative flex items-center justify-between">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/14 text-emerald-300">
              <TrendingUp className="h-4 w-4" />
            </span>
            <span className="font-mono text-[12px] tabular-nums text-zinc-400">
              {runningAdsCount} компаний
            </span>
          </div>
          <h2 className="relative mt-3 font-display text-[15.5px] font-semibold text-white">
            Льют трафик в рекламу
          </h2>
          <p className="relative mt-1 text-[12.5px] leading-relaxed text-zinc-400">
            Уже тратят бюджет в Директе, но ведут на слабый сайт.
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleCollectionClick('moscow_mo')}
          className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 ${
            activeCollection === 'moscow_mo'
              ? 'border-[#38BDF8]/50 bg-[#101520] shadow-[0_0_32px_-8px_rgba(56,189,248,0.28)]'
              : 'border-white/[0.08] bg-[#111116]/95 hover:border-white/[0.16]'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#3B82F6]/22 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
          />
          <div className="relative flex items-center justify-between">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#3B82F6]/16 text-[#7DD3FC]">
              <Compass className="h-4 w-4" />
            </span>
            <span className="font-mono text-[12px] tabular-nums text-zinc-400">
              {moscowMoCount} компаний
            </span>
          </div>
          <h2 className="relative mt-3 font-display text-[15.5px] font-semibold text-white">
            Москва и Подмосковье
          </h2>
          <p className="relative mt-1 text-[12.5px] leading-relaxed text-zinc-400">
            Свежие автосервисы, клиники и студии с высоким чеком.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenOffer(null, 'telegram')}
          className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111116]/95 p-4 text-left transition-all duration-200 hover:border-[#38BDF8]/40 hover:bg-[#141722]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-indigo-400/20 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
          />
          <div className="relative flex items-center justify-between">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/18 text-indigo-300">
              <FileText className="h-4 w-4" />
            </span>
            <span className="font-mono text-[12px] text-[#7DD3FC]">4 сценария</span>
          </div>
          <h2 className="relative mt-3 font-display text-[15.5px] font-semibold text-white">
            Шаблоны офферов
          </h2>
          <p className="relative mt-1 text-[12.5px] leading-relaxed text-zinc-400">
            Готовые первые сообщения для WhatsApp и Telegram с автоподстановкой.
          </p>
        </button>
      </section>

      {/* Unified Smart Search + Geography Selector */}
      <section aria-label="Поиск и география" className="mt-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          {/* Smart Search Input with Autocomplete */}
          <div ref={searchBoxRef} className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск по городу, району, метро или нише — например, «детейлинг Москва», «кофейня Казань», «Химки»"
              className="h-12 w-full rounded-2xl border border-white/[0.09] bg-[#111116] pl-11 pr-10 text-[14px] text-white placeholder:text-zinc-500 transition-colors focus:border-[#38BDF8]/50 focus:bg-[#13151F] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Очистить поиск"
                className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.07] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {/* Autocomplete Dropdown */}
            {searchFocused && autocompleteSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 overflow-hidden rounded-2xl border border-white/[0.1] bg-[#12131A]/98 p-1.5 shadow-[0_24px_48px_rgba(0,0,0,0.65)] backdrop-blur-xl">
                <div className="px-3 py-1.5 text-[11.5px] font-medium text-zinc-500">
                  {searchQuery.trim() ? 'Подходящие варианты' : 'Популярные запросы'}
                </div>
                {autocompleteSuggestions.map((item) => (
                  <button
                    key={`${item.label}-${item.sub}`}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setSearchQuery(item.label);
                      setSearchFocused(false);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[13.5px] text-zinc-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Search className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="shrink-0 text-[12px] text-zinc-500">{item.sub}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Geography Dropdown Selector */}
          <div ref={regionDropdownRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setRegionMenuOpen((prev) => !prev)}
              className={`flex h-12 w-full items-center justify-between gap-3 rounded-2xl border px-4 text-[13.5px] font-medium transition-colors lg:w-auto lg:min-w-[232px] ${
                regionFilter !== 'all'
                  ? 'border-[#38BDF8]/40 bg-[#3B82F6]/12 text-white'
                  : 'border-white/[0.09] bg-[#111116] text-zinc-200 hover:border-white/[0.16]'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <MapPin className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                <span className="truncate">{regionButtonLabel}</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-150 ${
                  regionMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {regionMenuOpen && (
              <div className="absolute right-0 top-[calc(100%+8px)] z-30 w-full min-w-[290px] rounded-2xl border border-white/[0.1] bg-[#12131A]/98 p-2 shadow-[0_24px_48px_rgba(0,0,0,0.7)] backdrop-blur-xl">
                <div className="space-y-0.5">
                  {[
                    { id: 'all' as RegionFilter, label: 'Вся Россия', count: businesses.length },
                    {
                      id: 'moscow' as RegionFilter,
                      label: 'Москва (132 района)',
                      count: businesses.filter((b) => b.region === 'moscow').length,
                    },
                    {
                      id: 'mo' as RegionFilter,
                      label: 'Московская область',
                      count: businesses.filter((b) => b.region === 'mo').length,
                    },
                    {
                      id: 'spb' as RegionFilter,
                      label: 'Санкт-Петербург',
                      count: businesses.filter((b) => b.region === 'spb').length,
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setRegionFilter(opt.id);
                        setCustomCity('');
                        setActiveCollection((prev) => (prev === 'moscow_mo' ? 'none' : prev));
                        if (opt.id !== 'moscow') {
                          setMoscowOkrug('all');
                          setMoscowDistrict('all');
                        }
                        setRegionMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13.5px] transition-colors ${
                        regionFilter === opt.id
                          ? 'bg-[#3B82F6]/18 text-white font-medium'
                          : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span className="font-mono text-[11.5px] tabular-nums text-zinc-500">
                        {opt.count}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Quick input for any Russian city */}
                <div className="mt-2 border-t border-white/[0.07] pt-2.5 px-1">
                  <label className="block px-1 text-[11.5px] font-medium text-zinc-500">
                    Быстрый выбор любого города
                  </label>
                  <input
                    type="text"
                    value={customCity}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomCity(val);
                      if (val.trim()) {
                        setRegionFilter('custom');
                        setMoscowOkrug('all');
                        setMoscowDistrict('all');
                      } else {
                        setRegionFilter('all');
                      }
                    }}
                    placeholder="Казань, Екатеринбург, Химки..."
                    className="mt-1.5 h-9 w-full rounded-xl border border-white/[0.09] bg-[#0B0C10] px-3 text-[13px] text-white placeholder:text-zinc-500 focus:border-[#38BDF8]/50 focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {['Казань', 'Екатеринбург', 'Краснодар', 'Новосибирск', 'Химки'].map((city) => (
                      <button
                        key={city}
                        type="button"
                        onClick={() => {
                          setCustomCity(city);
                          setRegionFilter('custom');
                          setActiveCollection((prev) => (prev === 'moscow_mo' ? 'none' : prev));
                          setRegionMenuOpen(false);
                        }}
                        className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11.5px] text-zinc-300 transition-colors hover:border-[#38BDF8]/40 hover:text-white"
                      >
                        {city}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Contextual Moscow Okrug & Real District Filter (appears cleanly when Moscow is selected) */}
        {regionFilter === 'moscow' && (
          <div className="mt-3 rounded-2xl border border-[#38BDF8]/20 bg-[#10131C]/90 p-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1.5 text-[12px] font-medium text-zinc-400">Округ Москвы:</span>
              {MOSCOW_OKRUGS.map((okrug) => (
                <button
                  key={okrug.id}
                  type="button"
                  onClick={() => {
                    setMoscowOkrug(okrug.id);
                    setMoscowDistrict('all');
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors whitespace-nowrap ${
                    moscowOkrug === okrug.id
                      ? 'bg-[#3B82F6] text-white'
                      : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09] hover:text-white'
                  }`}
                >
                  {okrug.label}
                </button>
              ))}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2.5">
              <span className="mr-1.5 text-[12px] font-medium text-zinc-400">Район:</span>
              <button
                type="button"
                onClick={() => setMoscowDistrict('all')}
                className={`rounded-lg px-2.5 py-1 text-[12px] transition-colors whitespace-nowrap ${
                  moscowDistrict === 'all'
                    ? 'bg-white/[0.12] font-medium text-white'
                    : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                }`}
              >
                Все районы
              </button>
              {visibleMoscowDistricts.map((dist) => {
                const countInDist = businesses.filter(
                  (b) => b.region === 'moscow' && b.district === dist
                ).length;
                return (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => setMoscowDistrict(dist)}
                    className={`rounded-lg px-2.5 py-1 text-[12px] transition-colors whitespace-nowrap ${
                      moscowDistrict === dist
                        ? 'bg-[#38BDF8]/20 font-medium text-[#7DD3FC] ring-1 ring-[#38BDF8]/40'
                        : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                    }`}
                  >
                    {dist}
                    {countInDist > 0 && (
                      <span className="ml-1.5 font-mono text-[10.5px] text-zinc-500">
                        {countInDist}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Niche Strip + Right-Side View Switcher («Карточки» | «Карта + Список») */}
        <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {NICHES.map((niche) => (
              <button
                key={niche.id}
                type="button"
                onClick={() => setNicheFilter(niche.id)}
                className={`rounded-xl px-3.5 py-2 text-[13px] font-medium whitespace-nowrap shrink-0 transition-all duration-150 ${
                  nicheFilter === niche.id
                    ? 'bg-white text-[#08080A] shadow-sm'
                    : 'border border-white/[0.07] bg-[#111116] text-zinc-300 hover:border-white/[0.15] hover:text-white'
                }`}
              >
                {niche.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0 self-start md:self-auto">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="rounded-xl px-3 py-2 text-[12.5px] text-zinc-400 transition-colors hover:bg-white/[0.05] hover:text-white whitespace-nowrap"
              >
                Сбросить
              </button>
            )}

            <div
              role="group"
              aria-label="Режим просмотра"
              className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#111116] p-1"
            >
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-white/[0.11] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Карточки
              </button>
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                  viewMode === 'split'
                    ? 'bg-[#3B82F6]/22 text-[#7DD3FC]'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Карта + Список
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area: Cards Grid OR 50/50 Split Screen (List + Interactive Dark Map) */}
      <section className="mt-6">
        {filteredBusinesses.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#111116]/70 px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#3B82F6]/14 text-[#7DD3FC]">
              <Sparkles className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-[18px] font-semibold text-white">
              По таким фильтрам компаний пока нет
            </h3>
            <p className="mt-1.5 max-w-md text-[14px] text-zinc-400">
              Попробуйте расширить географию до «Вся Россия» или выбрать соседний район Москвы.
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-5 rounded-xl bg-[#3B82F6] px-5 py-2.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#2563EB]"
            >
              Показать все компании
            </button>
          </div>
        ) : viewMode === 'cards' ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredBusinesses.map((biz) => (
              <BusinessCard
                key={biz.id}
                business={biz}
                isFavorite={favorites.includes(biz.id)}
                deal={deals[biz.id]}
                onOpen={onOpenBusiness}
                onToggleFavorite={onToggleFavorite}
                onCopyPhone={onCopyPhone}
                onOpenOffer={(b, ch) => onOpenOffer(b, ch)}
              />
            ))}
          </div>
        ) : (
          /* 50/50 Split Screen: Left Scrollable Cards, Right Sticky Interactive Leaflet Map */
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
            <div className="space-y-3.5 lg:max-h-[calc(100vh-148px)] lg:overflow-y-auto lg:pr-2">
              {filteredBusinesses.map((biz) => (
                <BusinessCard
                  key={biz.id}
                  business={biz}
                  compact
                  isFavorite={favorites.includes(biz.id)}
                  deal={deals[biz.id]}
                  isHighlighted={hoveredBusinessId === biz.id}
                  onOpen={onOpenBusiness}
                  onToggleFavorite={onToggleFavorite}
                  onCopyPhone={onCopyPhone}
                  onOpenOffer={(b, ch) => onOpenOffer(b, ch)}
                  onHoverChange={setHoveredBusinessId}
                />
              ))}
            </div>

            <div className="sticky top-20 h-[440px] overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0B0C10] lg:h-[calc(100vh-148px)]">
              <VesperMap
                businesses={filteredBusinesses}
                hoveredBusinessId={hoveredBusinessId}
                regionKey={mapRegionKey}
                onSelectBusiness={onOpenBusiness}
              />
              {/* Subtle floating legend inside map top-right */}
              <div className="pointer-events-none absolute right-3 top-3 z-[400] hidden sm:flex items-center gap-3 rounded-xl border border-white/[0.1] bg-[#08080A]/82 px-3 py-1.5 text-[11px] text-zinc-300 backdrop-blur-md">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  Нет сайта
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Реклама
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-sky-400" />
                  Слабый
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-rose-400" />
                  Не работает
                </span>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
