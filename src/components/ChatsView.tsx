import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Headphones,
  ImagePlus,
  Loader2,
  Mic,
  Paperclip,
  Pause,
  Pin,
  PinOff,
  Play,
  Search,
  Send,
  Square,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  PlatformUser,
  RealtimeChatMessage,
  SupportAttachment,
  SupportMessage,
  UserProfile,
} from '../types';
import { searchPlatformUsers } from '../data/community';
import {
  buildDmRoomId,
  extractPeerIdFromDmRoom,
  GENERAL_ROOM_ID,
  readFileAsDataUrl,
  safeMediaUrl,
} from '../lib/supabase';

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
  pinnedRoomIds: string[];
  supportMessages: SupportMessage[];
  roomMessages: Record<string, RealtimeChatMessage[]>;
  profile: UserProfile;
  onAppendSupportMessage: (msg: SupportMessage) => void;
  onClearSupportMessages: () => void;
  onSendRoomMessage: (params: {
    roomId: string;
    content: string;
    attachments?: SupportAttachment[];
    audioBlob?: Blob | null;
    audioDuration?: number;
  }) => Promise<{ error?: string }>;
  onTogglePinRoom: (roomId: string) => void;
  onToggleFriend: (username: string) => void;
  onOpenUserProfile: (username: string) => void;
  onNotify: (message: string) => void;
}

const MAX_FILE_BYTES = 3 * 1024 * 1024;
const WAVE_BARS = [34, 62, 48, 86, 70, 42, 92, 64, 52, 78, 44, 68, 88, 56, 40, 74, 60, 46];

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

function formatDuration(sec?: number): string {
  const safe = Math.max(0, Math.round(sec ?? 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

const VoiceMessagePlayer: React.FC<{
  src: string;
  duration?: number;
  isOwn?: boolean;
}> = ({ src, duration, isOwn }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(duration ?? 0);

  const safeSrc = safeMediaUrl(src);
  if (!safeSrc) return null;

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
    } else {
      void el.play().catch(() => setPlaying(false));
    }
  };

  const progress =
    totalDuration > 0 ? Math.min(1, Math.max(0, currentTime / totalDuration)) : 0;

  return (
    <div
      className={`flex min-w-[210px] items-center gap-2.5 rounded-xl border px-2.5 py-2 ${
        isOwn
          ? 'border-black/15 bg-black/[0.06] text-black'
          : 'border-white/[0.1] bg-black/35 text-white'
      }`}
    >
      <audio
        ref={audioRef}
        src={safeSrc}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setTotalDuration(d);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Пауза' : 'Воспроизвести голосовое'}
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 ${
          isOwn
            ? 'bg-black text-white hover:bg-neutral-800'
            : 'bg-white text-black hover:bg-neutral-200'
        }`}
      >
        {playing ? (
          <Pause className="h-3.5 w-3.5" />
        ) : (
          <Play className="ml-0.5 h-3.5 w-3.5" />
        )}
      </button>

      <div className="flex flex-1 flex-col gap-1">
        <div
          className="flex h-5 cursor-pointer items-center gap-[2.5px]"
          onClick={(e) => {
            const el = audioRef.current;
            if (!el || !totalDuration) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
            el.currentTime = ratio * totalDuration;
            setCurrentTime(el.currentTime);
          }}
        >
          {WAVE_BARS.map((height, idx) => {
            const filled = idx / WAVE_BARS.length <= progress;
            return (
              <span
                key={idx}
                style={{ height: `${Math.max(24, Math.round(height * 0.8))}%` }}
                className={`w-[3px] rounded-full transition-colors ${
                  filled
                    ? isOwn
                      ? 'bg-black'
                      : 'bg-white'
                    : isOwn
                      ? 'bg-black/25'
                      : 'bg-white/25'
                }`}
              />
            );
          })}
        </div>
        <div
          className={`flex items-center justify-between font-mono text-[10px] tabular-nums ${
            isOwn ? 'text-neutral-600' : 'text-neutral-400'
          }`}
        >
          <span>{playing ? formatDuration(currentTime) : formatDuration(totalDuration)}</span>
          <span>Голосовое</span>
        </div>
      </div>
    </div>
  );
};

interface DialogEntry {
  roomId: string;
  target: ChatTarget;
  title: string;
  subtitle: string;
  preview: string;
  timeIso?: string;
  avatarUrl?: string;
  kind: 'support' | 'community' | 'dm';
  peerUser?: PlatformUser;
}

export const ChatsView: React.FC<ChatsViewProps> = ({
  initialTarget,
  initialDraft,
  onConsumeInitialDraft,
  platformUsers,
  friendUsernames,
  pinnedRoomIds,
  supportMessages,
  roomMessages,
  profile,
  onAppendSupportMessage,
  onClearSupportMessages,
  onSendRoomMessage,
  onTogglePinRoom,
  onToggleFriend,
  onOpenUserProfile,
  onNotify,
}) => {
  const [activeTarget, setActiveTarget] = useState<ChatTarget>(initialTarget);
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<SupportAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordSecondsRef = useRef(0);
  const cancelRecordingRef = useRef(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveTarget(initialTarget);
  }, [initialTarget]);

  useEffect(() => {
    if (initialDraft && initialDraft.trim()) {
      setDraft(initialDraft);
      onConsumeInitialDraft?.();
    }
  }, [initialDraft, onConsumeInitialDraft]);

  // Cleanup active voice stream on unmount
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const otherUsers = useMemo(
    () => platformUsers.filter((u) => u.id !== profile.id),
    [platformUsers, profile.id]
  );

  const activeDmUser = useMemo(() => {
    if (activeTarget.type !== 'dm') return null;
    return (
      otherUsers.find(
        (u) => u.username.toLowerCase() === activeTarget.username.toLowerCase()
      ) ?? null
    );
  }, [activeTarget, otherUsers]);

  const activeRoomId = useMemo(() => {
    if (activeTarget.type === 'support') return 'support';
    if (activeTarget.type === 'community') return GENERAL_ROOM_ID;
    if (activeDmUser && profile.id) {
      return buildDmRoomId(profile.id, activeDmUser.id);
    }
    return GENERAL_ROOM_ID;
  }, [activeTarget, activeDmUser, profile.id]);

  // Auto-scroll when room or messages change
  const currentRoomMessages = useMemo(() => {
    if (activeTarget.type === 'support') return [];
    return roomMessages[activeRoomId] ?? [];
  }, [activeTarget.type, roomMessages, activeRoomId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeRoomId, supportMessages.length, currentRoomMessages.length, sending]);

  // Search members by @username or name
  const searchedUsers = useMemo(() => {
    const q = sidebarQuery.trim();
    if (!q) return [];
    return searchPlatformUsers(otherUsers, q);
  }, [otherUsers, sidebarQuery]);

  // Assemble all dialogs (Support, General Chat, friends, active DM, and any user with DM messages)
  const allDialogs = useMemo<DialogEntry[]>(() => {
    const lastSupport = supportMessages[supportMessages.length - 1];
    const generalMsgs = roomMessages[GENERAL_ROOM_ID] ?? [];
    const lastGeneral = generalMsgs[generalMsgs.length - 1];

    const entries: DialogEntry[] = [
      {
        roomId: 'support',
        target: { type: 'support' },
        title: 'Поддержка Vesper',
        subtitle: 'Онлайн-помощник',
        preview: lastSupport?.audioUrl
          ? 'Голосовое сообщение'
          : lastSupport?.text || 'Задайте любой вопрос по платформе',
        timeIso: lastSupport?.createdAt,
        kind: 'support',
      },
      {
        roomId: GENERAL_ROOM_ID,
        target: { type: 'community' },
        title: 'Общий чат Vesper',
        subtitle: `${platformUsers.length} участников`,
        preview: lastGeneral
          ? `${lastGeneral.senderName.split(' ')[0]}: ${
              lastGeneral.audioUrl
                ? 'Голосовое сообщение'
                : lastGeneral.content || 'Вложение'
            }`
          : 'Сообщество участников платформы',
        timeIso: lastGeneral?.createdAt,
        kind: 'community',
      },
    ];

    const dmUserIds = new Set<string>();
    otherUsers.forEach((u) => {
      if (friendUsernames.includes(u.username)) dmUserIds.add(u.id);
    });
    if (activeDmUser) dmUserIds.add(activeDmUser.id);

    Object.keys(roomMessages).forEach((roomId) => {
      const peerId = extractPeerIdFromDmRoom(roomId, profile.id);
      if (peerId) dmUserIds.add(peerId);
    });

    // Also include any DM room explicitly pinned by the user
    pinnedRoomIds.forEach((roomId) => {
      const peerId = extractPeerIdFromDmRoom(roomId, profile.id);
      if (peerId) dmUserIds.add(peerId);
    });

    otherUsers
      .filter((u) => dmUserIds.has(u.id))
      .forEach((user) => {
        const roomId = buildDmRoomId(profile.id, user.id);
        const thread = roomMessages[roomId] ?? [];
        const lastMsg = thread[thread.length - 1];
        entries.push({
          roomId,
          target: { type: 'dm', username: user.username },
          title: user.name,
          subtitle: `@${user.username}`,
          preview: lastMsg
            ? lastMsg.audioUrl
              ? 'Голосовое сообщение'
              : lastMsg.content || 'Вложение'
            : 'Начните диалог',
          timeIso: lastMsg?.createdAt,
          avatarUrl: user.avatarUrl,
          kind: 'dm',
          peerUser: user,
        });
      });

    return entries;
  }, [
    supportMessages,
    roomMessages,
    platformUsers.length,
    otherUsers,
    friendUsernames,
    activeDmUser,
    profile.id,
    pinnedRoomIds,
  ]);

  const { pinnedDialogs, unpinnedDialogs } = useMemo(() => {
    const pinned: DialogEntry[] = [];
    const regular: DialogEntry[] = [];
    allDialogs.forEach((d) => {
      if (pinnedRoomIds.includes(d.roomId)) pinned.push(d);
      else regular.push(d);
    });

    const sortByTime = (a: DialogEntry, b: DialogEntry) => {
      const ta = a.timeIso ? new Date(a.timeIso).getTime() : 0;
      const tb = b.timeIso ? new Date(b.timeIso).getTime() : 0;
      return tb - ta;
    };

    regular.sort(sortByTime);
    return { pinnedDialogs: pinned, unpinnedDialogs: regular };
  }, [allDialogs, pinnedRoomIds]);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const next: SupportAttachment[] = [];

    for (const file of Array.from(files).slice(0, 4)) {
      if (file.size > MAX_FILE_BYTES) {
        onNotify(`Файл «${file.name}» больше 3 МБ`);
        continue;
      }
      const isImage = file.type.startsWith('image/');
      let dataUrl: string | undefined;
      try {
        dataUrl = await readFileAsDataUrl(file);
      } catch {
        dataUrl = undefined;
      }

      next.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        sizeLabel: formatBytes(file.size),
        mimeType: file.type || 'application/octet-stream',
        isImage,
        dataUrl,
      });
    }

    if (next.length > 0) {
      setPendingAttachments((prev) => [...prev, ...next].slice(0, 4));
    }
  };

  const removeAttachment = (id: string) => {
    setPendingAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const sendMessage = async (voiceOverride?: { blob: Blob; duration: number }) => {
    const trimmed = draft.trim();
    const hasAttachments = pendingAttachments.length > 0;
    if (!voiceOverride && !trimmed && !hasAttachments) return;
    if (sending) return;

    const attachmentsToSend = voiceOverride ? [] : [...pendingAttachments];
    if (!voiceOverride) {
      setDraft('');
      setPendingAttachments([]);
    }

    // 1. Support AI channel
    if (activeTarget.type === 'support') {
      setSending(true);
      let audioDataUrl: string | undefined;
      if (voiceOverride) {
        try {
          audioDataUrl = await readFileAsDataUrl(voiceOverride.blob);
        } catch {
          audioDataUrl = undefined;
        }
      }

      const userMsg: SupportMessage = {
        id: `sup-u-${Date.now()}`,
        role: 'user',
        text: trimmed || (voiceOverride ? '' : 'Отправлено вложение'),
        createdAt: new Date().toISOString(),
        attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
        audioUrl: audioDataUrl,
        audioDuration: voiceOverride?.duration,
      };
      onAppendSupportMessage(userMsg);

      try {
        const response = await fetch('/api/ai/support', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message:
              trimmed ||
              (voiceOverride
                ? 'Пользователь отправил голосовое сообщение в поддержку.'
                : 'Пользователь прикрепил файл в чат поддержки.'),
            senderName: profile.name,
            attachments: attachmentsToSend.map((a) => ({
              name: a.name,
              mimeType: a.mimeType,
              isImage: a.isImage,
            })),
            history: supportMessages.slice(-8).map((m) => ({
              role: m.role,
              text: m.text,
            })),
          }),
        });

        const data = (await response.json()) as { reply?: string };
        onAppendSupportMessage({
          id: `sup-a-${Date.now()}`,
          role: 'support',
          text:
            data.reply?.trim() ||
            'Сообщение получено! Если нужно, опишите задачу подробнее или прикрепите скриншот.',
          createdAt: new Date().toISOString(),
        });
      } catch {
        onAppendSupportMessage({
          id: `sup-a-${Date.now()}`,
          role: 'support',
          text: 'Обращение сохранено. Сейчас нет связи с сервером поддержки — повторите чуть позже.',
          createdAt: new Date().toISOString(),
        });
      } finally {
        setSending(false);
      }
      return;
    }

    // 2. Supabase Realtime Room (General chat or Personal DM)
    setSending(true);
    const res = await onSendRoomMessage({
      roomId: activeRoomId,
      content: trimmed,
      attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
      audioBlob: voiceOverride?.blob ?? null,
      audioDuration: voiceOverride?.duration,
    });
    setSending(false);

    if (res.error) {
      onNotify(res.error);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  // Voice recording controls
  const startVoiceRecording = async () => {
    if (recording || sending) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      onNotify('Запись голосовых сообщений не поддерживается в этом браузере');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const supportedMime = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      cancelRecordingRef.current = false;
      recordSecondsRef.current = 0;
      setRecordingSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        if (recordTimerRef.current) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        setRecording(false);

        if (cancelRecordingRef.current) {
          audioChunksRef.current = [];
          return;
        }

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        audioChunksRef.current = [];
        if (blob.size > 0) {
          void sendMessage({
            blob,
            duration: Math.max(1, recordSecondsRef.current),
          });
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(200);
      setRecording(true);

      recordTimerRef.current = window.setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordingSeconds(recordSecondsRef.current);
        if (recordSecondsRef.current >= 120) {
          recorder.stop();
        }
      }, 1000);
    } catch {
      onNotify('Разрешите доступ к микрофону в браузере для записи голосового');
    }
  };

  const stopVoiceRecording = (cancel: boolean) => {
    cancelRecordingRef.current = cancel;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      setRecording(false);
    }
  };

  const isTargetSelected = (entry: DialogEntry) => {
    if (entry.kind === 'support') return activeTarget.type === 'support';
    if (entry.kind === 'community') return activeTarget.type === 'community';
    return (
      activeTarget.type === 'dm' &&
      entry.peerUser?.username.toLowerCase() === activeTarget.username.toLowerCase()
    );
  };

  const isActiveDmFriend = activeDmUser
    ? friendUsernames.includes(activeDmUser.username)
    : false;

  const renderDialogRow = (entry: DialogEntry) => {
    const selected = isTargetSelected(entry);
    const isPinned = pinnedRoomIds.includes(entry.roomId);

    return (
      <div
        key={entry.roomId}
        className={`group relative flex items-center gap-1 rounded-2xl transition-colors ${
          selected ? 'bg-white/[0.1]' : 'hover:bg-white/[0.045]'
        }`}
      >
        <button
          type="button"
          onClick={() => setActiveTarget(entry.target)}
          className="flex min-w-0 flex-1 items-center gap-3 px-2.5 py-2.5 text-left"
        >
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.06] font-display text-[12px] font-semibold text-white">
            {entry.kind === 'support' ? (
              <Headphones className="h-4.5 w-4.5" />
            ) : entry.kind === 'community' ? (
              <Users className="h-4.5 w-4.5" />
            ) : entry.avatarUrl ? (
              <img
                src={entry.avatarUrl}
                alt={entry.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              getInitials(entry.title)
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-[13.5px] font-semibold text-white">
                {entry.title}
              </p>
              {entry.timeIso && (
                <span className="shrink-0 font-mono text-[10.5px] text-neutral-500">
                  {formatTime(entry.timeIso)}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-[12px] text-neutral-400">
              {entry.preview}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTogglePinRoom(entry.roomId);
            onNotify(
              isPinned
                ? `Диалог «${entry.title}» откреплён`
                : `Диалог «${entry.title}» закреплён`
            );
          }}
          aria-label={isPinned ? 'Открепить диалог' : 'Закрепить диалог'}
          title={isPinned ? 'Открепить диалог' : 'Закрепить диалог'}
          className={`mr-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all ${
            isPinned
              ? 'text-neutral-300 hover:bg-white/[0.1] hover:text-white'
              : 'text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-white/[0.08] hover:text-white'
          }`}
        >
          {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
        </button>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-12 pt-6 sm:px-6 lg:px-8">
      {/* Telegram Web Two-Column Monochrome Frosted Glass Messenger */}
      <div className="vesper-glass grid h-[76vh] min-h-[560px] max-h-[820px] grid-cols-1 overflow-hidden rounded-3xl md:grid-cols-[310px_minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* LEFT COLUMN: Search + Pinned + Personal Dialogs */}
        <aside className="flex flex-col border-b border-white/[0.06] bg-white/[0.015] md:border-b-0 md:border-r">
          <div className="border-b border-white/[0.06] p-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                type="text"
                value={sidebarQuery}
                onChange={(e) => setSidebarQuery(e.target.value)}
                placeholder="Поиск участников по @username..."
                className="h-9.5 w-full rounded-xl border border-white/[0.07] bg-black/45 pl-9 pr-8 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/20 focus:outline-none"
              />
              {sidebarQuery && (
                <button
                  type="button"
                  onClick={() => setSidebarQuery('')}
                  aria-label="Очистить поиск"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {/* Global @username Search Results inside Chats */}
            {sidebarQuery.trim() ? (
              <div>
                <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-500">
                  Участники ({searchedUsers.length})
                </p>
                {searchedUsers.length === 0 ? (
                  <p className="px-2.5 py-6 text-center text-[12.5px] text-neutral-500">
                    По запросу «{sidebarQuery}» участники не найдены
                  </p>
                ) : (
                  <div className="space-y-1">
                    {searchedUsers.map((user) => (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => {
                          setActiveTarget({ type: 'dm', username: user.username });
                          setSidebarQuery('');
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition-colors hover:bg-white/[0.05]"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.05] font-display text-[12px] font-semibold text-white">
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
                          <p className="truncate text-[13.5px] font-medium text-white">
                            {user.name}
                          </p>
                          <p className="truncate font-mono text-[11.5px] text-neutral-400">
                            @{user.username} · {user.city}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
                {pinnedDialogs.length > 0 && (
                  <>
                    <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-500">
                      Закреплённые
                    </p>
                    <div className="space-y-1">{pinnedDialogs.map(renderDialogRow)}</div>
                  </>
                )}

                <p className="mt-4 px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-500">
                  Личные диалоги
                </p>

                {unpinnedDialogs.length === 0 ? (
                  <p className="px-2.5 py-4 text-[12px] leading-relaxed text-neutral-500">
                    Введите @username в поиске сверху или откройте профиль автора в «Кейсах» и «Статьях», чтобы написать напрямую.
                  </p>
                ) : (
                  <div className="space-y-1">{unpinnedDialogs.map(renderDialogRow)}</div>
                )}
              </>
            )}
          </div>
        </aside>

        {/* RIGHT COLUMN: Active Dialog Window */}
        <section className="flex min-h-0 flex-col">
          {/* Chat Header */}
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] bg-white/[0.02] px-5 py-3.5">
            {activeTarget.type === 'support' && (
              <>
                <div className="flex items-center gap-3">
                  <div className="flex h-9.5 w-9.5 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] text-white">
                    <Headphones className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-[15px] font-semibold text-white">
                      Поддержка Vesper
                    </h2>
                    <p className="text-[12px] text-neutral-400">
                      Помощь по платформе, сделкам и настройкам
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClearSupportMessages();
                    onNotify('История поддержки очищена');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[12px] font-medium text-neutral-400 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Очистить</span>
                </button>
              </>
            )}

            {activeTarget.type === 'community' && (
              <div className="flex items-center gap-3">
                <div className="flex h-9.5 w-9.5 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] text-white">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-[15px] font-semibold text-white">
                    Общий чат Vesper
                  </h2>
                  <p className="text-[12px] text-neutral-400">
                    {platformUsers.length} участников · Realtime-синхронизация
                  </p>
                </div>
              </div>
            )}

            {activeTarget.type === 'dm' && activeDmUser && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenUserProfile(activeDmUser.username)}
                  className="flex min-w-0 items-center gap-3 text-left transition-opacity hover:opacity-85"
                >
                  <div className="flex h-9.5 w-9.5 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.06] font-display text-[12px] font-semibold text-white">
                    {activeDmUser.avatarUrl ? (
                      <img
                        src={activeDmUser.avatarUrl}
                        alt={activeDmUser.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      getInitials(activeDmUser.name)
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-[15px] font-semibold text-white">
                      {activeDmUser.name}
                    </h2>
                    <p className="truncate font-mono text-[12px] text-neutral-400">
                      @{activeDmUser.username} · {activeDmUser.city}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleFriend(activeDmUser.username)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12px] font-medium transition-colors active:scale-[0.98] ${
                      isActiveDmFriend
                        ? 'border-white/[0.14] bg-white/[0.08] text-white'
                        : 'border-white/[0.08] bg-white/[0.03] text-neutral-300 hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    {isActiveDmFriend ? (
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
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-[12px] font-medium text-neutral-200 transition-colors hover:border-white/[0.18] hover:bg-white/[0.1] hover:text-white active:scale-[0.98]"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span>Профиль</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Messages Stream */}
          <div ref={scrollRef} className="flex-1 space-y-3.5 overflow-y-auto px-5 py-5">
            {activeTarget.type === 'support' && (
              <>
                {supportMessages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed sm:max-w-[74%] ${
                          isUser
                            ? 'rounded-br-md bg-white text-black'
                            : 'rounded-bl-md border border-white/[0.08] bg-white/[0.04] text-neutral-100'
                        }`}
                      >
                        {msg.audioUrl && (
                          <div className="mb-2">
                            <VoiceMessagePlayer
                              src={msg.audioUrl}
                              duration={msg.audioDuration}
                              isOwn={isUser}
                            />
                          </div>
                        )}

                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mb-2.5 space-y-2">
                            {msg.attachments.map((att) =>
                              att.isImage && att.dataUrl ? (
                                <button
                                  key={att.id}
                                  type="button"
                                  onClick={() => setLightboxSrc(att.dataUrl!)}
                                  className="block overflow-hidden rounded-xl border border-black/15"
                                >
                                  <img
                                    src={att.dataUrl}
                                    alt={att.name}
                                    className="max-h-56 w-auto rounded-xl object-cover"
                                  />
                                </button>
                              ) : (
                                <a
                                  key={att.id}
                                  href={safeMediaUrl(att.dataUrl) || '#'}
                                  download={att.name}
                                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[12px] ${
                                    isUser
                                      ? 'border-black/15 bg-black/5 text-black'
                                      : 'border-white/10 bg-black/30 text-neutral-200'
                                  }`}
                                >
                                  <FileText className="h-4 w-4 shrink-0" />
                                  <span className="truncate font-medium">{att.name}</span>
                                  <span className="shrink-0 opacity-60">{att.sizeLabel}</span>
                                </a>
                              )
                            )}
                          </div>
                        )}

                        {msg.text && <p className="whitespace-pre-line">{msg.text}</p>}
                        <p
                          className={`mt-1.5 text-right font-mono text-[10.5px] ${
                            isUser ? 'text-neutral-600' : 'text-neutral-500'
                          }`}
                        >
                          {formatTime(msg.createdAt)}
                        </p>
                      </div>
                    </div>
                  );
                })}

                {sending && (
                  <div className="flex items-start">
                    <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-[13px] text-neutral-300">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                      Поддержка печатает...
                    </div>
                  </div>
                )}
              </>
            )}

            {activeTarget.type !== 'support' && (
              <>
                {currentRoomMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                    <p className="font-display text-[15px] font-semibold text-white">
                      {activeTarget.type === 'community'
                        ? 'В общем чате пока нет сообщений'
                        : activeDmUser
                          ? `Начните диалог с ${activeDmUser.name}`
                          : 'Выберите участника'}
                    </p>
                    <p className="mt-1 max-w-sm text-[13px] text-neutral-500">
                      {activeTarget.type === 'community'
                        ? 'Напишите первое сообщение, прикрепите файл или отправьте голосовое — все участники увидят его мгновенно.'
                        : 'Обсудите проект, обменяйтесь файлами или запишите голосовое сообщение прямо здесь.'}
                    </p>
                  </div>
                ) : (
                  currentRoomMessages.map((msg) => {
                    const isMe = Boolean(msg.isCurrentUser);
                    const showAuthorHeader = activeTarget.type === 'community' && !isMe;

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                      >
                        {showAuthorHeader && (
                          <div className="mb-1 flex items-center gap-1.5 px-1 text-[11.5px] text-neutral-400">
                            <button
                              type="button"
                              onClick={() => onOpenUserProfile(msg.senderUsername)}
                              className="font-medium text-neutral-200 hover:text-white hover:underline"
                            >
                              {msg.senderName}
                            </button>
                            <span className="font-mono text-[11px] text-neutral-500">
                              @{msg.senderUsername}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[10.5px] text-neutral-500">
                              Ур. {msg.senderLevel}
                            </span>
                          </div>
                        )}

                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed sm:max-w-[74%] ${
                            isMe
                              ? 'rounded-br-md bg-white text-black'
                              : 'rounded-bl-md border border-white/[0.08] bg-white/[0.04] text-neutral-100'
                          }`}
                        >
                          {msg.audioUrl && (
                            <div className={msg.content ? 'mb-2.5' : ''}>
                              <VoiceMessagePlayer
                                src={msg.audioUrl}
                                duration={msg.audioDuration}
                                isOwn={isMe}
                              />
                            </div>
                          )}

                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="mb-2.5 space-y-2">
                              {msg.attachments.map((att) =>
                                att.isImage && att.dataUrl ? (
                                  <button
                                    key={att.id}
                                    type="button"
                                    onClick={() => setLightboxSrc(att.dataUrl!)}
                                    className="block overflow-hidden rounded-xl border border-black/15"
                                  >
                                    <img
                                      src={att.dataUrl}
                                      alt={att.name}
                                      className="max-h-56 w-auto rounded-xl object-cover"
                                    />
                                  </button>
                                ) : (
                                  <a
                                    key={att.id}
                                    href={safeMediaUrl(att.dataUrl) || '#'}
                                    download={att.name}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[12px] ${
                                      isMe
                                        ? 'border-black/15 bg-black/5 text-black'
                                        : 'border-white/10 bg-black/30 text-neutral-200'
                                    }`}
                                  >
                                    <FileText className="h-4 w-4 shrink-0" />
                                    <span className="truncate font-medium">{att.name}</span>
                                    <Download className="ml-auto h-3.5 w-3.5 shrink-0 opacity-70" />
                                  </a>
                                )
                              )}
                            </div>
                          )}

                          {msg.content && (
                            <p className="whitespace-pre-line">{msg.content}</p>
                          )}

                          <p
                            className={`mt-1.5 text-right font-mono text-[10.5px] ${
                              isMe ? 'text-neutral-600' : 'text-neutral-500'
                            }`}
                          >
                            {formatTime(msg.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </>
            )}
          </div>

          {/* Pending Attachments Bar */}
          {pendingAttachments.length > 0 && (
            <div className="flex flex-wrap gap-2 border-t border-white/[0.06] bg-black/30 px-5 py-2.5">
              {pendingAttachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] px-2.5 py-1.5 text-[12px] text-neutral-200"
                >
                  {att.isImage && att.dataUrl ? (
                    <img
                      src={att.dataUrl}
                      alt={att.name}
                      className="h-6 w-6 rounded object-cover"
                    />
                  ) : (
                    <FileText className="h-3.5 w-3.5 text-neutral-400" />
                  )}
                  <span className="max-w-[140px] truncate">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(att.id)}
                    aria-label="Удалить вложение"
                    className="text-neutral-400 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Composer Bar (with Attachments + Browser MediaRecorder Voice Button) */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-white/[0.06] bg-white/[0.02] px-4 py-3"
          >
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
              multiple
              className="hidden"
              onChange={(e) => {
                void handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />

            {recording ? (
              <div className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-400" />
                  <span className="text-[13px] font-medium text-white">
                    Запись голосового...
                  </span>
                  <span className="font-mono text-[12.5px] tabular-nums text-rose-200">
                    {formatDuration(recordingSeconds)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => stopVoiceRecording(true)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 text-[12px] font-medium text-neutral-300 transition-colors hover:bg-white/[0.12] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                    Отмена
                  </button>
                  <button
                    type="button"
                    onClick={() => stopVoiceRecording(false)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-[12px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.97]"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    Отправить
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  aria-label="Прикрепить фото"
                  title="Прикрепить фото"
                  className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-neutral-400 transition-colors hover:border-white/[0.18] hover:bg-white/[0.08] hover:text-white"
                >
                  <ImagePlus className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Прикрепить файл"
                  title="Прикрепить файл"
                  className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-neutral-400 transition-colors hover:border-white/[0.18] hover:bg-white/[0.08] hover:text-white"
                >
                  <Paperclip className="h-4 w-4" />
                </button>

                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    activeTarget.type === 'support'
                      ? 'Напишите вопрос в поддержку...'
                      : activeTarget.type === 'community'
                        ? 'Написать в общий чат Vesper...'
                        : activeDmUser
                          ? `Сообщение для @${activeDmUser.username}...`
                          : 'Напишите сообщение...'
                  }
                  className="h-10 min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-black/50 px-3.5 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/25 focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => void startVoiceRecording()}
                  disabled={sending}
                  aria-label="Записать голосовое сообщение"
                  title="Записать голосовое сообщение"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-neutral-300 transition-colors hover:border-white/[0.2] hover:bg-white/[0.1] hover:text-white active:scale-[0.96] disabled:opacity-40"
                >
                  <Mic className="h-4 w-4" />
                </button>

                <button
                  type="submit"
                  disabled={sending || (!draft.trim() && pendingAttachments.length === 0)}
                  aria-label="Отправить сообщение"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-black transition-colors hover:bg-neutral-200 active:scale-[0.96] disabled:opacity-40"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </>
            )}
          </form>
        </section>
      </div>

      {/* Image Lightbox */}
      {lightboxSrc && (
        <div
          onClick={() => setLightboxSrc(null)}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/88 p-4 backdrop-blur-md"
        >
          <div
            className="relative max-h-[88vh] max-w-[92vw]"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxSrc}
              alt="Просмотр изображения"
              className="max-h-[84vh] w-auto rounded-2xl border border-white/15 object-contain"
            />
            <div className="mt-3 flex items-center justify-end gap-2">
              <a
                href={lightboxSrc}
                download="vesper-image.png"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-white/20"
              >
                <Download className="h-3.5 w-3.5" />
                Скачать
              </a>
              <button
                type="button"
                onClick={() => setLightboxSrc(null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-[12.5px] font-semibold text-black hover:bg-neutral-200"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
