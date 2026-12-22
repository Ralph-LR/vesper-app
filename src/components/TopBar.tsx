import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Briefcase,
  CalendarClock,
  CheckCheck,
  Clock,
  Compass,
  Database,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ActiveTab,
  DealRecord,
  NewsItem,
  SupportTicketCategory,
  UserProfile,
} from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { getDealStageLabel } from '../utils/i18n';
import { VesperLogo } from './VesperLogo';
import { VesperProBadge } from './VesperProBadge';
import { VesperLevelBadge } from './VesperLevelBadge';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  profile: UserProfile;
  isAdmin: boolean;
  level: number;
  rankTitle?: string;
  activeDealsCount?: number;
  deals?: Record<string, DealRecord>;
  companiesCount?: number;
  news: NewsItem[];
  readNotificationIds?: string[];
  unreadNewsCount: number;
  onMarkNewsRead: (ids: string[]) => void;
  onSubmitSupportTicket?: (params: {
    category: SupportTicketCategory;
    subject: string;
    message: string;
  }) => Promise<{ error?: string }>;
  onNotify?: (message: string) => void;
  onOpenWelcome: () => void;
}

type DrawerTab = 'events' | 'releases';

interface EventNotification {
  id: string;
  kind: 'deal_reminder' | 'deal_stale' | 'system';
  label: string;
  title: string;
  description: string;
  timeLabel: string;
  targetTab: ActiveTab;
}

function startOfDayTs(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function parseDateValue(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const isoDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  const d = isoDateOnly ? new Date(`${trimmed}T00:00:00`) : new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatShortDate(d: Date, lang: 'ru' | 'en'): string {
  try {
    return d.toLocaleDateString(lang === 'en' ? 'en-US' : 'ru-RU', {
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return '';
  }
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  profile,
  isAdmin,
  level,
  rankTitle,
  activeDealsCount = 0,
  deals = {},
  companiesCount = 0,
  news,
  readNotificationIds = [],
  onMarkNewsRead,
  onSubmitSupportTicket,
  onNotify,
  onOpenWelcome,
}) => {
  const { language, copy } = useLanguage();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('events');
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [ticketCategory, setTicketCategory] = useState<SupportTicketCategory>('bug');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);

  const localizedNavItems = useMemo<{ id: ActiveTab; label: string }[]>(
    () => [
      { id: 'search', label: copy.nav.search },
      { id: 'scripts', label: copy.nav.scripts },
      { id: 'articles', label: copy.nav.documents },
      { id: 'chats', label: copy.nav.chats },
    ],
    [copy]
  );

  const firstName = profile.name.trim().split(/\s+/)[0] || (language === 'en' ? 'Profile' : 'Профиль');
  const initials = profile.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const eventItems = useMemo<EventNotification[]>(() => {
    const items: EventNotification[] = [];
    const now = new Date();
    const todayTs = startOfDayTs(now);
    const twoDaysMs = 2 * 24 * 60 * 60 * 1000;

    const dealList = Object.values(deals).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

    for (const deal of dealList) {
      if (deal.stage === 'completed') continue;

      let addedReminder = false;
      if (deal.reminderDate) {
        const remDate = parseDateValue(deal.reminderDate);
        if (remDate) {
          const remDayTs = startOfDayTs(remDate);
          if (remDayTs <= todayTs) {
            const isOverdue = remDayTs < todayTs;
            const stageLabel = getDealStageLabel(deal.stage, language);
            items.push({
              id: `evt-deal-rem-${deal.businessId}-${deal.reminderDate}`,
              kind: 'deal_reminder',
              label: isOverdue ? copy.topbar.eventOverdue : copy.topbar.eventToday,
              title:
                language === 'en'
                  ? `Follow up with "${deal.clientName}"`
                  : `Связаться с «${deal.clientName}»`,
              description:
                language === 'en'
                  ? `${deal.city} · stage "${stageLabel}". Time to message the client and log the next step.`
                  : `${deal.city} · этап «${stageLabel}». Пора написать клиенту и зафиксировать следующий шаг.`,
              timeLabel: isOverdue
                ? `${language === 'en' ? 'since' : 'с'} ${formatShortDate(remDate, language)}`
                : copy.topbar.todayLabel,
              targetTab: 'profile',
            });
            addedReminder = true;
          }
        }
      }

      if (!addedReminder && deal.updatedAt) {
        const updatedDate = parseDateValue(deal.updatedAt);
        if (updatedDate) {
          const diffMs = now.getTime() - updatedDate.getTime();
          if (diffMs >= twoDaysMs) {
            const days = Math.max(2, Math.floor(diffMs / (24 * 60 * 60 * 1000)));
            const stageLabel = getDealStageLabel(deal.stage, language);
            items.push({
              id: `evt-deal-stale-${deal.businessId}`,
              kind: 'deal_stale',
              label: copy.topbar.eventAttention,
              title:
                language === 'en'
                  ? `"${deal.clientName}" idle for ${days}d`
                  : `«${deal.clientName}» в работе уже ${days} дн.`,
              description:
                language === 'en'
                  ? `${deal.city} · stage "${stageLabel}". Check the conversation status or move the deal forward.`
                  : `${deal.city} · этап «${stageLabel}». Проверьте статус переписки или перенесите сделку на следующий этап.`,
              timeLabel: language === 'en' ? `${days}d ago` : `${days} дн. назад`,
              targetTab: 'profile',
            });
          }
        }
      }
    }

    const formattedCount = companiesCount.toLocaleString(language === 'en' ? 'en-US' : 'ru-RU');
    items.push({
      id: 'sys-million-cities-db',
      kind: 'system',
      label: copy.topbar.eventDbLabel,
      title: copy.topbar.eventDbTitle,
      description:
        companiesCount > 0
          ? copy.topbar.eventDbDescWithCount.replace('{count}', formattedCount)
          : copy.topbar.eventDbDescFallback,
      timeLabel: copy.topbar.actualLabel,
      targetTab: 'search',
    });

    items.push({
      id: 'sys-welcome-catalog',
      kind: 'system',
      label: copy.topbar.eventStartLabel,
      title: copy.topbar.eventStartTitle,
      description: copy.topbar.eventStartDesc,
      timeLabel: copy.topbar.startLabel,
      targetTab: 'search',
    });

    return items;
  }, [deals, companiesCount, copy, language]);

  const readSet = useMemo(() => new Set(readNotificationIds), [readNotificationIds]);

  const unreadEventIds = useMemo(
    () => eventItems.filter((item) => !readSet.has(item.id)).map((item) => item.id),
    [eventItems, readSet]
  );

  const unreadReleaseIds = useMemo(
    () => news.filter((item) => !readSet.has(item.id)).map((item) => item.id),
    [news, readSet]
  );

  const totalUnreadCount = unreadEventIds.length + unreadReleaseIds.length;

  const handleMarkAllRead = () => {
    const allIds = [...eventItems.map((e) => e.id), ...news.map((n) => n.id)];
    if (allIds.length > 0) {
      onMarkNewsRead(allIds);
    }
  };

  const handleLogoGoHome = () => {
    onSelectTab('search');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenDrawer = () => {
    setDrawerTab('events');
    setDrawerOpen(true);
  };

  const handleEventClick = (item: EventNotification) => {
    if (!readSet.has(item.id)) {
      onMarkNewsRead([item.id]);
    }
    setDrawerOpen(false);
    onSelectTab(item.targetTab);
  };

  const handleReleaseClick = (item: NewsItem) => {
    if (!readSet.has(item.id)) {
      onMarkNewsRead([item.id]);
    }
  };

  const handleOpenIdeaOrBug = () => {
    setDrawerOpen(false);
    setTicketError(null);
    setTicketModalOpen(true);
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitSupportTicket) return;
    setTicketError(null);
    setTicketSubmitting(true);
    const res = await onSubmitSupportTicket({
      category: ticketCategory,
      subject: ticketSubject,
      message: ticketMessage,
    });
    setTicketSubmitting(false);

    if (res.error) {
      setTicketError(res.error);
      return;
    }

    setTicketModalOpen(false);
    setTicketSubject('');
    setTicketMessage('');
    onNotify?.(copy.topbar.ticketSentToast);
  };

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-[#27272a] bg-[#09090b]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-3 sm:px-5 lg:px-6">
          {/* Left: VesperX Brand Wordmark (Always navigates home to Search) + Early Access Badge */}
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={handleLogoGoHome}
              title={copy.nav.goHomeTitle}
              className="group flex shrink-0 cursor-pointer items-center gap-2.5 focus:outline-none active:scale-[0.98]"
            >
              <VesperLogo
                size="sm"
                className="transition-colors duration-150 group-hover:bg-white/[0.12]"
              />
              <span className="font-display text-[17px] font-bold tracking-[-0.02em] text-white">
                Vesper<span className="text-neutral-300">X</span>
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenWelcome}
              title="VesperX · Early Access"
              className="hidden cursor-pointer rounded-md border border-[#27272a] bg-[#121212] px-1.5 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-wider text-neutral-400 transition-colors hover:border-neutral-600 hover:text-white active:scale-[0.97] sm:inline-block"
            >
              Early Access
            </button>
          </div>

          {/* Center: Core Working Sections + My Deals Shortcut */}
          <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
            {localizedNavItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13.5px] font-medium whitespace-nowrap transition-colors duration-150 active:scale-[0.98] ${
                    isActive
                      ? 'bg-white text-black'
                      : 'text-neutral-400 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}

            <span aria-hidden="true" className="mx-1.5 h-4 w-px bg-[#27272a]" />

            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13.5px] font-medium whitespace-nowrap transition-colors duration-150 active:scale-[0.98] ${
                activeTab === 'profile'
                  ? 'bg-white text-black'
                  : 'text-neutral-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" />
              <span>{copy.nav.deals}</span>
              {activeDealsCount > 0 && (
                <span
                  className={`ml-0.5 rounded px-1.5 py-0.5 font-mono text-[10.5px] leading-none ${
                    activeTab === 'profile'
                      ? 'bg-black/15 text-black'
                      : 'bg-[#1a1a1f] text-neutral-300'
                  }`}
                >
                  {activeDealsCount}
                </span>
              )}
            </button>
          </nav>

          {/* Right: Bell + Profile Chip */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleOpenDrawer}
              aria-label={copy.topbar.notificationsBtnAria}
              title={copy.topbar.notificationsBtnAria}
              className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors duration-150 active:scale-[0.96] ${
                drawerOpen
                  ? 'border-neutral-500 bg-[#18181b] text-white'
                  : 'border-[#27272a] bg-[#121212] text-neutral-300 hover:border-neutral-600 hover:text-white'
              }`}
            >
              <Bell className="h-4 w-4" />
              {totalUnreadCount > 0 && (
                <span
                  aria-label={`${totalUnreadCount}`}
                  className="absolute right-2 top-2 h-2 w-2 rounded-full bg-white ring-2 ring-[#121212]"
                />
              )}
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => onSelectTab('admin')}
                aria-label={copy.nav.admin}
                title={copy.nav.admin}
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors md:hidden ${
                  activeTab === 'admin'
                    ? 'border-white bg-white text-black'
                    : 'border-[#27272a] bg-[#121212] text-white hover:border-neutral-500'
                }`}
              >
                <Shield className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className={`hidden md:flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border py-1 pl-1.5 pr-3 text-left transition-colors duration-150 active:scale-[0.98] ${
                activeTab === 'profile'
                  ? 'border-neutral-500 bg-[#1a1a1f] text-white'
                  : 'border-[#27272a] bg-[#121212] text-neutral-200 hover:border-neutral-600'
              }`}
            >
              <span className="relative flex h-6.5 w-6.5 items-center justify-center overflow-hidden rounded-full bg-[#09090b] text-[10px] font-bold text-neutral-200 ring-1 ring-[#27272a]">
                <span>{initials || 'VX'}</span>
                {profile.avatarUrl && (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                )}
              </span>
              <span className="max-w-[96px] truncate text-[12.5px] font-medium">{firstName}</span>
              {profile.isPro && <VesperProBadge size="xs" />}
              <VesperLevelBadge
                level={level}
                labelPrefix="Lv."
                suffix={rankTitle}
                size="xs"
                variant="inline"
              />
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => onSelectTab('admin')}
                title={copy.nav.admin}
                className={`hidden md:inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium transition-colors duration-150 active:scale-[0.98] ${
                  activeTab === 'admin'
                    ? 'border-white bg-white text-black'
                    : 'border-[#27272a] bg-[#121212] text-neutral-100 hover:border-neutral-500 hover:text-white'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                <span>{copy.nav.admin}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Slide-Out Notification & Releases Center Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-[100] flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />

            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label={copy.topbar.notificationsBtnAria}
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex h-full w-full max-w-[430px] flex-col border-l border-[#27272a] bg-[#09090b] shadow-2xl"
            >
              {/* Drawer Header */}
              <div className="border-b border-[#27272a] px-5 pb-3.5 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-white">
                    {copy.topbar.notificationsTitle}
                  </h2>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      disabled={totalUnreadCount === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272a] bg-[#121212] px-2.5 py-1.5 text-[11.5px] font-medium text-neutral-300 transition-colors hover:border-neutral-600 hover:text-white disabled:opacity-40"
                    >
                      <CheckCheck className="h-3.5 w-3.5 text-neutral-400" />
                      <span>{copy.topbar.markAllRead}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDrawerOpen(false)}
                      aria-label="Close"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#27272a] bg-[#121212] text-neutral-400 transition-colors hover:border-neutral-600 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* 2 Compact Internal Tabs */}
                <div
                  role="tablist"
                  className="mt-3.5 grid grid-cols-2 gap-1.5 rounded-lg border border-[#27272a] bg-[#121212] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={drawerTab === 'events'}
                    onClick={() => setDrawerTab('events')}
                    className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                      drawerTab === 'events'
                        ? 'bg-white text-black'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <span>{copy.topbar.tabEvents}</span>
                    {unreadEventIds.length > 0 && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                          drawerTab === 'events'
                            ? 'bg-black/15 text-black'
                            : 'bg-[#1f1f24] text-neutral-200'
                        }`}
                      >
                        {unreadEventIds.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={drawerTab === 'releases'}
                    onClick={() => setDrawerTab('releases')}
                    className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                      drawerTab === 'releases'
                        ? 'bg-white text-black'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <span>{copy.topbar.tabReleases}</span>
                    {unreadReleaseIds.length > 0 && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                          drawerTab === 'releases'
                            ? 'bg-black/15 text-black'
                            : 'bg-[#1f1f24] text-neutral-200'
                        }`}
                      >
                        {unreadReleaseIds.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Drawer Scrollable Content */}
              <div className="flex-1 overflow-y-auto px-5 py-4">
                {drawerTab === 'events' ? (
                  <div className="space-y-2.5">
                    {eventItems.map((item) => {
                      const isUnread = !readSet.has(item.id);
                      const isDeal =
                        item.kind === 'deal_reminder' || item.kind === 'deal_stale';

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleEventClick(item)}
                          className={`group flex w-full flex-col rounded-xl border p-3.5 text-left transition-colors ${
                            isUnread
                              ? 'border-[#333338] bg-[#121212] hover:border-neutral-500'
                              : 'border-[#27272a] bg-[#121212]/70 hover:border-neutral-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[11.5px]">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#27272a] bg-[#09090b] text-neutral-300">
                                {item.kind === 'deal_reminder' ? (
                                  <CalendarClock className="h-3.5 w-3.5 text-amber-300" />
                                ) : item.kind === 'deal_stale' ? (
                                  <Clock className="h-3.5 w-3.5 text-neutral-200" />
                                ) : item.id === 'sys-million-cities-db' ? (
                                  <Database className="h-3.5 w-3.5 text-neutral-300" />
                                ) : (
                                  <Compass className="h-3.5 w-3.5 text-neutral-300" />
                                )}
                              </span>
                              <span
                                className={
                                  isDeal
                                    ? 'font-medium text-neutral-200'
                                    : 'font-medium text-neutral-400'
                                }
                              >
                                {item.label}
                              </span>
                              <span aria-hidden="true" className="text-neutral-600">
                                ·
                              </span>
                              <span className="font-mono text-[11px] text-neutral-500">
                                {item.timeLabel}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {isUnread && <span className="h-2 w-2 rounded-full bg-white" />}
                              <ArrowUpRight className="h-3.5 w-3.5 text-neutral-600 transition-colors group-hover:text-white" />
                            </div>
                          </div>

                          <h3 className="mt-2 font-display text-[14px] font-semibold leading-snug text-white">
                            {item.title}
                          </h3>
                          <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-400">
                            {item.description}
                          </p>

                          {isDeal && (
                            <span className="mt-2.5 inline-flex items-center gap-1 text-[11.5px] font-medium text-neutral-300 group-hover:text-white">
                              <span>{copy.topbar.openDealsLink}</span>
                              <ArrowRight className="h-3 w-3" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {news.map((item) => {
                      const isUnread = !readSet.has(item.id);
                      return (
                        <article
                          key={item.id}
                          onClick={() => handleReleaseClick(item)}
                          className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                            isUnread
                              ? 'border-[#333338] bg-[#121212] hover:border-neutral-500'
                              : 'border-[#27272a] bg-[#121212]/70 hover:border-neutral-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[11.5px]">
                              {item.version && (
                                <span className="rounded border border-[#27272a] bg-[#09090b] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                                  {item.version}
                                </span>
                              )}
                              <span className="font-mono text-neutral-400">
                                {item.dateLabel}
                              </span>
                              <span aria-hidden="true" className="text-neutral-600">
                                ·
                              </span>
                              <span className="text-neutral-500">{item.tag}</span>
                            </div>

                            {isUnread && <span className="h-2 w-2 rounded-full bg-white" />}
                          </div>

                          <h3 className="mt-2.5 font-display text-[14.5px] font-semibold leading-snug text-white">
                            {item.version ? `${item.version} · ${item.title}` : item.title}
                          </h3>
                          <p className="mt-1.5 text-[13px] leading-relaxed text-neutral-400">
                            {item.description}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Drawer Footer: Idea / Bug Feedback Button -> Support Ticket */}
              <div className="border-t border-[#27272a] bg-[#09090b] px-5 py-3.5">
                <button
                  type="button"
                  onClick={handleOpenIdeaOrBug}
                  className="group flex w-full items-center justify-between gap-2 rounded-xl border border-[#27272a] bg-[#121212] px-4 py-2.5 text-left text-[13px] font-medium text-neutral-200 transition-colors hover:border-neutral-500 hover:bg-[#18181b] hover:text-white"
                >
                  <span className="inline-flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-neutral-400 transition-colors group-hover:text-white" />
                    <span>{copy.topbar.ideaBugBtn}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-neutral-500 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Support Ticket Modal (Bug / Idea / Question -> support_tickets) */}
      <AnimatePresence>
        {ticketModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={copy.topbar.ticketTitle}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setTicketModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[480px] rounded-2xl border border-[#27272a] bg-[#121212] p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#27272a] pb-3.5">
                <div>
                  <h2 className="font-display text-[17px] font-bold text-white">
                    {copy.topbar.ticketTitle}
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-neutral-400">
                    {copy.topbar.ticketSubtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTicketModalOpen(false)}
                  aria-label={copy.topbar.ticketCancel}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272a] bg-[#09090b] text-neutral-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={(e) => void handleSubmitTicket(e)} className="mt-4 space-y-3.5">
                <div>
                  <label className="text-[12px] text-neutral-400">{copy.topbar.ticketTypeLabel}</label>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl border border-[#27272a] bg-[#09090b] p-1">
                    {(
                      [
                        { id: 'bug', label: copy.topbar.ticketCatBug },
                        { id: 'idea', label: copy.topbar.ticketCatIdea },
                        { id: 'question', label: copy.topbar.ticketCatQuestion },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setTicketCategory(cat.id)}
                        className={`rounded-lg py-1.5 text-[12.5px] font-medium transition-colors ${
                          ticketCategory === cat.id
                            ? 'bg-white text-black'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[12px] text-neutral-400">{copy.topbar.ticketSubjectLabel}</label>
                  <input
                    type="text"
                    required
                    value={ticketSubject}
                    onChange={(e) => setTicketSubject(e.target.value)}
                    placeholder={copy.topbar.ticketSubjectPlaceholder}
                    className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[12px] text-neutral-400">{copy.topbar.ticketDetailsLabel}</label>
                  <textarea
                    required
                    rows={4}
                    value={ticketMessage}
                    onChange={(e) => setTicketMessage(e.target.value)}
                    placeholder={copy.topbar.ticketDetailsPlaceholder}
                    className="mt-1 w-full resize-none rounded-xl border border-[#27272a] bg-[#09090b] p-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />
                </div>

                {ticketError && (
                  <p className="text-[12.5px] text-rose-400">{ticketError}</p>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setTicketModalOpen(false)}
                    className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-[#27272a] bg-[#09090b] px-4 text-[13px] font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
                  >
                    {copy.topbar.ticketCancel}
                  </button>
                  <button
                    type="submit"
                    disabled={ticketSubmitting}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {ticketSubmitting ? copy.topbar.ticketSending : copy.topbar.ticketSubmit}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
