import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Code2,
  Crown,
  Handshake,
  MapPin,
  MessageSquare,
  Send,
  Shield,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { Article, CaseStudy, PlatformUser } from '../types';
import { formatRub } from '../utils/vesperHelpers';
import { ACCOUNT_ROLE_LABELS } from '../data/offers';

interface UserProfileModalProps {
  user: PlatformUser | null;
  isFriend: boolean;
  cases: CaseStudy[];
  articles: Article[];
  onClose: () => void;
  onToggleFriend: (username: string) => void;
  onMessageUser: (username: string) => void;
  onProposeCollaboration: (user: PlatformUser) => void;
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
  cases,
  articles,
  onClose,
  onToggleFriend,
  onMessageUser,
  onProposeCollaboration,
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
            className="fixed inset-0 bg-black/78 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[88vh] w-full max-w-[680px] flex-col overflow-hidden rounded-3xl border border-white/[0.1] bg-[#09090D]/96 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_32px_90px_rgba(0,0,0,0.94)] backdrop-blur-2xl"
          >
            {/* Discord-style Banner Header */}
            <div className="relative h-32 w-full shrink-0 overflow-hidden bg-gradient-to-br from-white/[0.1] via-neutral-900 to-black sm:h-36">
              {user.bannerUrl && (
                <img
                  src={user.bannerUrl}
                  alt="Баннер профиля"
                  className="h-full w-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-black/30 to-transparent" />
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть профиль"
                className="absolute right-4 top-4 flex h-8.5 w-8.5 items-center justify-center rounded-full border border-white/[0.14] bg-black/65 text-neutral-200 backdrop-blur-md transition-colors hover:bg-black hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Identity Row overlapping banner */}
            <div className="relative -mt-10 border-b border-white/[0.06] px-6 pb-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-[#09090D] bg-neutral-900 font-display text-[22px] font-bold text-white shadow-xl">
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

                <div className="flex flex-wrap items-center gap-1.5 pb-1">
                  {user.isPro && (
                    <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider text-black">
                      VESPERX PRO
                    </span>
                  )}
                  {user.accountRole && user.accountRole !== 'member' && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/[0.08] px-2.5 py-1 text-[11px] font-semibold text-white">
                      <Shield className="h-3 w-3" />
                      {ACCOUNT_ROLE_LABELS[user.accountRole]}
                    </span>
                  )}
                  <span className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 font-mono text-[11.5px] text-neutral-300">
                    Ур. {user.level} · {user.rankTitle}
                  </span>
                </div>
              </div>

              <div className="mt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-white">
                    {user.name}
                  </h2>
                  {isVerified && (
                    <span
                      title="Верифицирован"
                      aria-label="Верифицирован"
                      className="inline-flex items-center text-sky-400"
                    >
                      <BadgeCheck className="h-5 w-5" />
                    </span>
                  )}
                  {user.isPro && (
                    <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-black">
                      PRO
                    </span>
                  )}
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
                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-neutral-400">
                  <span className="font-mono text-neutral-300">@{user.username}</span>
                  <span aria-hidden="true" className="text-neutral-600">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-neutral-500" />
                    {user.city}
                  </span>
                  <span aria-hidden="true" className="text-neutral-600">·</span>
                  <span>{user.role}</span>
                </div>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              <div>
                {user.bio ? (
                  <p className="text-[14px] leading-[1.65] text-neutral-200">{user.bio}</p>
                ) : (
                  <p className="text-[13.5px] text-neutral-500">
                    Участник платформы VesperX · {user.role}
                  </p>
                )}

                {user.skills.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {user.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-lg border border-white/[0.07] bg-white/[0.035] px-2.5 py-1 text-[12px] text-neutral-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleFriend(user.username)}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-4 text-[13px] font-medium transition-colors active:scale-[0.98] ${
                      isFriend
                        ? 'border-white/[0.16] bg-white/[0.09] text-white hover:bg-white/[0.14]'
                        : 'border-white/[0.08] bg-white/[0.04] text-neutral-200 hover:border-white/[0.18] hover:bg-white/[0.09] hover:text-white'
                    }`}
                  >
                    {isFriend ? (
                      <>
                        <UserCheck className="h-4 w-4" />
                        В друзьях
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" />
                        Добавить в друзья
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onMessageUser(user.username);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                  >
                    <MessageSquare className="h-4 w-4" />
                    Написать
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onProposeCollaboration(user);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 text-[13px] font-medium text-white transition-colors hover:border-white/[0.2] hover:bg-white/[0.1] active:scale-[0.98]"
                  >
                    <Handshake className="h-4 w-4" />
                    Совместный проект
                  </button>

                  {user.telegramUrl && (
                    <a
                      href={user.telegramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-sky-400/25 bg-sky-500/10 px-4 text-[13px] font-medium text-sky-200 transition-colors hover:bg-sky-500/20"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Telegram
                    </a>
                  )}
                </div>
              </div>

              {/* Portfolio Cases */}
              <div className="border-t border-white/[0.06] pt-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-2 font-display text-[15px] font-semibold text-white">
                    <Briefcase className="h-4 w-4 text-neutral-400" />
                    Портфолио ({cases.length})
                  </h3>
                  {user.portfolioUrl && (
                    <a
                      href={user.portfolioUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[12px] text-neutral-400 hover:text-white"
                    >
                      {user.portfolioUrl.replace(/^https?:\/\//, '')}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>

                {cases.length === 0 ? (
                  <p className="mt-3 text-[13px] text-neutral-500">
                    Подтверждённые кейсы участника появятся здесь после публикации.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {cases.map((item) => (
                      <a
                        key={item.id}
                        href={item.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group rounded-2xl border border-white/[0.06] bg-white/[0.03] p-4 transition-colors hover:border-white/[0.16] hover:bg-white/[0.05]"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11.5px] text-neutral-500">
                          <span>
                            {item.nicheLabel} · {item.city}
                          </span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-neutral-500 group-hover:text-white" />
                        </div>
                        <p className="mt-1 font-display text-[14.5px] font-semibold text-white">
                          {item.clientName}
                        </p>
                        <p className="mt-1 text-[12.5px] text-neutral-400">{item.format}</p>
                        <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 font-mono text-[11.5px]">
                          <span className="text-white">{formatRub(item.checkAmount)}</span>
                          <span className="text-neutral-500">{item.duration}</span>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Published Articles */}
              <div className="border-t border-white/[0.06] pt-5">
                <h3 className="inline-flex items-center gap-2 font-display text-[15px] font-semibold text-white">
                  <BookOpen className="h-4 w-4 text-neutral-400" />
                  Статьи участника ({articles.length})
                </h3>

                {articles.length === 0 ? (
                  <p className="mt-3 text-[13px] text-neutral-500">
                    Участник пока не публиковал статьи в базе знаний.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {articles.map((art) => (
                      <div
                        key={art.id}
                        className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-4"
                      >
                        <div className="flex items-center gap-2 text-[11.5px] text-neutral-500">
                          <span className="text-neutral-300">{art.tag}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{art.readMinutes} мин чтения</span>
                        </div>
                        <p className="mt-1 font-display text-[14.5px] font-semibold text-white">
                          {art.title}
                        </p>
                        <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-neutral-400">
                          {art.body}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
