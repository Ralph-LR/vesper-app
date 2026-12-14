import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  Code2,
  Crown,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { normalizeTelegramUrl, safeHref } from '../lib/supabase';
import { MaxLogo, TelegramLogo, WhatsAppLogo } from './BrandIcons';
import { VesperProBadge } from './VesperProBadge';

export interface VesperIdProject {
  id: string;
  clientName: string;
  city: string;
  nicheLabel: string;
  liveUrl?: string;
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
}

interface VesperIdCardProps {
  data: VesperIdCardData;
  projects: VesperIdProject[];
  cardUrl: string;
  emptyProjectsText?: string;
}

export const VesperIdCard: React.FC<VesperIdCardProps> = ({
  data,
  projects,
  cardUrl,
  emptyProjectsText = 'Добавьте первый сданный сайт во вкладке «Портфолио», чтобы он отобразился в вашей визитке.',
}) => {
  const [bannerFailed, setBannerFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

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

  const telegramHref =
    normalizeTelegramUrl(data.telegramUrl) ?? `https://t.me/${cleanUsername}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `Здравствуйте! Визитка и кейсы VesperX: ${cardUrl}`
  )}`;
  const portfolioHref = safeHref(data.portfolioUrl);
  const customBadgeLabel = data.customBadge?.trim() || '';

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
            alt="Баннер профиля"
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
                <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-white sm:text-[24px]">
                  {data.name}
                </h2>
                {data.isVerified && (
                  <span
                    title="Верифицирован"
                    aria-label="Верифицирован"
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
                    {customBadgeLabel}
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
                  {data.city}
                </span>
                <span aria-hidden="true" className="text-neutral-600">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-white">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Ур. {data.level} · {data.rankTitle}
                </span>
              </div>
            </div>
          </div>

          {/* Messenger Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3.5 text-[13px] font-medium text-white transition-colors hover:border-white/[0.2] hover:bg-white/[0.1]"
            >
              <TelegramLogo className="h-4 w-4 text-[#29A9EB]" />
              Telegram
            </a>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3.5 text-[13px] font-medium text-white transition-colors hover:border-white/[0.2] hover:bg-white/[0.1]"
            >
              <WhatsAppLogo className="h-4 w-4 text-[#25D366]" />
              WhatsApp
            </a>
            <a
              href="https://web.max.ru"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 text-[13px] font-medium text-white transition-colors hover:border-white/[0.18] hover:bg-white/[0.09]"
            >
              <MaxLogo className="h-4 w-4" />
              MAX
            </a>
          </div>
        </div>

        {/* Bio (if provided) */}
        {data.bio?.trim() && (
          <p className="mt-5 max-w-[68ch] text-[13.5px] leading-relaxed text-neutral-300">
            {data.bio.trim()}
          </p>
        )}

        {/* Verified Cases inside Business Card */}
        <div className="mt-7 border-t border-white/[0.08] pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-[15px] font-semibold text-white">
              Подтверждённые запуски ({projects.length})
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
            <p className="mt-4 text-[13px] text-neutral-500">{emptyProjectsText}</p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {projects.map((proj) => {
                const href = safeHref(proj.liveUrl);
                const inner = (
                  <>
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11.5px] text-neutral-500">
                        <span>
                          {proj.nicheLabel} · {proj.city}
                        </span>
                        {href && (
                          <ArrowUpRight className="h-3.5 w-3.5 text-neutral-500 transition-colors group-hover:text-white" />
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
                        {href ? href.replace(/^https?:\/\//, '') : 'Подтверждённый запуск'}
                      </span>
                      {proj.durationLabel && (
                        <span className="shrink-0 text-neutral-300">{proj.durationLabel}</span>
                      )}
                    </div>
                  </>
                );

                return href ? (
                  <a
                    key={proj.id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-black/45 p-4 transition-colors hover:border-white/[0.2]"
                  >
                    {inner}
                  </a>
                ) : (
                  <div
                    key={proj.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-black/45 p-4"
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
