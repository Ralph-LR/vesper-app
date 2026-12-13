import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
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
  Plus,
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
  GroupChat,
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
  | { type: 'group'; roomId: string }
  | { type: 'dm'; username: string };

interface ChatsViewProps {
  initialTarget: ChatTarget;
  initialDraft?: string;
  onConsumeInitialDraft?: () => void;
  platformUsers: PlatformUser[];
  friendUsernames: string[];
  groups: GroupChat[];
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
  onCreateGroup: (params: {
    name: string;
    avatarFile?: File | null;
    memberIds: string[];
  }) => Promise<{ group?: GroupChat; error?: string }>;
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
      className={`flex min-w-[205px] items-center gap-2.5 rounded-xl border px-2.5 py-2 ${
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
  kind: 'support' | 'community' | 'group' | 'dm';
  peerUser?: PlatformUser;
  group?: GroupChat;
}

export const ChatsView: React.FC<ChatsViewProps> = ({
  initialTarget,
  initialDraft,
  onConsumeInitialDraft,
  platformUsers,
  friendUsernames,
  groups,
  pinnedRoomIds,
  supportMessages,
  roomMessages,
  profile,
  onAppendSupportMessage,
  onClearSupportMessages,
  onSendRoomMessage,
  onCreateGroup,
  onTogglePinRoom,
  onToggleFriend,
  onOpenUserProfile,
  onNotify,
}) => {
  const [activeTarget, setActiveTarget] = useState<ChatTarget>(initialTarget);
  // Telegram-logic mobile navigation: list screen <-> full-screen chat window
  const [mobilePane, setMobilePane] = useState<'list' | 'chat'>(
    initialTarget.type === 'dm' || initialDraft ? 'chat' : 'list'
  );
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<SupportAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  // '+' menu & modals
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactQuery, setContactQuery] = useState('');

  // Create group form state
  const [groupName, setGroupName] = useState('');
  const [groupAvatarFile, setGroupAvatarFile] = useState<File | null>(null);
  const [groupAvatarPreview, setGroupAvatarPreview] = useState<string | null>(null);
  const [groupMemberSearch, setGroupMemberSearch] = useState('');
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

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
  const groupAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveTarget(initialTarget);
    if (initialTarget.type === 'dm') {
      setMobilePane('chat');
    }
  }, [initialTarget]);

  useEffect(() => {
    if (initialDraft && initialDraft.trim()) {
      setDraft(initialDraft);
      setMobilePane('chat');
      onConsumeInitialDraft?.();
    }
  }, [initialDraft, onConsumeInitialDraft]);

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

  const activeGroup = useMemo(() => {
    if (activeTarget.type !== 'group') return null;
    return groups.find((g) => g.roomId === activeTarget.roomId) ?? null;
  }, [activeTarget, groups]);

  const activeRoomId = useMemo(() => {
    if (activeTarget.type === 'support') return 'support';
    if (activeTarget.type === 'community') return GENERAL_ROOM_ID;
    if (activeTarget.type === 'group') return activeTarget.roomId;
    if (activeDmUser && profile.id) {
      return buildDmRoomId(profile.id, activeDmUser.id);
    }
    return 'support';
  }, [activeTarget, activeDmUser, profile.id]);

  const currentRoomMessages = useMemo(() => {
    if (activeTarget.type === 'support') return [];
    return roomMessages[activeRoomId] ?? [];
  }, [activeTarget.type, roomMessages, activeRoomId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeRoomId, supportMessages.length, currentRoomMessages.length, sending, mobilePane]);

  const searchedUsers = useMemo(() => {
    const q = sidebarQuery.trim();
    if (!q) return [];
    return searchPlatformUsers(otherUsers, q);
  }, [otherUsers, sidebarQuery]);

  const modalContactResults = useMemo(() => {
    const q = contactQuery.trim();
    if (!q) return otherUsers.slice(0, 12);
    return searchPlatformUsers(otherUsers, q);
  }, [otherUsers, contactQuery]);

  const groupCandidateUsers = useMemo(() => {
    const q = groupMemberSearch.trim();
    if (!q) return otherUsers.slice(0, 14);
    return searchPlatformUsers(otherUsers, q);
  }, [otherUsers, groupMemberSearch]);

  // Assemble all dialogs (ONLY Support pinned by default; Groups + DMs + Community chat in unpinned unless pinned by user)
  const allDialogs = useMemo<DialogEntry[]>(() => {
    const lastSupport = supportMessages[supportMessages.length - 1];
    const generalMsgs = roomMessages[GENERAL_ROOM_ID] ?? [];
    const lastGeneral = generalMsgs[generalMsgs.length - 1];

    const entries: DialogEntry[] = [
      {
        roomId: 'support',
        target: { type: 'support' },
        title: 'Поддержка VesperX',
        subtitle: 'Служба заботы и помощь по платформе',
        preview: lastSupport?.audioUrl
          ? 'Голосовое сообщение'
          : lastSupport?.text || 'Задайте любой вопрос по VesperX',
        timeIso: lastSupport?.createdAt,
        kind: 'support',
      },
      {
        roomId: GENERAL_ROOM_ID,
        target: { type: 'community' },
        title: 'Общий чат VesperX',
        subtitle: `${platformUsers.length} участников`,
        preview: lastGeneral
          ? `${lastGeneral.senderName.split(' ')[0]}: ${
              lastGeneral.audioUrl
                ? 'Голосовое сообщение'
                : lastGeneral.content || 'Вложение'
            }`
          : 'Сообщество разработчиков и дизайнеров',
        timeIso: lastGeneral?.createdAt,
        kind: 'community',
      },
    ];

    // User-created group chats
    groups.forEach((grp) => {
      const thread = roomMessages[grp.roomId] ?? [];
      const lastMsg = thread[thread.length - 1];
      entries.push({
        roomId: grp.roomId,
        target: { type: 'group', roomId: grp.roomId },
        title: grp.name,
        subtitle: `${grp.memberIds.length} участников`,
        preview: lastMsg
          ? `${lastMsg.senderName.split(' ')[0]}: ${
              lastMsg.audioUrl ? 'Голосовое сообщение' : lastMsg.content || 'Вложение'
            }`
          : 'Групповой чат создан',
        timeIso: lastMsg?.createdAt ?? grp.createdAt,
        avatarUrl: grp.avatarUrl,
        kind: 'group',
        group: grp,
      });
    });

    // Direct messages
    const dmUserIds = new Set<string>();
    otherUsers.forEach((u) => {
      if (friendUsernames.includes(u.username)) dmUserIds.add(u.id);
    });
    if (activeDmUser) dmUserIds.add(activeDmUser.id);

    Object.keys(roomMessages).forEach((roomId) => {
      const peerId = extractPeerIdFromDmRoom(roomId, profile.id);
      if (peerId) dmUserIds.add(peerId);
    });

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
            : 'Начните личный диалог',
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
    groups,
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

  const openDialog = (target: ChatTarget) => {
    setActiveTarget(target);
    setMobilePane('chat');
  };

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

  const handleGroupAvatarPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      onNotify('Изображение группы должно быть не больше 3 МБ');
      return;
    }
    setGroupAvatarFile(file);
    try {
      const url = await readFileAsDataUrl(file);
      setGroupAvatarPreview(url);
    } catch {
      setGroupAvatarPreview(null);
    }
  };

  const handleCreateGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingGroup) return;
    setCreatingGroup(true);
    const res = await onCreateGroup({
      name: groupName,
      avatarFile: groupAvatarFile,
      memberIds: selectedGroupMemberIds,
    });
    setCreatingGroup(false);

    if (res.error) {
      onNotify(res.error);
      return;
    }
    if (res.group) {
      setGroupName('');
      setGroupAvatarFile(null);
      setGroupAvatarPreview(null);
      setSelectedGroupMemberIds([]);
      setGroupMemberSearch('');
      setCreateGroupOpen(false);
      openDialog({ type: 'group', roomId: res.group.roomId });
      onNotify(`Группа «${res.group.name}» создана`);
    }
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
                ? 'Пользователь отправил голосовое сообщение в поддержку VesperX.'
                : 'Пользователь прикрепил файл в чат поддержки VesperX.'),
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
    if (entry.kind === 'group') {
      return activeTarget.type === 'group' && activeTarget.roomId === entry.roomId;
    }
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
          onClick={() => openDialog(entry.target)}
          className="flex min-w-0 flex-1 items-center gap-3 px-2.5 py-2.5 text-left"
        >
          <div className="relative flex h-10.5 w-10.5 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.06] font-display text-[12px] font-semibold text-white">
            {entry.kind === 'support' ? (
              <Headphones className="h-4.5 w-4.5" />
            ) : entry.avatarUrl ? (
              <img
                src={entry.avatarUrl}
                alt={entry.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : entry.kind === 'community' || entry.kind === 'group' ? (
              <Users className="h-4.5 w-4.5" />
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
    <div className="mx-auto max-w-[1320px] px-3 pb-24 pt-4 sm:px-6 md:pb-12 md:pt-6 lg:px-8">
      {/* Telegram-Logic Responsive Messenger: Desktop Split / Mobile Fullscreen List <-> Chat */}
      <div className="vesper-glass grid h-[calc(100dvh-160px)] min-h-[520px] md:h-[76vh] md:max-h-[820px] grid-cols-1 overflow-hidden rounded-3xl md:grid-cols-[320px_minmax(0,1fr)] lg:grid-cols-[350px_minmax(0,1fr)]">
        {/* LEFT PANE: Dialog List (Mobile: full screen ONLY when mobilePane === 'list') */}
        <aside
          className={`min-h-0 flex-col border-white/[0.06] bg-white/[0.015] md:flex md:border-r ${
            mobilePane === 'list' ? 'flex' : 'hidden'
          }`}
        >
          {/* Header with Search + '+' Action Button */}
          <div className="relative border-b border-white/[0.06] p-3.5">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                <input
                  type="text"
                  value={sidebarQuery}
                  onChange={(e) => setSidebarQuery(e.target.value)}
                  placeholder="Поиск по @username..."
                  className="h-10 w-full rounded-xl border border-white/[0.08] bg-black/50 pl-9 pr-8 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/25 focus:outline-none"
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

              <button
                type="button"
                onClick={() => setPlusMenuOpen((v) => !v)}
                aria-label="Новое действие: создать группу или написать участнику"
                title="Создать группу или написать по @username"
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all active:scale-95 ${
                  plusMenuOpen
                    ? 'border-white bg-white text-black'
                    : 'border-white/[0.1] bg-white/[0.05] text-white hover:border-white/[0.22] hover:bg-white/[0.12]'
                }`}
              >
                <Plus className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* '+' Popover Menu */}
            {plusMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setPlusMenuOpen(false)}
                />
                <div className="absolute right-3.5 top-15 z-30 w-64 overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0B0B10]/96 p-1.5 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.95)] backdrop-blur-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      setPlusMenuOpen(false);
                      setCreateGroupOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-white transition-colors hover:bg-white/[0.08]"
                  >
                    <span className="flex h-7.5 w-7.5 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.05]">
                      <Users className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="font-medium text-white">Создать группу</p>
                      <p className="text-[11px] text-neutral-400">
                        Название, аватар и участники
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPlusMenuOpen(false);
                      setContactModalOpen(true);
                    }}
                    className="mt-0.5 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-white transition-colors hover:bg-white/[0.08]"
                  >
                    <span className="flex h-7.5 w-7.5 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.05]">
                      <UserPlus className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="font-medium text-white">Написать по @username</p>
                      <p className="text-[11px] text-neutral-400">
                        Найти и добавить контакт
                      </p>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Dialogs Scroll List */}
          <div className="flex-1 overflow-y-auto p-2">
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
                          openDialog({ type: 'dm', username: user.username });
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
                  Чаты и группы
                </p>

                {unpinnedDialogs.length === 0 ? (
                  <p className="px-2.5 py-4 text-[12px] leading-relaxed text-neutral-500">
                    Нажмите «+» сверху, чтобы создать групповой чат или написать участнику по @username.
                  </p>
                ) : (
                  <div className="space-y-1">{unpinnedDialogs.map(renderDialogRow)}</div>
                )}
              </>
            )}
          </div>
        </aside>

        {/* RIGHT PANE: Active Chat Window (Mobile: full screen ONLY when mobilePane === 'chat') */}
        <section
          className={`min-h-0 flex-col md:flex ${
            mobilePane === 'chat' ? 'flex' : 'hidden'
          }`}
        >
          {/* Chat Header with Mobile '← Назад' button */}
          <div className="flex items-center justify-between gap-2.5 border-b border-white/[0.06] bg-white/[0.02] px-3.5 py-3 sm:px-5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobilePane('list')}
                aria-label="Назад к списку чатов"
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.05] px-2.5 text-[12.5px] font-medium text-white transition-colors hover:bg-white/[0.12] md:hidden"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Назад</span>
              </button>

              {activeTarget.type === 'support' && (
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] text-white">
                    <Headphones className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-[15px] font-semibold text-white">
                      Поддержка VesperX
                    </h2>
                    <p className="truncate text-[12px] text-neutral-400">
                      Помощь по платформе, сделкам и настройкам
                    </p>
                  </div>
                </div>
              )}

              {activeTarget.type === 'community' && (
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] text-white">
                    <Users className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-[15px] font-semibold text-white">
                      Общий чат VesperX
                    </h2>
                    <p className="truncate text-[12px] text-neutral-400">
                      {platformUsers.length} участников · Realtime
                    </p>
                  </div>
                </div>
              )}

              {activeTarget.type === 'group' && activeGroup && (
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9.5 w-9.5 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.06] text-white">
                    {activeGroup.avatarUrl ? (
                      <img
                        src={activeGroup.avatarUrl}
                        alt={activeGroup.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Users className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-[15px] font-semibold text-white">
                      {activeGroup.name}
                    </h2>
                    <p className="truncate text-[12px] text-neutral-400">
                      Группа · {activeGroup.memberIds.length} участников
                    </p>
                  </div>
                </div>
              )}

              {activeTarget.type === 'dm' && activeDmUser && (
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
                      @{activeDmUser.username}
                    </p>
                  </div>
                </button>
              )}
            </div>

            {/* Right Header Actions */}
            {activeTarget.type === 'support' && (
              <button
                type="button"
                onClick={() => {
                  onClearSupportMessages();
                  onNotify('История поддержки очищена');
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-[12px] font-medium text-neutral-400 transition-colors hover:bg-white/[0.08] hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Очистить</span>
              </button>
            )}

            {activeTarget.type === 'dm' && activeDmUser && (
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onToggleFriend(activeDmUser.username)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[12px] font-medium transition-colors active:scale-[0.98] ${
                    isActiveDmFriend
                      ? 'border-white/[0.14] bg-white/[0.08] text-white'
                      : 'border-white/[0.08] bg-white/[0.03] text-neutral-300 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {isActiveDmFriend ? (
                    <UserCheck className="h-3.5 w-3.5" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {isActiveDmFriend ? 'В друзьях' : 'В друзья'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenUserProfile(activeDmUser.username)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5 text-[12px] font-medium text-neutral-200 transition-colors hover:border-white/[0.18] hover:bg-white/[0.1] hover:text-white active:scale-[0.98]"
                >
                  <User className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Профиль</span>
                </button>
              </div>
            )}
          </div>

          {/* Messages Stream */}
          <div ref={scrollRef} className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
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
                        className={`max-w-[86%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed sm:max-w-[74%] ${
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
                        : activeTarget.type === 'group' && activeGroup
                          ? `Группа «${activeGroup.name}» готова к общению`
                          : activeDmUser
                            ? `Начните диалог с ${activeDmUser.name}`
                            : 'Выберите диалог'}
                    </p>
                    <p className="mt-1 max-w-sm text-[13px] text-neutral-500">
                      Отправьте текстовое сообщение, фото, файл или запишите голосовое — всё синхронизируется мгновенно.
                    </p>
                  </div>
                ) : (
                  currentRoomMessages.map((msg) => {
                    const isMe = Boolean(msg.isCurrentUser);
                    const showAuthorHeader =
                      (activeTarget.type === 'community' || activeTarget.type === 'group') &&
                      !isMe;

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
                          className={`max-w-[86%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed sm:max-w-[74%] ${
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
            <div className="flex flex-wrap gap-2 border-t border-white/[0.06] bg-black/35 px-4 py-2.5 sm:px-5">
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

          {/* Composer Bar */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-white/[0.06] bg-white/[0.02] px-3 py-3 sm:px-4"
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
              <div className="flex flex-1 items-center justify-between gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
                  <span className="font-mono text-[13px] font-medium tabular-nums text-white">
                    Запись {formatDuration(recordingSeconds)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => stopVoiceRecording(true)}
                    className="rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[12px] text-neutral-300 hover:text-white"
                  >
                    Отмена
                  </button>
                  <button
                    type="button"
                    onClick={() => stopVoiceRecording(false)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1 text-[12px] font-semibold text-black hover:bg-neutral-200"
                  >
                    <Square className="h-3 w-3 fill-black" />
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
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-neutral-400 transition-colors hover:bg-white/[0.09] hover:text-white"
                >
                  <ImagePlus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Прикрепить файл"
                  title="Прикрепить файл"
                  className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-neutral-400 transition-colors hover:bg-white/[0.09] hover:text-white"
                >
                  <Paperclip className="h-4 w-4" />
                </button>

                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Написать сообщение..."
                  className="h-10 min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-black/50 px-3.5 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/25 focus:outline-none"
                />

                {draft.trim() || pendingAttachments.length > 0 ? (
                  <button
                    type="submit"
                    disabled={sending}
                    aria-label="Отправить"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-black transition-all hover:bg-neutral-200 active:scale-95 disabled:opacity-50"
                  >
                    {sending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void startVoiceRecording()}
                    aria-label="Записать голосовое сообщение"
                    title="Записать голосовое сообщение"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.05] text-neutral-200 transition-colors hover:bg-white/[0.12] hover:text-white"
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                )}
              </>
            )}
          </form>
        </section>
      </div>

      {/* Modal 1: Create Group Chat */}
      {createGroupOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setCreateGroupOpen(false)}
        >
          <div
            className="vesper-glass w-full max-w-[460px] rounded-3xl !bg-[#0A0A0E]/96 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
              <div>
                <h3 className="font-display text-[18px] font-bold text-white">
                  Создать группу
                </h3>
                <p className="text-[12.5px] text-neutral-400">
                  Общая комната в Realtime-чатах VesperX
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateGroupOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateGroupSubmit} className="mt-4 space-y-4">
              {/* Group Avatar + Name */}
              <div className="flex items-center gap-3.5">
                <input
                  ref={groupAvatarInputRef}
                  type="file"
                  accept="image/*,.gif"
                  className="hidden"
                  onChange={handleGroupAvatarPicked}
                />
                <button
                  type="button"
                  onClick={() => groupAvatarInputRef.current?.click()}
                  title="Загрузить аватар группы (PNG, JPG, GIF)"
                  className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-white/[0.2] bg-white/[0.04] text-neutral-400 transition-colors hover:border-white/40 hover:text-white"
                >
                  {groupAvatarPreview ? (
                    <img
                      src={groupAvatarPreview}
                      alt="Аватар группы"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Camera className="h-5 w-5" />
                  )}
                </button>
                <div className="flex-1">
                  <label className="text-[11.5px] text-neutral-400">Название группы</label>
                  <input
                    type="text"
                    required
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="Например: Фронтенд-команда"
                    className="mt-1 h-10 w-full rounded-xl border border-white/[0.09] bg-black/55 px-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                  />
                </div>
              </div>

              {/* Invite Members by @username */}
              <div>
                <div className="flex items-center justify-between text-[11.5px] text-neutral-400">
                  <span>Добавить участников по @username</span>
                  <span className="font-mono text-white">
                    Выбрано: {selectedGroupMemberIds.length}
                  </span>
                </div>
                <div className="relative mt-1.5">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                  <input
                    type="text"
                    value={groupMemberSearch}
                    onChange={(e) => setGroupMemberSearch(e.target.value)}
                    placeholder="Найти по @username или имени..."
                    className="h-9.5 w-full rounded-xl border border-white/[0.08] bg-black/50 pl-9 pr-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                  />
                </div>

                <div className="mt-2 max-h-44 space-y-1 overflow-y-auto rounded-2xl border border-white/[0.06] bg-black/35 p-1.5">
                  {groupCandidateUsers.length === 0 ? (
                    <p className="py-4 text-center text-[12px] text-neutral-500">
                      Участники не найдены
                    </p>
                  ) : (
                    groupCandidateUsers.map((u) => {
                      const picked = selectedGroupMemberIds.includes(u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() =>
                            setSelectedGroupMemberIds((prev) =>
                              picked ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                            )
                          }
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition-colors ${
                            picked ? 'bg-white/[0.12]' : 'hover:bg-white/[0.05]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-white">
                              {u.name}
                            </p>
                            <p className="truncate font-mono text-[11px] text-neutral-400">
                              @{u.username}
                            </p>
                          </div>
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                              picked
                                ? 'border-white bg-white text-black'
                                : 'border-white/20 text-transparent'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingGroup || groupName.trim().length < 2}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white text-[13.5px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
              >
                {creatingGroup ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Users className="h-4 w-4" />
                )}
                Создать групповой чат
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Write by @username / Add Contact */}
      {contactModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setContactModalOpen(false)}
        >
          <div
            className="vesper-glass w-full max-w-[460px] rounded-3xl !bg-[#0A0A0E]/96 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
              <div>
                <h3 className="font-display text-[18px] font-bold text-white">
                  Написать по @username
                </h3>
                <p className="text-[12.5px] text-neutral-400">
                  Найдите участника VesperX или добавьте в контакты
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContactModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                type="text"
                autoFocus
                value={contactQuery}
                onChange={(e) => setContactQuery(e.target.value)}
                placeholder="Введите @username или имя..."
                className="h-10.5 w-full rounded-xl border border-white/[0.1] bg-black/55 pl-9 pr-3 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/25 focus:outline-none"
              />
            </div>

            <div className="mt-3 max-h-72 space-y-1.5 overflow-y-auto">
              {modalContactResults.length === 0 ? (
                <p className="py-8 text-center text-[13px] text-neutral-500">
                  Участники по запросу «{contactQuery}» не найдены
                </p>
              ) : (
                modalContactResults.map((user) => {
                  const isFriend = friendUsernames.includes(user.username);
                  return (
                    <div
                      key={user.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.06] text-[11.5px] font-semibold text-white">
                          {user.avatarUrl ? (
                            <img
                              src={user.avatarUrl}
                              alt={user.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            getInitials(user.name)
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-white">
                            {user.name}
                          </p>
                          <p className="truncate font-mono text-[11.5px] text-neutral-400">
                            @{user.username}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleFriend(user.username)}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                            isFriend
                              ? 'border-white/25 bg-white/15 text-white'
                              : 'border-white/10 bg-white/[0.04] text-neutral-300 hover:bg-white/[0.1] hover:text-white'
                          }`}
                          title={isFriend ? 'В друзьях' : 'Добавить в контакты'}
                        >
                          {isFriend ? (
                            <UserCheck className="h-3.5 w-3.5" />
                          ) : (
                            <UserPlus className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setContactModalOpen(false);
                            openDialog({ type: 'dm', username: user.username });
                          }}
                          className="rounded-lg bg-white px-3 py-1.5 text-[12px] font-semibold text-black hover:bg-neutral-200"
                        >
                          Написать
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox for Images */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          onClick={() => setLightboxSrc(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/70 text-white hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxSrc}
            alt="Просмотр вложения"
            className="max-h-[86vh] max-w-[92vw] rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
