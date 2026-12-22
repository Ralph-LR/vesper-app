import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BadgeCheck,
  Code2,
  Crown,
  MapPin,
  MessageSquare,
  Shield,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { Article, CaseStudy, PlatformUser } from '../types';
import { ACCOUNT_ROLE_LABELS } from '../data/offers';
import { normalizeTelegramUrl } from '../lib/supabase';
import { TelegramLogo } from './BrandIcons';
import { VesperProBadge } from './VesperProBadge';
import { isRalphIdentity } from './RalphBusinessCard';

interface UserProfileModalProps {
  user: PlatformUser | null;
  isFriend: boolean;
  cases: CaseStudy[];
  articles: Article[];
  onClose: () => void;
  onToggleFriend: (username: string) => void;
  onMessageUser: (username: string) => void;
  onProposeCollaboration: (user: PlatformUser) => void;
  onOpenFounderCard?: () => void;
  onNotify: (message: string) => void;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  user,
  isFriend,
  onClose,
  onToggleFriend,
  onMessageUser,
  onOpenFounderCard,
}) => {
  useEffect(() => {
    if (!user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, onClose]);

  const isVerified = Boolean(
    user?.isVerified ?? user?.badges?.includes('verified')
  );
  const customBadgeLabel = user?.customBadge?.trim() || '';
  const explicitTelegramHref = normalizeTelegramUrl(user?.telegramUrl) ?? null;

  return (
    <AnimatePresence>
      {user && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Профиль ${user.name}`}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex w-full max-w-[460px] flex-col overflow-hidden rounded-2xl border border-[#27272a] bg-[#121212] shadow-2xl"
          >
            {/* Header Bar */}
            <div className="flex items-center justify-between border-b border-[#27272a] px-5 py-3.5">
              <span className="text-[12px] font-medium text-neutral-400">
                Профиль участника
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть профиль"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272a] bg-[#09090b] text-neutral-400 transition-colors hover:border-neutral-600 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Profile Identity */}
            <div className="p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#27272a] bg-[#09090b] font-display text-[18px] font-semibold text-white">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(user.name)
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {onOpenFounderCard && isRalphIdentity(user.name, user.username) ? (
                      <button
                        type="button"
                        onClick={onOpenFounderCard}
                        className="cursor-pointer truncate text-left font-display text-[19px] font-semibold tracking-[-0.02em] text-white transition-opacity hover:opacity-80 focus:outline-none"
                      >
                        {user.name}
                      </button>
                    ) : (
                      <h2 className="truncate font-display text-[19px] font-semibold tracking-[-0.02em] text-white">
                        {user.name}
                      </h2>
                    )}
                    {isVerified && (
                      <span
                        title="Верифицирован"
                        aria-label="Верифицирован"
                        className="inline-flex items-center text-sky-400"
                      >
                        <BadgeCheck className="h-4.5 w-4.5" />
                      </span>
                    )}
                    {user.isPro && <VesperProBadge size="xs" />}
                  </div>

                  <p className="mt-0.5 font-mono text-[12.5px] text-neutral-400">
                    @{user.username}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-neutral-400">
                    <span className="font-mono text-neutral-200">
                      Ур. {user.level} · {user.rankTitle}
                    </span>
                    <span aria-hidden="true" className="text-neutral-600">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-neutral-500" />
                      {user.city}
                    </span>
                  </div>
                </div>
              </div>

              {/* Specialization & Status */}
              <div className="mt-5 rounded-xl border border-[#27272a] bg-[#09090b] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.06em] text-neutral-500">
                      Специализация
                    </p>
                    <p className="mt-0.5 text-[13.5px] font-medium text-white">
                      {user.role || 'Участник VesperX'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {user.accountRole && user.accountRole !== 'member' && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#27272a] bg-[#121212] px-2 py-0.5 text-[11px] font-medium text-neutral-200">
                        <Shield className="h-3 w-3 text-neutral-400" />
                        {ACCOUNT_ROLE_LABELS[user.accountRole]}
                      </span>
                    )}
                    {customBadgeLabel && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#27272a] bg-[#121212] px-2 py-0.5 text-[11px] font-medium text-neutral-200">
                        {customBadgeLabel === 'Основатель' ? (
                          <Crown className="h-3 w-3 text-neutral-400" />
                        ) : (
                          <Code2 className="h-3 w-3 text-neutral-400" />
                        )}
                        {customBadgeLabel}
                      </span>
                    )}
                  </div>
                </div>

                {/* About / Bio */}
                <div className="mt-3.5 border-t border-[#27272a] pt-3">
                  <p className="text-[11px] uppercase tracking-[0.06em] text-neutral-500">
                    О себе
                  </p>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-neutral-300">
                    {user.bio?.trim()
                      ? user.bio
                      : `Участник сообщества VesperX · ${user.role || 'Разработка и дизайн сайтов'}`}
                  </p>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onMessageUser(user.username);
                  }}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>Открыть диалог</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleFriend(user.username)}
                  className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[13px] font-medium transition-colors active:scale-[0.98] ${
                    isFriend
                      ? 'border-neutral-600 bg-[#18181b] text-white'
                      : 'border-[#27272a] bg-[#09090b] text-neutral-300 hover:border-neutral-600 hover:text-white'
                  }`}
                >
                  {isFriend ? (
                    <>
                      <UserCheck className="h-4 w-4" />
                      <span>В друзьях</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" />
                      <span>В друзья</span>
                    </>
                  )}
                </button>

                {explicitTelegramHref && (
                  <a
                    href={explicitTelegramHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Написать в Telegram"
                    aria-label="Написать в Telegram"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#0088cc]/30 bg-[#0088cc]/15 px-3 text-[13px] font-medium text-[#38bdf8] transition-colors hover:bg-[#0088cc]/25"
                  >
                    <TelegramLogo className="h-4 w-4 text-[#38bdf8]" />
                    <span>Telegram</span>
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
