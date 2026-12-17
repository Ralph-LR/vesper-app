import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  BadgeCheck,
  Code2,
  Crown,
  ExternalLink,
  Hash,
  ImagePlus,
  Link2,
  Loader2,
  MapPin,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  ChatCompanyCard,
  PlatformUser,
  RealtimeChatMessage,
  SupportAttachment,
  UserProfile,
} from '../types';
import {
  GENERAL_ROOM_ID,
  normalizeTelegramUrl,
  readFileAsDataUrl,
  safeHref,
  safeMediaUrl,
  uploadMediaOrFallback,
} from '../lib/supabase';
import { TelegramLogo } from './BrandIcons';
import { VesperProBadge } from './VesperProBadge';

export type ChatTarget =
  | { type: 'support' }
  | { type: 'general' }
  | { type: 'dm'; username: string };

interface ChatsViewProps {
  initialTarget?: ChatTarget;
  initialDraft?: string;
  onConsumeInitialDraft?: () => void;
  platformUsers: PlatformUser[];
  roomMessages: Record<string, RealtimeChatMessage[]>;
  profile: UserProfile;
  onSendRoomMessage: (params: {
    roomId: string;
    content: string;
    attachments?: SupportAttachment[];
    companyCard?: ChatCompanyCard;
  }) => Promise<{ error?: string }>;
  onNotify: (message: string) => void;
}

const MAX_SCREENSHOT_BYTES = 4 * 1024 * 1024;
const URL_SPLIT_RE = /(https?:\/\/[^\s<>"']+)/gi;

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'VX'
  );
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatDateBadge(iso: string): string {
  try {
    const date = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Сегодня';
    if (date.toDateString() === yesterday.toDateString()) return 'Вчера';

    return date.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
    });
  } catch {
    return '';
  }
}

function formatLinkDisplay(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    return `${parsed.hostname}${path}`.slice(0, 48);
  } catch {
    return rawUrl.replace(/^https?:\/\//i, '').slice(0, 48);
  }
}

function renderMessageText(text: string): React.ReactNode {
  const parts = text.split(URL_SPLIT_RE);
  if (parts.length <= 1) return text;

  return parts.map((part, idx) => {
    if (/^https?:\/\//i.test(part)) {
      const cleanHref = safeHref(part);
      if (cleanHref) {
        return (
          <a
            key={idx}
            href={cleanHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 text-sky-300 underline decoration-sky-400/40 underline-offset-2 transition-colors hover:text-sky-200"
          >
            <span className="break-all">{part}</span>
            <ExternalLink className="inline h-3 w-3 shrink-0" />
          </a>
        );
      }
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const ChatsView: React.FC<ChatsViewProps> = ({
  initialTarget,
  initialDraft,
  onConsumeInitialDraft,
  platformUsers,
  roomMessages,
  profile,
  onSendRoomMessage,
  onNotify,
}) => {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<SupportAttachment[]>([]);
  const [linkComposerOpen, setLinkComposerOpen] = useState(false);
  const [projectUrlInput, setProjectUrlInput] = useState('');
  const [projectTitleInput, setProjectTitleInput] = useState('');
  const [membersOpen, setMembersOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<PlatformUser | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; name: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);

  const messages = useMemo(
    () => roomMessages[GENERAL_ROOM_ID] ?? [],
    [roomMessages]
  );

  // Merge current profile into known users map so clicks always resolve up-to-date details
  const usersMap = useMemo(() => {
    const byId = new Map<string, PlatformUser>();
    const byUsername = new Map<string, PlatformUser>();

    platformUsers.forEach((u) => {
      byId.set(u.id, u);
      if (u.username) {
        byUsername.set(u.username.toLowerCase(), u);
      }
    });

    const selfEntry: PlatformUser = {
      id: profile.id,
      username: profile.username,
      name: profile.name,
      role: profile.senderRole || 'Веб-разработчик',
      city: profile.city || 'Россия',
      level: byId.get(profile.id)?.level ?? 1,
      rankTitle: byId.get(profile.id)?.rankTitle ?? 'Участник',
      casesCount: byId.get(profile.id)?.casesCount ?? 0,
      bio: profile.bio ?? '',
      skills: byId.get(profile.id)?.skills ?? ['Лендинги', 'Редизайн'],
      avatarUrl: profile.avatarUrl,
      bannerUrl: profile.bannerUrl,
      badges: profile.badges,
      accountRole: profile.accountRole,
      isAdmin: profile.isAdmin,
      isPro: profile.isPro,
      isVerified: profile.isVerified,
      customBadge: profile.customBadge,
      telegramUrl: profile.telegramUrl,
      portfolioUrl: profile.portfolioUrl,
      online: true,
    };
    byId.set(profile.id, selfEntry);
    if (profile.username) {
      byUsername.set(profile.username.toLowerCase(), selfEntry);
    }

    return { byId, byUsername, list: Array.from(byId.values()) };
  }, [platformUsers, profile]);

  // Consume optional initial draft / DM focus when navigated from another screen
  useEffect(() => {
    if (initialDraft && initialDraft.trim()) {
      setDraft(initialDraft);
      onConsumeInitialDraft?.();
      window.requestAnimationFrame(() => composerInputRef.current?.focus());
    }
  }, [initialDraft, onConsumeInitialDraft]);

  useEffect(() => {
    if (initialTarget?.type === 'dm' && initialTarget.username) {
      const targetUsername = initialTarget.username.replace(/^@/, '').toLowerCase();
      const found = usersMap.byUsername.get(targetUsername);
      if (found) {
        setSelectedUser(found);
      }
    }
  }, [initialTarget, usersMap.byUsername]);

  // Smooth scroll to bottom when new messages arrive
  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Escape closes mini-card or lightbox
  useEffect(() => {
    if (!selectedUser && !lightboxImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxImage) setLightboxImage(null);
        else if (selectedUser) setSelectedUser(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedUser, lightboxImage]);

  const handleResolveMessageUser = (msg: RealtimeChatMessage): PlatformUser => {
    const byId = usersMap.byId.get(msg.senderId);
    if (byId) return byId;
    const byName = msg.senderUsername
      ? usersMap.byUsername.get(msg.senderUsername.toLowerCase())
      : undefined;
    if (byName) return byName;

    return {
      id: msg.senderId,
      username: msg.senderUsername || 'member',
      name: msg.senderName || 'Участник VesperX',
      role: msg.senderRole || 'Веб-специалист',
      city: msg.senderCity || 'Россия',
      level: msg.senderLevel || 1,
      rankTitle: 'Участник',
      casesCount: 0,
      bio: '',
      skills: [],
      avatarUrl: msg.senderAvatarUrl,
      online: false,
    };
  };

  const handlePickScreenshots = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingImage(true);
    try {
      const nextItems: SupportAttachment[] = [];
      for (const file of Array.from(files).slice(0, 4)) {
        if (!file.type.startsWith('image/')) {
          onNotify('Можно прикреплять только скриншоты (PNG, JPG, WebP, GIF)');
          continue;
        }
        if (file.size > MAX_SCREENSHOT_BYTES) {
          onNotify(`Файл «${file.name}» больше 4 МБ`);
          continue;
        }

        let mediaUrl: string;
        try {
          mediaUrl = await uploadMediaOrFallback(
            file,
            `chat/${profile.id}`,
            file.name,
            MAX_SCREENSHOT_BYTES
          );
        } catch {
          mediaUrl = await readFileAsDataUrl(file);
        }

        nextItems.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name || 'Скриншот.png',
          sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} КБ`,
          mimeType: file.type || 'image/png',
          isImage: true,
          dataUrl: mediaUrl,
        });
      }

      if (nextItems.length > 0) {
        setPendingAttachments((prev) => [...prev, ...nextItems].slice(0, 6));
      }
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAddProjectLink = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = safeHref(projectUrlInput.trim());
    if (!cleaned) {
      onNotify('Введите корректную ссылку на проект (например, https://example.ru)');
      return;
    }

    const label = projectTitleInput.trim() || formatLinkDisplay(cleaned);
    setPendingAttachments((prev) => [
      ...prev.slice(0, 5),
      {
        id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: label,
        sizeLabel: 'Проект',
        mimeType: 'text/uri-list',
        isImage: false,
        dataUrl: cleaned,
      },
    ]);
    setProjectUrlInput('');
    setProjectTitleInput('');
    setLinkComposerOpen(false);
  };

  const handleSend = async () => {
    const cleanText = draft.trim();
    if ((!cleanText && pendingAttachments.length === 0) || sending || uploadingImage) {
      return;
    }

    setSending(true);
    const res = await onSendRoomMessage({
      roomId: GENERAL_ROOM_ID,
      content: cleanText,
      attachments: pendingAttachments.length > 0 ? pendingAttachments : undefined,
    });
    setSending(false);

    if (res.error) {
      onNotify(res.error);
      return;
    }

    setDraft('');
    setPendingAttachments([]);
    setLinkComposerOpen(false);
    window.requestAnimationFrame(() => composerInputRef.current?.focus());
  };

  const selectedUserTelegramHref = selectedUser
    ? normalizeTelegramUrl(selectedUser.telegramUrl)
    : undefined;
  const selectedUserPortfolioHref = selectedUser
    ? safeHref(selectedUser.portfolioUrl)
    : undefined;

  return (
    <div className="mx-auto max-w-[1160px] px-4 pb-24 pt-5 sm:px-6 md:pb-10 lg:px-8">
      <div className="flex h-[calc(100vh-146px)] min-h-[540px] max-h-[820px] overflow-hidden rounded-2xl border border-[#27272a] bg-[#09090b]/95 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl">
        {/* MAIN COMMUNITY CHAT AREA */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Header */}
          <header className="flex items-center justify-between gap-3 border-b border-[#27272a] bg-[#121212]/90 px-4 py-3.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#27272a] bg-[#09090b] text-white">
                <Hash className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate font-display text-[15.5px] font-bold text-white sm:text-[16.5px]">
                    Общий чат комьюнити
                  </h1>
                  <span className="hidden items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-300 sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Live
                  </span>
                </div>
                <p className="truncate text-[12px] text-neutral-400">
                  Делитесь скриншотами, ссылками на проекты и опытом · клик по участнику открывает профиль
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMembersOpen((prev) => !prev)}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-medium transition-colors ${
                membersOpen
                  ? 'border-white/30 bg-white text-black'
                  : 'border-[#27272a] bg-[#09090b] text-neutral-300 hover:border-neutral-500 hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Участники</span>
              <span className="font-mono text-[11.5px] opacity-80">
                {usersMap.list.length}
              </span>
            </button>
          </header>

          {/* Message Feed */}
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#27272a] bg-[#121212] text-neutral-300">
                  <Sparkles className="h-5 w-5" />
                </div>
                <p className="mt-3 font-display text-[15.5px] font-semibold text-white">
                  Общий чат комьюнити VesperX
                </p>
                <p className="mt-1 max-w-sm text-[13px] text-neutral-400">
                  Напишите первое сообщение, прикрепите скриншот или поделитесь ссылкой на свой проект.
                </p>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const isOwn =
                  msg.isCurrentUser || msg.senderId === profile.id;
                const author = handleResolveMessageUser(msg);
                const prevMsg = idx > 0 ? messages[idx - 1] : null;
                const currentDay = formatDateBadge(msg.createdAt);
                const prevDay = prevMsg ? formatDateBadge(prevMsg.createdAt) : '';
                const showDateSeparator = Boolean(currentDay && currentDay !== prevDay);
                const isGroupedWithPrev =
                  !showDateSeparator &&
                  prevMsg?.senderId === msg.senderId &&
                  new Date(msg.createdAt).getTime() -
                    new Date(prevMsg.createdAt).getTime() <
                    4 * 60 * 1000;

                const images = (msg.attachments ?? []).filter(
                  (a) => a.isImage && safeMediaUrl(a.dataUrl)
                );
                const projectLinks = (msg.attachments ?? []).filter(
                  (a) => !a.isImage && safeHref(a.dataUrl)
                );

                return (
                  <React.Fragment key={msg.id}>
                    {showDateSeparator && (
                      <div className="my-2 flex items-center justify-center">
                        <span className="rounded-lg border border-[#27272a] bg-[#121212] px-3 py-0.5 text-[11px] font-medium text-neutral-400">
                          {currentDay}
                        </span>
                      </div>
                    )}

                    <div
                      className={`group flex items-end gap-2.5 ${
                        isOwn ? 'justify-end' : 'justify-start'
                      } ${isGroupedWithPrev ? 'mt-1' : 'mt-3'}`}
                    >
                      {!isOwn && (
                        <div className="w-8 shrink-0">
                          {!isGroupedWithPrev && (
                            <button
                              type="button"
                              onClick={() => setSelectedUser(author)}
                              title={`Открыть карточку ${author.name}`}
                              className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-[#27272a] bg-[#121212] text-[11px] font-bold text-white transition-transform hover:scale-105 hover:border-white/40"
                            >
                              {author.avatarUrl ? (
                                <img
                                  src={author.avatarUrl}
                                  alt={author.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                getInitials(author.name)
                              )}
                            </button>
                          )}
                        </div>
                      )}

                      <div
                        className={`flex max-w-[82%] flex-col sm:max-w-[70%] ${
                          isOwn ? 'items-end' : 'items-start'
                        }`}
                      >
                        {!isOwn && !isGroupedWithPrev && (
                          <div className="mb-1 flex flex-wrap items-center gap-1.5 px-1">
                            <button
                              type="button"
                              onClick={() => setSelectedUser(author)}
                              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-white transition-colors hover:text-sky-300"
                            >
                              <span>{author.name}</span>
                              {(author.isVerified ?? author.badges?.includes('verified')) && (
                                <BadgeCheck className="h-3.5 w-3.5 text-sky-400" />
                              )}
                            </button>
                            {author.isPro && <VesperProBadge size="xs" />}
                            {author.customBadge && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-neutral-200">
                                {author.customBadge}
                              </span>
                            )}
                            <span className="text-[11px] text-neutral-500">
                              {author.role}
                            </span>
                          </div>
                        )}

                        <div
                          className={`rounded-2xl border px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                            isOwn
                              ? 'rounded-br-md border-white/15 bg-[#1d1d22] text-white'
                              : 'rounded-bl-md border-[#27272a] bg-[#121212] text-neutral-100'
                          }`}
                        >
                          {/* Text */}
                          {msg.content && (
                            <p className="whitespace-pre-wrap break-words">
                              {renderMessageText(msg.content)}
                            </p>
                          )}

                          {/* Screenshots */}
                          {images.length > 0 && (
                            <div
                              className={`${
                                msg.content ? 'mt-2.5' : ''
                              } grid gap-2 ${
                                images.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                              }`}
                            >
                              {images.map((img) => {
                                const src = safeMediaUrl(img.dataUrl)!;
                                return (
                                  <button
                                    key={img.id}
                                    type="button"
                                    onClick={() =>
                                      setLightboxImage({ url: src, name: img.name })
                                    }
                                    className="group/img relative overflow-hidden rounded-xl border border-[#27272a] bg-[#09090b]"
                                  >
                                    <img
                                      src={src}
                                      alt={img.name}
                                      className="max-h-64 w-full object-cover transition-transform duration-200 group-hover/img:scale-[1.02]"
                                    />
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* Attached Project Links */}
                          {projectLinks.length > 0 && (
                            <div
                              className={`${
                                msg.content || images.length > 0 ? 'mt-2.5' : ''
                              } space-y-1.5`}
                            >
                              {projectLinks.map((link) => {
                                const href = safeHref(link.dataUrl)!;
                                return (
                                  <a
                                    key={link.id}
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-between gap-3 rounded-xl border border-[#27272a] bg-[#09090b] px-3 py-2 text-left transition-colors hover:border-white/25 hover:bg-black"
                                  >
                                    <div className="flex min-w-0 items-center gap-2.5">
                                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-sky-300">
                                        <Link2 className="h-4 w-4" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="truncate text-[12.5px] font-semibold text-white">
                                          {link.name}
                                        </p>
                                        <p className="truncate font-mono text-[11px] text-neutral-400">
                                          {formatLinkDisplay(href)}
                                        </p>
                                      </div>
                                    </div>
                                    <ArrowUpRight className="h-4 w-4 shrink-0 text-neutral-400" />
                                  </a>
                                );
                              })}
                            </div>
                          )}

                          <div className="mt-1 flex items-center justify-end">
                            <span className="font-mono text-[10.5px] text-neutral-500">
                              {formatTime(msg.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </React.Fragment>
                );
              })
            )}
            <div ref={feedEndRef} />
          </div>

          {/* Composer Area */}
          <div className="border-t border-[#27272a] bg-[#121212]/90 p-3 sm:px-4 sm:py-3.5">
            {/* Inline Project Link Form */}
            <AnimatePresence>
              {linkComposerOpen && (
                <motion.form
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.14 }}
                  onSubmit={handleAddProjectLink}
                  className="mb-3 rounded-xl border border-[#27272a] bg-[#09090b] p-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-neutral-200">
                      <Link2 className="h-3.5 w-3.5 text-sky-400" />
                      Прикрепить ссылку на проект
                    </span>
                    <button
                      type="button"
                      onClick={() => setLinkComposerOpen(false)}
                      aria-label="Закрыть форму ссылки"
                      className="text-neutral-500 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1.2fr_1fr_auto]">
                    <input
                      type="text"
                      autoFocus
                      value={projectUrlInput}
                      onChange={(e) => setProjectUrlInput(e.target.value)}
                      placeholder="https://my-project.ru"
                      className="h-9 rounded-lg border border-[#27272a] bg-[#121212] px-3 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={projectTitleInput}
                      onChange={(e) => setProjectTitleInput(e.target.value)}
                      placeholder="Название (необязательно)"
                      className="h-9 rounded-lg border border-[#27272a] bg-[#121212] px-3 text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="h-9 rounded-lg bg-white px-3.5 text-[12.5px] font-semibold text-black transition-colors hover:bg-neutral-200"
                    >
                      Добавить
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Pending Attachments Preview Strip */}
            {pendingAttachments.length > 0 && (
              <div className="mb-2.5 flex flex-wrap items-center gap-2">
                {pendingAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="group relative flex items-center gap-2 rounded-xl border border-[#27272a] bg-[#09090b] p-1.5 pr-2.5"
                  >
                    {att.isImage && att.dataUrl ? (
                      <img
                        src={att.dataUrl}
                        alt={att.name}
                        className="h-10 w-10 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.05] text-sky-300">
                        <Link2 className="h-4 w-4" />
                      </div>
                    )}
                    <div className="max-w-[160px] min-w-0">
                      <p className="truncate text-[12px] font-medium text-white">
                        {att.name}
                      </p>
                      <p className="truncate font-mono text-[10.5px] text-neutral-500">
                        {att.sizeLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingAttachments((prev) =>
                          prev.filter((item) => item.id !== att.id)
                        )
                      }
                      aria-label="Убрать вложение"
                      className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.08] text-neutral-400 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Hidden File Input for Screenshots */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.gif"
              multiple
              className="hidden"
              onChange={(e) => {
                void handlePickScreenshots(e.target.files);
                e.target.value = '';
              }}
            />

            {/* Main Input Row */}
            <div className="flex items-end gap-2">
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  title="Прикрепить скриншот"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[12.5px] font-medium text-neutral-300 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
                >
                  {uploadingImage ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ImagePlus className="h-4 w-4" />
                  )}
                  <span className="hidden sm:inline">Скриншот</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLinkComposerOpen((prev) => !prev)}
                  title="Прикрепить ссылку на проект"
                  className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-medium transition-colors ${
                    linkComposerOpen
                      ? 'border-white/30 bg-white text-black'
                      : 'border-[#27272a] bg-[#09090b] text-neutral-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <Link2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Проект</span>
                </button>
              </div>

              <textarea
                ref={composerInputRef}
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="Написать в общий чат..."
                className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
              />

              <button
                type="button"
                disabled={
                  sending ||
                  uploadingImage ||
                  (!draft.trim() && pendingAttachments.length === 0)
                }
                onClick={() => void handleSend()}
                aria-label="Отправить сообщение"
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">Отправить</span>
              </button>
            </div>
          </div>
        </div>

        {/* TOGGLEABLE PARTICIPANTS SIDEBAR */}
        {membersOpen && (
          <aside className="hidden w-64 shrink-0 flex-col border-l border-[#27272a] bg-[#121212]/90 md:flex">
            <div className="flex items-center justify-between border-b border-[#27272a] px-4 py-3.5">
              <p className="text-[12.5px] font-semibold text-white">
                Участники ({usersMap.list.length})
              </p>
              <button
                type="button"
                onClick={() => setMembersOpen(false)}
                aria-label="Скрыть список участников"
                className="text-neutral-500 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
              {usersMap.list.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSelectedUser(member)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/[0.06]"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#27272a] bg-[#09090b] text-[11px] font-bold text-white">
                    {member.avatarUrl ? (
                      <img
                        src={member.avatarUrl}
                        alt={member.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      getInitials(member.name)
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="truncate text-[12.5px] font-medium text-white">
                        {member.name}
                      </span>
                      {(member.isVerified ?? member.badges?.includes('verified')) && (
                        <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                      )}
                    </div>
                    <p className="truncate text-[11px] text-neutral-500">
                      {member.role} · {member.city}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </aside>
        )}
      </div>

      {/* DISCORD-STYLE COMPACT PARTICIPANT MINI-CARD MODAL */}
      <AnimatePresence>
        {selectedUser && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Профиль ${selectedUser.name}`}
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setSelectedUser(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[340px] overflow-hidden rounded-2xl border border-[#27272a] bg-[#121212] shadow-[0_28px_80px_rgba(0,0,0,0.9)]"
            >
              {/* Mini Banner */}
              <div className="relative h-20 w-full overflow-hidden bg-gradient-to-br from-white/[0.12] via-[#18181b] to-[#09090b]">
                {selectedUser.bannerUrl && (
                  <img
                    src={selectedUser.bannerUrl}
                    alt="Баннер участника"
                    className="h-full w-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#121212] via-transparent to-transparent" />
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  aria-label="Закрыть карточку"
                  className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/65 text-neutral-300 backdrop-blur-md transition-colors hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Avatar + Badges */}
              <div className="relative -mt-9 px-5 pb-5">
                <div className="flex items-end justify-between gap-2">
                  <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-4 border-[#121212] bg-[#09090b] font-display text-[17px] font-bold text-white shadow-lg">
                    {selectedUser.avatarUrl ? (
                      <img
                        src={selectedUser.avatarUrl}
                        alt={selectedUser.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      getInitials(selectedUser.name)
                    )}
                  </div>
                  <span className="mb-1 rounded-md border border-[#27272a] bg-[#09090b] px-2 py-0.5 font-mono text-[10.5px] text-neutral-300">
                    Ур. {selectedUser.level}
                  </span>
                </div>

                {/* Name & @username */}
                <div className="mt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="font-display text-[17px] font-bold text-white">
                      {selectedUser.name}
                    </h2>
                    {(selectedUser.isVerified ??
                      selectedUser.badges?.includes('verified')) && (
                      <BadgeCheck className="h-4 w-4 text-sky-400" />
                    )}
                    {selectedUser.isPro && <VesperProBadge size="xs" />}
                    {selectedUser.customBadge && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-neutral-100">
                        {selectedUser.customBadge === 'Основатель' ? (
                          <Crown className="h-2.5 w-2.5" />
                        ) : (
                          <Code2 className="h-2.5 w-2.5" />
                        )}
                        {selectedUser.customBadge}
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-[12px] text-neutral-400">
                    @{selectedUser.username}
                  </p>
                </div>

                {/* Niche + City Box */}
                <div className="mt-3.5 space-y-2 rounded-xl border border-[#27272a] bg-[#09090b] p-3 text-[12.5px]">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-neutral-500">Ниша</span>
                    <span className="text-right font-medium text-neutral-100">
                      {selectedUser.role || 'Веб-разработка'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#27272a]/70 pt-2">
                    <span className="text-neutral-500">Город</span>
                    <span className="inline-flex items-center gap-1 font-medium text-neutral-200">
                      <MapPin className="h-3 w-3 text-neutral-400" />
                      {selectedUser.city || 'Россия'}
                    </span>
                  </div>
                  {selectedUser.bio && (
                    <p className="border-t border-[#27272a]/70 pt-2 text-[12px] leading-relaxed text-neutral-400">
                      {selectedUser.bio}
                    </p>
                  )}
                </div>

                {/* Actions: Telegram CTA + Optional Portfolio */}
                <div className="mt-4 flex flex-col gap-2">
                  {selectedUserTelegramHref ? (
                    <a
                      href={selectedUserTelegramHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#0088cc]/35 bg-[#0088cc]/20 px-4 text-[13px] font-semibold text-[#38bdf8] transition-colors hover:bg-[#0088cc]/30"
                    >
                      <TelegramLogo className="h-4 w-4 shrink-0 text-[#38bdf8]" />
                      <span>Написать в Telegram</span>
                    </a>
                  ) : (
                    <div className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#27272a] bg-[#09090b] px-4 text-[12.5px] text-neutral-500">
                      <TelegramLogo className="h-4 w-4 shrink-0 opacity-50" />
                      <span>Telegram не указан в профиле</span>
                    </div>
                  )}

                  {selectedUserPortfolioHref && (
                    <a
                      href={selectedUserPortfolioHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[12px] font-medium text-neutral-300 transition-colors hover:border-white/25 hover:text-white"
                    >
                      <span>Портфолио</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SCREENSHOT LIGHTBOX */}
      <AnimatePresence>
        {lightboxImage && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lightboxImage.name}
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 z-[130] flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Закрыть просмотр"
              className="fixed right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#121212] text-neutral-300 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.name}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[88vh] max-w-[92vw] rounded-2xl border border-[#27272a] object-contain shadow-2xl"
            />
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
