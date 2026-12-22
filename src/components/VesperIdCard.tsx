import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  Code2,
  Crown,
  Image as ImageIcon,
  MapPin,
} from 'lucide-react';
import { normalizeTelegramUrl, safeHref } from '../lib/supabase';
import { CardServiceTier, getServicePackagesForCard } from '../utils/calculatorPrefs';
import { formatRub } from '../utils/vesperHelpers';
import { useLanguage } from '../contexts/LanguageContext';
import { getCityLabel } from '../utils/i18n';
import { TelegramLogo } from './BrandIcons';
import { VesperProBadge } from './VesperProBadge';
import { VesperLevelBadge } from './VesperLevelBadge';
import { isRalphIdentity } from './RalphBusinessCard';

export interface VesperIdProject {
  id: string;
  clientName: string;
  city: string;
  nicheLabel: string;
  liveUrl?: string;
  previewImage?: string;
  checkAmount?: number;
  note?: string;
  durationLabel?: string;
}

export interface VesperIdCardData {
  name: string;
  username: string;
  role: string;
  city: string;
  level: number;
  rankTitle: string;
  avatarUrl?: string;
  bannerUrl?: string;
  bio?: string;
  telegramUrl?: string;
  portfolioUrl?: string;
  isVerified?: boolean;
  isPro?: boolean;
  customBadge?: string;
  services?: CardServiceTier[];
}

interface VesperIdCardProps {
  data: VesperIdCardData;
  projects: VesperIdProject[];
  cardUrl: string;
  emptyProjectsText?: string;
  onOpenFounderCard?: () => void;
}

export const VesperIdCard: React.FC<VesperIdCardProps> = ({
  data,
  projects,
  emptyProjectsText,
  onOpenFounderCard,
}) => {
  const { language, copy } = useLanguage();
  const [bannerFailed, setBannerFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [failedCaseIds, setFailedCaseIds] = useState<Record<string, boolean>>({});
  const resolvedEmptyText =
    emptyProjectsText ??
    (language === 'en'
      ? 'Add your first completed website in the Portfolio tab to showcase it on your business card.'
      : 'Добавьте первый сданный сайт во вкладке «Портфолио», чтобы он отобразился в вашей визитке.');

  const cleanBannerUrl = data.bannerUrl?.trim() || '';
  const cleanAvatarUrl = data.avatarUrl?.trim() || '';
  const cleanUsername = data.username.trim().replace(/^@+/, '') || 'developer';

  useEffect(() => {
    setBannerFailed(false);
  }, [cleanBannerUrl]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [cleanAvatarUrl]);

  const initials = (data.name || 'VX')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  // Strictly use user's explicit telegramUrl only — no WhatsApp button on public card
  const telegramHref = normalizeTelegramUrl(data.telegramUrl) ?? null;
  const portfolioHref = safeHref(data.portfolioUrl);
  const customBadgeLabel = data.customBadge?.trim() || '';
  const servicesList = data.services?.length ? data.services : getServicePackagesForCard();

  return (
    <div className="bg-[#09090D]">
      {/* Profile Banner with Smooth Gradient Fade into Card Background */}
      <div className="relative h-32 w-full overflow-hidden bg-gradient-to-br from-white/[0.1] via-[#13131A] to-[#08080C] sm:h-40">
        {!cleanBannerUrl || bannerFailed ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 75% 95% at 22% 15%, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0.03) 45%, transparent 75%), linear-gradient(125deg, rgba(255,255,255,0.06) 0%, rgba(16,16,22,0.92) 55%, rgba(9,9,13,1) 100%)',
            }}
          />
        ) : (
          <img
            src={cleanBannerUrl}
            alt={language === 'en' ? 'Profile banner' : 'Баннер профиля'}
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="h-full w-full object-cover"
          />
        )}

        {/* Smooth bottom fade into dark card surface */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090D] via-[#09090D]/35 to-transparent" />

        {data.isPro && (
          <div className="absolute right-4 top-4 z-10">
            <VesperProBadge size="md" label="VESPERX PRO" />
          </div>
        )}
      </div>

      {/* Card Body with Overlapping Avatar */}
      <div className="relative -mt-11 px-6 pb-6 sm:-mt-12 sm:px-8 sm:pb-8">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          {/* Developer Identity */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-4 border-[#09090D] bg-neutral-900 shadow-2xl sm:h-22 sm:w-22">
              <div className="absolute inset-0 flex items-center justify-center font-display text-[22px] font-bold text-white">
                {initials || 'VX'}
              </div>
              {cleanAvatarUrl && !avatarFailed && (
                <img
                  src={cleanAvatarUrl}
                  alt={data.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="relative z-10 h-full w-full object-cover"
                />
              )}
            </div>

            <div className="pb-0.5">
              <div className="flex flex-wrap items-center gap-2">
                {onOpenFounderCard && isRalphIdentity(data.name, data.username) ? (
                  <button
                    type="button"
                    onClick={onOpenFounderCard}
                    className="cursor-pointer text-left font-display text-[22px] font-bold tracking-[-0.02em] text-white transition-opacity hover:opacity-80 focus:outline-none sm:text-[24px]"
                  >
                    {data.name}
                  </button>
                ) : (
                  <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-white sm:text-[24px]">
                    {data.name}
                  </h2>
                )}
                {data.isVerified && (
                  <span
                    title={language === 'en' ? 'Verified' : 'Верифицирован'}
                    aria-label={language === 'en' ? 'Verified' : 'Верифицирован'}
                    className="inline-flex items-center text-sky-400"
                  >
                    <BadgeCheck className="h-5 w-5" />
                  </span>
                )}
                {data.isPro && <VesperProBadge size="xs" />}
                {customBadgeLabel && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/[0.08] px-2 py-0.5 text-[11px] font-medium text-neutral-100">
                    {customBadgeLabel === 'Основатель' ? (
                      <Crown className="h-3 w-3" />
                    ) : (
                      <Code2 className="h-3 w-3" />
                    )}
                    {customBadgeLabel === 'Основатель' && language === 'en'
                      ? 'Founder'
                      : customBadgeLabel === 'Разработчик' && language === 'en'
                        ? 'Developer'
                        : customBadgeLabel}
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13.5px] text-neutral-300">
                <span className="font-mono text-[13px] text-neutral-200">@{cleanUsername}</span>
                <span aria-hidden="true" className="text-neutral-600">
                  ·
                </span>
                <span>{data.role}</span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] text-neutral-400">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-neutral-500" />
                  {getCityLabel(data.city, language)}
                </span>
                <span aria-hidden="true" className="text-neutral-600">
                  ·
                </span>
                <VesperLevelBadge
                  level={data.level}
                  labelPrefix="Lv."
                  suffix={data.rankTitle}
                  size="sm"
                  variant="pill"
                />
              </div>
            </div>
          </div>

          {/* Primary Contact CTA — Telegram Only (no WhatsApp) */}
          <div className="flex flex-wrap items-center gap-2">
            {telegramHref && (
              <a
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10.5 items-center gap-2 rounded-xl border border-[#0088cc]/40 bg-[#0088cc]/20 px-4 text-[13.5px] font-semibold text-[#38bdf8] transition-all hover:-translate-y-[1px] hover:border-[#0088cc]/60 hover:bg-[#0088cc]/30"
              >
                <TelegramLogo className="h-4 w-4 text-[#38bdf8]" />
                <span>{copy.nav.telegramWrite}</span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
              </a>
            )}
          </div>
        </div>

        {/* Bio (if provided) */}
        {data.bio?.trim() && (
          <p className="mt-5 max-w-[68ch] text-[13.5px] leading-relaxed text-neutral-300">
            {data.bio.trim()}
          </p>
        )}

        {/* Services & Pricing Block */}
        <div className="mt-7 border-t border-white/[0.08] pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-[15px] font-semibold text-white">
              {language === 'en' ? 'Services & Pricing' : 'Услуги и цены'}
            </h3>
            <span className="text-[12px] text-neutral-500">
              {language === 'en' ? 'Estimated website packages' : 'Ориентировочная стоимость разработки'}
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {servicesList.map((service) => (
              <div
                key={service.id}
                className="flex flex-col justify-between rounded-2xl border border-[#27272a] bg-[#121212]/90 p-4 transition-colors hover:border-white/20"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-display text-[14px] font-semibold text-white">
                    {language === 'en' ? service.titleEn : service.title}
                  </p>
                  <span className="shrink-0 font-mono text-[13px] font-bold tabular-nums text-white">
                    {language === 'en' ? 'from ' : 'от '}
                    {formatRub(service.price)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-end justify-between gap-3">
                  <p className="text-[12px] leading-snug text-neutral-400">
                    {language === 'en' ? service.subtitleEn : service.subtitle}
                  </p>
                  <span className="shrink-0 font-mono text-[11px] text-neutral-500">
                    {service.days} {language === 'en' ? 'd' : 'дн.'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Portfolio Gallery with Uploaded Screenshots */}
        <div className="mt-7 border-t border-white/[0.08] pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-[15px] font-semibold text-white">
              {language === 'en'
                ? `Portfolio & Case Studies (${projects.length})`
                : `Галерея работ и кейсы (${projects.length})`}
            </h3>
            {portfolioHref && (
              <a
                href={portfolioHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[12px] text-neutral-400 transition-colors hover:text-white"
              >
                {portfolioHref.replace(/^https?:\/\//, '')}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {projects.length === 0 ? (
            <p className="mt-4 text-[13px] text-neutral-500">{resolvedEmptyText}</p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {projects.map((proj) => {
                const href = safeHref(proj.liveUrl);
                const hasPreview = Boolean(proj.previewImage && !failedCaseIds[proj.id]);
                const inner = (
                  <>
                    <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-white/[0.07] bg-[#0d0d11]">
                      {hasPreview ? (
                        <img
                          src={proj.previewImage}
                          alt={proj.clientName}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedCaseIds((prev) => ({ ...prev, [proj.id]: true }))
                          }
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-white/[0.04] to-transparent text-neutral-600">
                          <ImageIcon className="h-5 w-5" />
                          <span className="font-mono text-[11px]">
                            {href ? href.replace(/^https?:\/\//, '') : proj.nicheLabel}
                          </span>
                        </div>
                      )}
                      {typeof proj.checkAmount === 'number' && proj.checkAmount > 0 && (
                        <span className="absolute right-2.5 top-2.5 rounded-lg border border-white/15 bg-black/75 px-2 py-0.5 font-mono text-[11px] font-semibold text-white backdrop-blur-md">
                          {formatRub(proj.checkAmount)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11.5px] text-neutral-500">
                          <span className="truncate">
                            {proj.nicheLabel} · {proj.city}
                          </span>
                          {href && (
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-neutral-500 transition-colors group-hover:text-white" />
                          )}
                        </div>
                        <p className="mt-1.5 font-display text-[15px] font-semibold text-white">
                          {proj.clientName}
                        </p>
                        {proj.note && (
                          <p className="mt-1 line-clamp-2 text-[12.5px] text-neutral-400">
                            {proj.note}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2.5 font-mono text-[11.5px] text-neutral-400">
                        <span className="truncate">
                          {href
                            ? href.replace(/^https?:\/\//, '')
                            : language === 'en'
                              ? 'Verified launch'
                              : 'Подтверждённый запуск'}
                        </span>
                        {proj.durationLabel && (
                          <span className="shrink-0 text-neutral-300">{proj.durationLabel}</span>
                        )}
                      </div>
                    </div>
                  </>
                );

                return href ? (
                  <a
                    key={proj.id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#27272a] bg-[#121212]/90 transition-colors hover:border-white/[0.22]"
                  >
                    {inner}
                  </a>
                ) : (
                  <div
                    key={proj.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-[#27272a] bg-[#121212]/90"
                  >
                    {inner}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
