import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Headphones,
  ImagePlus,
  Loader2,
  Paperclip,
  Pin,
  Search,
  Send,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CommunityMessage,
  DirectMessage,
  PlatformUser,
  SupportAttachment,
  SupportMessage,
  UserProfile,
} from '../types';
import { searchPlatformUsers } from '../data/community';

export type ChatTarget =
  | { type: 'support' }
  | { type: 'community' }
  | { type: 'dm'; username: string };

interface ChatsViewProps {
  initialTarget: ChatTarget;
  initialDraft?: string;
  onConsumeInitialDraft?: () => void;
  platformUsers: PlatformUser[];
  friendUsernames: string[];
  supportMessages: SupportMessage[];
  communityMessages: CommunityMessage[];
  directThreads: Record<string, DirectMessage[]>;
  profile: UserProfile;
  userLevel: number;
  onAppendSupportMessage: (msg: SupportMessage) => void;
  onClearSupportMessages: () => void;
  onAppendCommunityMessage: (msg: CommunityMessage) => void;
  onAppendDirectMessage: (peerUsername: string, msg: DirectMessage) => void;
  onToggleFriend: (username: string) => void;
  onOpenUserProfile: (username: string) => void;
  onNotify: (message: string) => void;
}

const MAX_FILE_BYTES = 3 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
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

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export const ChatsView: React.FC<ChatsViewProps> = ({
  initialTarget,
  initialDraft,
  onConsumeInitialDraft,
  platformUsers,
  friendUsernames,
  supportMessages,
  communityMessages,
  directThreads,
  profile,
  userLevel,
  onAppendSupportMessage,
  onClearSupportMessages,
  onAppendCommunityMessage,
  onAppendDirectMessage,
  onToggleFriend,
  onOpenUserProfile,
  onNotify,
}) => {
  const [activeTarget, setActiveTarget] = useState<ChatTarget>(initialTarget);
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<SupportAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveTarget(initialTarget);
    setErrorMsg(null);
  }, [initialTarget]);

  useEffect(() => {
    if (initialDraft && initialDraft.trim()) {
      setDraft(initialDraft);
      onConsumeInitialDraft?.();
    }
  }, [initialDraft, onConsumeInitialDraft]);

  const userMap = useMemo(() => {
    const map = new Map<string, PlatformUser>();
    platformUsers.forEach((u) => map.set(u.username, u));
    return map;
  }, [platformUsers]);

  const activeDmUser =
    activeTarget.type === 'dm' ? userMap.get(activeTarget.username) ?? null : null;

  const activeDmMessages =
    activeTarget.type === 'dm' ? directThreads[activeTarget.username] ?? [] : [];

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [
    activeTarget,
    supportMessages.length,
    communityMessages.length,
    activeDmMessages.length,
    sending,
  ]);

  // Direct conversations list: friends + anyone with message history + currently opened DM
  const dmDialogUsers = useMemo(() => {
    const usernameSet = new Set<string>([
      ...friendUsernames,
      ...Object.keys(directThreads),
      ...(activeTarget.type === 'dm' ? [activeTarget.username] : []),
    ]);

    return Array.from(usernameSet)
      .map((username) => userMap.get(username))
      .filter((u): u is PlatformUser => Boolean(u))
      .sort((a, b) => {
        const aMsgs = directThreads[a.username] ?? [];
        const bMsgs = directThreads[b.username] ?? [];
        const aTime = aMsgs.length > 0 ? new Date(aMsgs[aMsgs.length - 1].createdAt).getTime() : 0;
        const bTime = bMsgs.length > 0 ? new Date(bMsgs[bMsgs.length - 1].createdAt).getTime() : 0;
        return bTime - aTime;
      });
  }, [friendUsernames, directThreads, activeTarget, userMap]);

  const trimmedSidebarQuery = sidebarQuery.trim();
  const searchedPeople = useMemo(
    () => (trimmedSidebarQuery ? searchPlatformUsers(platformUsers, trimmedSidebarQuery) : []),
    [platformUsers, trimmedSidebarQuery]
  );

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList).slice(0, 4 - pendingAttachments.length);
    if (files.length === 0) {
      onNotify('Можно прикрепить не более 4 файлов к одному сообщению');
      return;
    }

    const loaded: SupportAttachment[] = [];

    for (const file of files) {
      if (file.size > MAX_FILE_BYTES) {
        onNotify(`Файл «${file.name}» больше 3 МБ — выберите файл меньшего размера`);
        continue;
      }

      const isImage = file.type.startsWith('image/');
      let dataUrl: string | undefined;

      try {
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(new Error('read_error'));
          reader.readAsDataURL(file);
        });
      } catch {
        dataUrl = undefined;
      }

      loaded.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        sizeLabel: formatBytes(file.size),
        mimeType: file.type || 'application/octet-stream',
        isImage,
        dataUrl,
      });
    }

    if (loaded.length > 0) {
      setPendingAttachments((prev) => [...prev, ...loaded].slice(0, 4));
    }
  };

  const handleSend = async () => {
    const textToSend = draft.trim();
    const attachmentsToSend = pendingAttachments;
    if ((!textToSend && attachmentsToSend.length === 0) || sending) return;

    if (activeTarget.type === 'community') {
      onAppendCommunityMessage({
        id: `com-u-${Date.now()}`,
        authorUsername: profile.username,
        authorName: profile.name,
        authorRole: profile.senderRole,
        authorCity: profile.city,
        authorLevel: userLevel,
        isCurrentUser: true,
        text: textToSend,
        createdAt: new Date().toISOString(),
        attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
      });
      setDraft('');
      setPendingAttachments([]);
      return;
    }

    if (activeTarget.type === 'dm') {
      onAppendDirectMessage(activeTarget.username, {
        id: `dm-u-${Date.now()}`,
        senderUsername: profile.username,
        text: textToSend,
        createdAt: new Date().toISOString(),
        attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
      });
      setDraft('');
      setPendingAttachments([]);
      return;
    }

    // Support thread (live Gemini backend)
    const userMsg: SupportMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: textToSend,
      createdAt: new Date().toISOString(),
      attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
    };

    onAppendSupportMessage(userMsg);
    setDraft('');
    setPendingAttachments([]);
    setErrorMsg(null);
    setSending(true);

    try {
      const response = await fetch('/api/ai/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          attachments: attachmentsToSend,
          history: supportMessages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          userName: profile.name.trim().split(/\s+/)[0] || 'Пользователь',
        }),
      });

      const data = (await response.json()) as { reply?: string; error?: string };

      if (!response.ok || !data.reply) {
        throw new Error(data.error || 'Не удалось получить ответ от поддержки.');
      }

      onAppendSupportMessage({
        id: `msg-s-${Date.now()}`,
        role: 'support',
        text: data.reply,
        createdAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Ошибка соединения с сервером.';
      setErrorMsg(message);
    } finally {
      setSending(false);
    }
  };

  const renderAttachments = (attachments: SupportAttachment[], isSelf: boolean) => (
    <div className="mb-2.5 flex flex-wrap gap-2">
      {attachments.map((att) =>
        att.isImage && att.dataUrl ? (
          <button
            key={att.id}
            type="button"
            onClick={() => setLightboxSrc(att.dataUrl!)}
            className="group relative overflow-hidden rounded-xl border border-white/15 bg-black/30"
          >
            <img
              src={att.dataUrl}
              alt={att.name}
              className="h-28 w-40 object-cover transition-transform duration-200 group-hover:scale-105"
            />
            <span className="absolute bottom-1 left-1 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] text-white backdrop-blur-sm">
              {att.name}
            </span>
          </button>
        ) : (
          <div
            key={att.id}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[12px] ${
              isSelf
                ? 'border-black/15 bg-black/[0.07] text-black'
                : 'border-white/[0.08] bg-black/40 text-neutral-200'
            }`}
          >
            <FileText className="h-4 w-4 shrink-0 opacity-75" />
            <div className="min-w-0">
              <p className="max-w-[160px] truncate font-medium">{att.name}</p>
              <p className="text-[10.5px] opacity-70">{att.sizeLabel}</p>
            </div>
            {att.dataUrl && (
              <a
                href={att.dataUrl}
                download={att.name}
                aria-label={`Скачать ${att.name}`}
                className="ml-1 rounded-md p-1 hover:bg-black/10"
              >
                <Download className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )
      )}
    </div>
  );

  const lastSupportMsg = supportMessages[supportMessages.length - 1];
  const lastCommunityMsg = communityMessages[communityMessages.length - 1];

  return (
    <div className="mx-auto max-w-[1240px] px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      {/* Telegram Web Two-Column Messenger Shell */}
      <div className="vesper-glass grid h-[calc(100vh-148px)] min-h-[600px] grid-cols-1 overflow-hidden rounded-3xl lg:grid-cols-[330px_minmax(0,1fr)]">
        {/* LEFT COLUMN: Search by @username + Pinned Channels + Personal Dialogs */}
        <aside className="flex flex-col border-b border-white/[0.06] bg-black/25 lg:border-b-0 lg:border-r lg:border-white/[0.06]">
          <div className="border-b border-white/[0.06] p-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                type="text"
                value={sidebarQuery}
                onChange={(e) => setSidebarQuery(e.target.value)}
                placeholder="Поиск людей по @username..."
                aria-label="Поиск людей по username"
                className="h-9.5 w-full rounded-xl border border-white/[0.06] bg-white/[0.04] pl-9 pr-8 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/[0.18] focus:bg-white/[0.06] focus:outline-none"
              />
              {sidebarQuery && (
                <button
                  type="button"
                  onClick={() => setSidebarQuery('')}
                  aria-label="Очистить поиск"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {trimmedSidebarQuery ? (
              <div>
                <p className="px-2.5 py-1.5 text-[11px] font-medium text-neutral-500">
                  Люди в Vesper ({searchedPeople.length})
                </p>
                {searchedPeople.length === 0 ? (
                  <p className="px-2.5 py-4 text-[12.5px] text-neutral-500">
                    Пользователь «{trimmedSidebarQuery}» не найден. Попробуйте @alina_ui, @max_dev или @egor_studio.
                  </p>
                ) : (
                  searchedPeople.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => {
                        setActiveTarget({ type: 'dm', username: person.username });
                        setSidebarQuery('');
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-white/[0.06]"
                    >
                      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05] font-display text-[12px] font-semibold text-white">
                        {getInitials(person.name)}
                        {person.online && (
                          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#070709]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium text-white">
                          {person.name}
                        </p>
                        <p className="truncate font-mono text-[11.5px] text-neutral-400">
                          @{person.username} · {person.city}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            ) : (
              <>
                <p className="px-2.5 pt-1 pb-1 text-[11px] font-medium text-neutral-500">
                  Закреплённые
                </p>

                {/* Pinned 1: Поддержка Vesper */}
                <button
                  type="button"
                  onClick={() => setActiveTarget({ type: 'support' })}
                  className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors ${
                    activeTarget.type === 'support'
                      ? 'bg-white/[0.09] text-white'
                      : 'text-neutral-300 hover:bg-white/[0.045]'
                  }`}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] text-white">
                    <Headphones className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13.5px] font-semibold text-white">
                        Поддержка Vesper
                      </span>
                      <Pin className="h-3 w-3 shrink-0 text-neutral-500" />
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-neutral-400">
                      {lastSupportMsg?.text || 'Личный чат со службой поддержки'}
                    </p>
                  </div>
                </button>

                {/* Pinned 2: Общий чат */}
                <button
                  type="button"
                  onClick={() => setActiveTarget({ type: 'community' })}
                  className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors ${
                    activeTarget.type === 'community'
                      ? 'bg-white/[0.09] text-white'
                      : 'text-neutral-300 hover:bg-white/[0.045]'
                  }`}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] text-white">
                    <Users className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13.5px] font-semibold text-white">
                        Общий чат
                      </span>
                      <Pin className="h-3 w-3 shrink-0 text-neutral-500" />
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-neutral-400">
                      {lastCommunityMsg
                        ? `${lastCommunityMsg.authorName.split(' ')[0]}: ${lastCommunityMsg.text}`
                        : 'Обсуждения участников Vesper'}
                    </p>
                  </div>
                </button>

                {/* Personal Dialogs with Friends */}
                <p className="px-2.5 pt-3 pb-1 text-[11px] font-medium text-neutral-500">
                  Личные переписки ({dmDialogUsers.length})
                </p>

                {dmDialogUsers.map((person) => {
                  const isActive =
                    activeTarget.type === 'dm' && activeTarget.username === person.username;
                  const thread = directThreads[person.username] ?? [];
                  const lastMsg = thread[thread.length - 1];
                  const isFriend = friendUsernames.includes(person.username);

                  return (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => setActiveTarget({ type: 'dm', username: person.username })}
                      className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'bg-white/[0.09] text-white'
                          : 'text-neutral-300 hover:bg-white/[0.045]'
                      }`}
                    >
                      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.05] font-display text-[12px] font-semibold text-white">
                        {getInitials(person.name)}
                        {person.online && (
                          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#070709]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13.5px] font-medium text-white">
                            {person.name}
                          </span>
                          <span className="shrink-0 font-mono text-[10.5px] text-neutral-500">
                            {lastMsg ? formatTime(lastMsg.createdAt) : isFriend ? 'друг' : ''}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[12px] text-neutral-400">
                          {lastMsg
                            ? lastMsg.text || 'Вложение'
                            : `@${person.username} · ${person.city}`}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </aside>

        {/* RIGHT COLUMN: Active Chat Window */}
        <section className="flex min-h-0 flex-col">
          {/* Active Chat Header */}
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] bg-white/[0.015] px-5 py-3.5">
            {activeTarget.type === 'support' && (
              <>
                <div className="flex items-center gap-3">
                  <div className="flex h-9.5 w-9.5 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05] text-white">
                    <Headphones className="h-4 w-4" />
                  </div>
                  <div>
                    <h1 className="font-display text-[15px] font-semibold text-white">
                      Поддержка Vesper
                    </h1>
                    <p className="text-[12px] text-neutral-400">
                      Личный диалог · принимает скриншоты и файлы
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClearSupportMessages();
                    setErrorMsg(null);
                    onNotify('История чата поддержки очищена');
                  }}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 text-[12px] font-medium text-neutral-300 transition-colors hover:border-white/[0.18] hover:bg-white/[0.09] hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Очистить
                </button>
              </>
            )}

            {activeTarget.type === 'community' && (
              <div className="flex items-center gap-3">
                <div className="flex h-9.5 w-9.5 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05] text-white">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <h1 className="font-display text-[15px] font-semibold text-white">
                    Общий чат Vesper
                  </h1>
                  <p className="text-[12px] text-neutral-400">
                    {platformUsers.length + 1} участников · обмен кейсами, макетами и разборами
                  </p>
                </div>
              </div>
            )}

            {activeTarget.type === 'dm' && activeDmUser && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenUserProfile(activeDmUser.username)}
                  className="group flex min-w-0 items-center gap-3 text-left"
                >
                  <div className="relative flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05] font-display text-[12px] font-semibold text-white">
                    {getInitials(activeDmUser.name)}
                    {activeDmUser.online && (
                      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#070709]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h1 className="truncate font-display text-[15px] font-semibold text-white group-hover:underline">
                      {activeDmUser.name}
                    </h1>
                    <p className="truncate font-mono text-[12px] text-neutral-400">
                      @{activeDmUser.username} · {activeDmUser.online ? 'в сети' : activeDmUser.city}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const isFriend = friendUsernames.includes(activeDmUser.username);
                      onToggleFriend(activeDmUser.username);
                      onNotify(
                        isFriend
                          ? `@${activeDmUser.username} удалён из друзей`
                          : `@${activeDmUser.username} добавлен в друзья`
                      );
                    }}
                    className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 text-[12px] font-medium text-neutral-200 transition-colors hover:border-white/[0.18] hover:bg-white/[0.09] hover:text-white"
                  >
                    {friendUsernames.includes(activeDmUser.username) ? (
                      <>
                        <UserCheck className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">В друзьях</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">В друзья</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenUserProfile(activeDmUser.username)}
                    className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 text-[12px] font-medium text-white transition-colors hover:border-white/[0.18] hover:bg-white/[0.09]"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span>Профиль</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Messages Stream */}
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
            {activeTarget.type === 'support' &&
              supportMessages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-[13.5px] leading-[1.6] ${
                        isUser
                          ? 'rounded-br-md bg-white text-black'
                          : 'rounded-bl-md border border-white/[0.07] bg-white/[0.045] text-neutral-100'
                      }`}
                    >
                      {msg.attachments &&
                        msg.attachments.length > 0 &&
                        renderAttachments(msg.attachments, isUser)}
                      {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}
                    </div>
                    <span className="mt-1 px-1 font-mono text-[10.5px] text-neutral-500">
                      {isUser ? profile.name.split(/\s+/)[0] : 'Поддержка Vesper'} ·{' '}
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                );
              })}

            {activeTarget.type === 'community' &&
              communityMessages.map((msg) => {
                const isSelf = Boolean(msg.isCurrentUser);
                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${isSelf ? 'flex-row-reverse' : 'flex-row'}`}
                  >
                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => onOpenUserProfile(msg.authorUsername)}
                        title={`Открыть профиль @${msg.authorUsername}`}
                        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05] font-display text-[11.5px] font-semibold text-white transition-colors hover:border-white/[0.22]"
                      >
                        {getInitials(msg.authorName)}
                      </button>
                    )}

                    <div
                      className={`flex max-w-[80%] flex-col ${
                        isSelf ? 'items-end' : 'items-start'
                      }`}
                    >
                      {!isSelf && (
                        <div className="mb-1 flex flex-wrap items-center gap-1.5 px-1 text-[11.5px]">
                          <button
                            type="button"
                            onClick={() => onOpenUserProfile(msg.authorUsername)}
                            className="font-medium text-white hover:underline"
                          >
                            {msg.authorName}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenUserProfile(msg.authorUsername)}
                            className="font-mono text-[11px] text-neutral-400 hover:text-white"
                          >
                            @{msg.authorUsername}
                          </button>
                          <span className="text-neutral-600">·</span>
                          <span className="text-neutral-500">{msg.authorCity}</span>
                        </div>
                      )}

                      <div
                        className={`rounded-2xl px-4 py-3 text-[13.5px] leading-[1.6] ${
                          isSelf
                            ? 'rounded-br-md bg-white text-black'
                            : 'rounded-bl-md border border-white/[0.07] bg-white/[0.045] text-neutral-100'
                        }`}
                      >
                        {msg.attachments &&
                          msg.attachments.length > 0 &&
                          renderAttachments(msg.attachments, isSelf)}
                        {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}
                      </div>

                      <span className="mt-1 px-1 font-mono text-[10.5px] text-neutral-500">
                        {isSelf ? `Вы · Ур. ${msg.authorLevel}` : `Ур. ${msg.authorLevel}`} ·{' '}
                        {formatTime(msg.createdAt)}
                      </span>
                    </div>
                  </div>
                );
              })}

            {activeTarget.type === 'dm' && activeDmUser && (
              <>
                {activeDmMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] font-display text-[15px] font-semibold text-white">
                      {getInitials(activeDmUser.name)}
                    </div>
                    <p className="mt-3 font-display text-[15px] font-semibold text-white">
                      Начните переписку с {activeDmUser.name}
                    </p>
                    <p className="mt-1 max-w-sm text-[13px] text-neutral-400">
                      @{activeDmUser.username} · {activeDmUser.role} ({activeDmUser.city})
                    </p>
                  </div>
                ) : (
                  activeDmMessages.map((msg) => {
                    const isSelf = msg.senderUsername === profile.username;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-3 text-[13.5px] leading-[1.6] ${
                            isSelf
                              ? 'rounded-br-md bg-white text-black'
                              : 'rounded-bl-md border border-white/[0.07] bg-white/[0.045] text-neutral-100'
                          }`}
                        >
                          {msg.attachments &&
                            msg.attachments.length > 0 &&
                            renderAttachments(msg.attachments, isSelf)}
                          {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}
                        </div>
                        <span className="mt-1 px-1 font-mono text-[10.5px] text-neutral-500">
                          {isSelf ? 'Вы' : activeDmUser.name.split(' ')[0]} ·{' '}
                          {formatTime(msg.createdAt)}
                        </span>
                      </div>
                    );
                  })
                )}
              </>
            )}

            {activeTarget.type === 'support' && sending && (
              <div className="flex items-start">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-white/[0.07] bg-white/[0.045] px-4 py-3 text-[13px] text-neutral-300">
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                  <span>Поддержка отвечает...</span>
                </div>
              </div>
            )}

            {activeTarget.type === 'support' && errorMsg && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-[12.5px] text-rose-200">
                {errorMsg}
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Pending Attachments Preview */}
          {pendingAttachments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] bg-black/40 px-4 py-2.5">
              {pendingAttachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] px-2.5 py-1.5 text-[12px] text-neutral-100"
                >
                  {att.isImage && att.dataUrl ? (
                    <img
                      src={att.dataUrl}
                      alt={att.name}
                      className="h-7 w-7 rounded-md object-cover"
                    />
                  ) : (
                    <FileText className="h-4 w-4 text-neutral-300" />
                  )}
                  <span className="max-w-[140px] truncate">{att.name}</span>
                  <span className="font-mono text-[10.5px] text-neutral-400">
                    {att.sizeLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAttachments((prev) => prev.filter((item) => item.id !== att.id))
                    }
                    aria-label="Убрать вложение"
                    className="rounded-md p-0.5 text-neutral-400 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Composer */}
          <div className="border-t border-white/[0.06] bg-black/45 p-3.5">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt,.csv,.zip,.png,.jpg,.jpeg,.webp"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />

            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                title="Прикрепить скриншот или фото"
                aria-label="Прикрепить фото"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-neutral-300 transition-colors hover:border-white/[0.18] hover:bg-white/[0.09] hover:text-white active:scale-[0.96]"
              >
                <ImagePlus className="h-4.5 w-4.5" />
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Прикрепить файл"
                aria-label="Прикрепить файл"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-neutral-300 transition-colors hover:border-white/[0.18] hover:bg-white/[0.09] hover:text-white active:scale-[0.96]"
              >
                <Paperclip className="h-4.5 w-4.5" />
              </button>

              <textarea
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={
                  activeTarget.type === 'support'
                    ? 'Напишите в поддержку Vesper...'
                    : activeTarget.type === 'community'
                      ? 'Напишите в общий чат участников...'
                      : `Сообщение для ${activeDmUser?.name ?? ''}...`
                }
                className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-white/[0.08] bg-white/[0.035] px-3.5 py-2.5 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/[0.22] focus:bg-white/[0.055] focus:outline-none"
              />

              <button
                type="button"
                disabled={sending || (!draft.trim() && pendingAttachments.length === 0)}
                onClick={() => void handleSend()}
                aria-label="Отправить сообщение"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-all hover:bg-neutral-200 active:scale-[0.97] disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Отправить</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Image Lightbox Modal */}
      {lightboxSrc && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxSrc(null)}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            aria-label="Закрыть просмотр"
            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxSrc}
            alt="Просмотр вложения"
            className="max-h-[85vh] max-w-[92vw] rounded-2xl border border-white/15 object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
