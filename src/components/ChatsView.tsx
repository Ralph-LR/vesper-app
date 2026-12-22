import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  BarChart2,
  Camera,
  Check,
  Code2,
  Crown,
  Download,
  ExternalLink,
  FileText,
  Hash,
  Headphones,
  Link2,
  Loader2,
  MapPin,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  Send,
  Settings,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ChatCompanyCard,
  ChatRoom,
  PlatformUser,
  RealtimeChatMessage,
  SupportAttachment,
  UserProfile,
} from '../types';
import {
  buildDmRoomId,
  compressImageToDataUrl,
  GENERAL_ROOM_ID,
  normalizeTelegramUrl,
  readFileAsDataUrl,
  safeHref,
  safeMediaUrl,
  SUPPORT_ROOM_ID,
  uploadMediaOrFallback,
} from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { getCityLabel } from '../utils/i18n';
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
  chatRooms?: ChatRoom[];
  roomMessages: Record<string, RealtimeChatMessage[]>;
  profile: UserProfile;
  onOpenOrCreateDm?: (targetUser: PlatformUser) => Promise<{ roomId: string; error?: string }>;
  onCreateGroupRoom?: (params: {
    name: string;
    memberIds: string[];
    avatarUrl?: string;
    avatarFile?: File | null;
  }) => Promise<{ roomId?: string; error?: string }>;
  onUpdateGroupRoom?: (params: {
    roomId: string;
    name?: string;
    description?: string;
    avatarUrl?: string;
    addMemberId?: string;
  }) => Promise<{ error?: string }>;
  onSendRoomMessage: (params: {
    roomId: string;
    content: string;
    attachments?: SupportAttachment[];
    companyCard?: ChatCompanyCard;
  }) => Promise<{ error?: string }>;
  onNotify: (message: string) => void;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_INLINE_FILE_BYTES = 3 * 1024 * 1024;
const URL_SPLIT_RE = /(https?:\/\/[^\s<>"']+)/gi;

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '1 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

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

function formatTime(iso: string, lang: 'ru' | 'en'): string {
  try {
    return new Date(iso).toLocaleTimeString(lang === 'en' ? 'en-US' : 'ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatDateBadge(
  iso: string,
  lang: 'ru' | 'en',
  todayLabel: string,
  yesterdayLabel: string
): string {
  try {
    const date = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return todayLabel;
    if (date.toDateString() === yesterday.toDateString()) return yesterdayLabel;

    return date.toLocaleDateString(lang === 'en' ? 'en-US' : 'ru-RU', {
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
  chatRooms = [],
  roomMessages,
  profile,
  onOpenOrCreateDm,
  onCreateGroupRoom,
  onUpdateGroupRoom,
  onSendRoomMessage,
  onNotify,
}) => {
  const { language, copy } = useLanguage();
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [mobileShowFeed, setMobileShowFeed] = useState<boolean>(false);
  const [sidebarSearch, setSidebarSearch] = useState('');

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

  // Create group modal state
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [groupNameInput, setGroupNameInput] = useState('');
  const [groupAvatarPreview, setGroupAvatarPreview] = useState('');
  const [groupAvatarFile, setGroupAvatarFile] = useState<File | null>(null);
  const [groupMemberSearch, setGroupMemberSearch] = useState('');
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupError, setGroupError] = useState<string | null>(null);

  // Group settings editor state
  const [editGroupName, setEditGroupName] = useState('');
  const [editGroupDesc, setEditGroupDesc] = useState('');
  const [editGroupAvatar, setEditGroupAvatar] = useState('');
  const [addMemberQuery, setAddMemberQuery] = useState('');
  const [savingGroupSettings, setSavingGroupSettings] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const createGroupAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const groupAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);

  // Merge current profile into known users map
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
      role: profile.senderRole || (language === 'en' ? 'Web Developer' : 'Веб-разработчик'),
      city: profile.city || 'Россия',
      level: byId.get(profile.id)?.level ?? 1,
      rankTitle: byId.get(profile.id)?.rankTitle ?? (language === 'en' ? 'Member' : 'Участник'),
      casesCount: byId.get(profile.id)?.casesCount ?? 0,
      bio: profile.bio ?? '',
      skills: byId.get(profile.id)?.skills ?? [],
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
  }, [platformUsers, profile, language]);

  // Normalized rooms list with fallback General + Support rooms
  const rooms = useMemo<ChatRoom[]>(() => {
    const base = [...chatRooms];
    if (!base.some((r) => r.id === GENERAL_ROOM_ID)) {
      base.unshift({
        id: GENERAL_ROOM_ID,
        type: 'general',
        name: copy.chats.generalChatTitle,
        memberIds: usersMap.list.map((u) => u.id),
        createdAt: new Date(0).toISOString(),
      });
    }
    if (!base.some((r) => r.id === SUPPORT_ROOM_ID)) {
      const idx = base.findIndex((r) => r.id === GENERAL_ROOM_ID);
      base.splice(idx + 1, 0, {
        id: SUPPORT_ROOM_ID,
        type: 'support',
        name: language === 'en' ? 'Support' : 'Поддержка',
        description:
          language === 'en'
            ? 'Direct line to VesperX team'
            : 'Прямой канал связи с командой VesperX',
        memberIds: [profile.id],
        createdAt: new Date(1).toISOString(),
      });
    }
    return base;
  }, [chatRooms, usersMap.list, copy.chats.generalChatTitle, language, profile.id]);

  const activeRoom = useMemo<ChatRoom | null>(
    () => (activeRoomId ? rooms.find((r) => r.id === activeRoomId) ?? null : null),
    [rooms, activeRoomId]
  );

  const messages = useMemo(
    () => (activeRoom ? roomMessages[activeRoom.id] ?? [] : []),
    [roomMessages, activeRoom]
  );

  // Sync group settings fields when opening a group room
  useEffect(() => {
    if (activeRoom && activeRoom.type === 'group') {
      setEditGroupName(activeRoom.name);
      setEditGroupDesc(activeRoom.description ?? '');
      setEditGroupAvatar(activeRoom.avatarUrl ?? '');
      setAddMemberQuery('');
    }
  }, [activeRoom?.id, activeRoom?.name, activeRoom?.description, activeRoom?.avatarUrl, activeRoom?.type]);

  // Filter users for sidebar @username search
  const matchedSearchUsers = useMemo(() => {
    const clean = sidebarSearch.trim().replace(/^@+/, '').toLowerCase();
    if (!clean) return [];
    return usersMap.list
      .filter((u) => u.id !== profile.id)
      .filter(
        (u) =>
          u.username.toLowerCase().includes(clean) ||
          u.name.toLowerCase().includes(clean) ||
          u.city.toLowerCase().includes(clean)
      )
      .slice(0, 12);
  }, [sidebarSearch, usersMap.list, profile.id]);

  // Filter existing rooms when searching
  const filteredRooms = useMemo(() => {
    const clean = sidebarSearch.trim().replace(/^@+/, '').toLowerCase();
    if (!clean) return rooms;
    return rooms.filter((r) => {
      if (r.type === 'general' || r.type === 'support') return true;
      const roomName = r.name.toLowerCase();
      const peerUsername = r.peerUser?.username.toLowerCase() ?? '';
      return roomName.includes(clean) || peerUsername.includes(clean);
    });
  }, [rooms, sidebarSearch]);

  const dmRooms = useMemo(
    () => filteredRooms.filter((r) => r.type === 'dm'),
    [filteredRooms]
  );
  const groupRooms = useMemo(
    () => filteredRooms.filter((r) => r.type === 'group'),
    [filteredRooms]
  );
  const generalRoom = useMemo(
    () => filteredRooms.find((r) => r.type === 'general') ?? null,
    [filteredRooms]
  );
  const supportRoom = useMemo(
    () => filteredRooms.find((r) => r.type === 'support') ?? null,
    [filteredRooms]
  );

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
      if (found && found.id !== profile.id) {
        if (onOpenOrCreateDm) {
          void onOpenOrCreateDm(found).then(({ roomId }) => {
            setActiveRoomId(roomId);
            setMobileShowFeed(true);
          });
        } else {
          setActiveRoomId(buildDmRoomId(profile.id, found.id));
          setMobileShowFeed(true);
        }
      }
    } else if (initialTarget?.type === 'support') {
      setActiveRoomId(SUPPORT_ROOM_ID);
      setMobileShowFeed(true);
    }
  }, [initialTarget, usersMap.byUsername, profile.id, onOpenOrCreateDm]);

  // Scroll only the internal message feed container (never the outer window/header)
  useEffect(() => {
    if (!activeRoom) return;
    const container = feedContainerRef.current;
    if (!container) return;
    container.scrollTo({
      top: container.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages.length, activeRoom?.id]);

  // Escape closes modals / lightbox
  useEffect(() => {
    if (!selectedUser && !lightboxImage && !groupModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxImage) setLightboxImage(null);
        else if (groupModalOpen) setGroupModalOpen(false);
        else if (selectedUser) setSelectedUser(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedUser, lightboxImage, groupModalOpen]);

  const handleSelectRoom = (roomId: string) => {
    setActiveRoomId(roomId);
    setMobileShowFeed(true);
    setMembersOpen(false);
    window.requestAnimationFrame(() => composerInputRef.current?.focus());
  };

  const handleStartDmWithUser = async (targetUser: PlatformUser) => {
    if (!targetUser || targetUser.id === profile.id) return;
    if (onOpenOrCreateDm) {
      const res = await onOpenOrCreateDm(targetUser);
      if (res.error) {
        onNotify(res.error);
        return;
      }
      setActiveRoomId(res.roomId);
    } else {
      setActiveRoomId(buildDmRoomId(profile.id, targetUser.id));
    }
    setSidebarSearch('');
    setSelectedUser(null);
    setMobileShowFeed(true);
    window.requestAnimationFrame(() => composerInputRef.current?.focus());
  };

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
      name: msg.senderName || 'VesperX',
      role: msg.senderRole || '',
      city: msg.senderCity || 'Россия',
      level: msg.senderLevel || 1,
      rankTitle: '',
      casesCount: 0,
      bio: '',
      skills: [],
      avatarUrl: msg.senderAvatarUrl,
      online: false,
    };
  };

  const handlePickFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingImage(true);
    try {
      const nextItems: SupportAttachment[] = [];
      for (const file of Array.from(files).slice(0, 4)) {
        if (file.size > MAX_FILE_BYTES) {
          onNotify(
            language === 'en'
              ? `"${file.name}" exceeds 10 MB limit`
              : `Файл «${file.name}» превышает лимит 10 МБ`
          );
          continue;
        }

        const lowerName = file.name.toLowerCase();
        const isSafeImage =
          file.type.startsWith('image/') &&
          file.type !== 'image/svg+xml' &&
          !lowerName.endsWith('.svg');

        let mediaUrl = '';
        try {
          mediaUrl = await uploadMediaOrFallback(
            file,
            `chat/${profile.id}`,
            file.name,
            MAX_FILE_BYTES
          );
          if (isSafeImage && mediaUrl.startsWith('data:image/')) {
            const compressed = await compressImageToDataUrl(file, 1080, 0.78);
            if (compressed) mediaUrl = compressed;
          }
        } catch (err) {
          if (isSafeImage) {
            mediaUrl =
              (await compressImageToDataUrl(file, 1080, 0.78)) ||
              (await readFileAsDataUrl(file));
          } else if (file.size <= MAX_INLINE_FILE_BYTES) {
            mediaUrl = await readFileAsDataUrl(file);
          } else {
            onNotify(
              err instanceof Error
                ? err.message
                : language === 'en'
                  ? `Could not upload "${file.name}"`
                  : `Не удалось загрузить файл «${file.name}»`
            );
            continue;
          }
        }

        if (!isSafeImage && mediaUrl.startsWith('data:') && file.size > MAX_INLINE_FILE_BYTES) {
          onNotify(
            language === 'en'
              ? `"${file.name}" is too large for inline attachment (max 3 MB)`
              : `Файл «${file.name}» слишком большой для отправки (лимит 3 МБ)`
          );
          continue;
        }

        const validated = safeMediaUrl(mediaUrl);
        if (!validated) {
          onNotify(
            language === 'en'
              ? `File type "${file.name}" is not permitted for safety reasons`
              : `Тип файла «${file.name}» заблокирован из соображений безопасности`
          );
          continue;
        }

        nextItems.push({
          id: `${isSafeImage ? 'img' : 'file'}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name || (isSafeImage ? 'image.png' : 'file'),
          sizeLabel: formatFileSize(file.size),
          mimeType: file.type || (isSafeImage ? 'image/png' : 'application/octet-stream'),
          isImage: isSafeImage,
          dataUrl: validated,
        });
      }

      if (nextItems.length > 0) {
        setPendingAttachments((prev) => [...prev, ...nextItems].slice(0, 6));
      }
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : language === 'en'
            ? 'Failed to attach file'
            : 'Не удалось прикрепить файл'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAddProjectLink = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = safeHref(projectUrlInput.trim());
    if (!cleaned) {
      onNotify(
        language === 'en'
          ? 'Enter a valid project URL (e.g. https://example.com)'
          : 'Введите корректную ссылку на проект (например, https://example.ru)'
      );
      return;
    }

    const label = projectTitleInput.trim() || formatLinkDisplay(cleaned);
    setPendingAttachments((prev) => [
      ...prev.slice(0, 5),
      {
        id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: label,
        sizeLabel: copy.chats.attachProjectBtn,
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
    if (!activeRoom) return;
    const cleanText = draft.trim();
    if ((!cleanText && pendingAttachments.length === 0) || sending || uploadingImage) {
      return;
    }

    setSending(true);
    try {
      const res = await onSendRoomMessage({
        roomId: activeRoom.id,
        content: cleanText,
        attachments: pendingAttachments.length > 0 ? pendingAttachments : undefined,
      });

      if (res.error) {
        onNotify(res.error);
        return;
      }

      setDraft('');
      setPendingAttachments([]);
      setLinkComposerOpen(false);
      window.requestAnimationFrame(() => composerInputRef.current?.focus());
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : language === 'en'
            ? 'Failed to send message'
            : 'Не удалось отправить сообщение'
      );
    } finally {
      setSending(false);
    }
  };

  const handleCreateGroupAvatarFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify(
        language === 'en'
          ? 'Select an image file (PNG, JPG, WebP, GIF).'
          : 'Выберите изображение (PNG, JPG, WebP, GIF).'
      );
      return;
    }
    const dataUrl = await compressImageToDataUrl(file, 360, 0.8);
    if (dataUrl) {
      setGroupAvatarPreview(dataUrl);
      setGroupAvatarFile(file);
    }
  };

  const handleCreateGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGroupError(null);
    const cleanName = groupNameInput.trim();
    if (cleanName.length < 2) {
      setGroupError(
        language === 'en'
          ? 'Enter a group name (minimum 2 characters).'
          : 'Укажите название группы (минимум 2 символа).'
      );
      return;
    }
    if (!onCreateGroupRoom) return;

    setCreatingGroup(true);
    const res = await onCreateGroupRoom({
      name: cleanName,
      memberIds: selectedGroupMemberIds,
      avatarUrl: groupAvatarPreview || undefined,
      avatarFile: groupAvatarFile,
    });
    setCreatingGroup(false);

    if (res.error) {
      setGroupError(res.error);
      onNotify(res.error);
      return;
    }

    if (res.roomId) {
      setActiveRoomId(res.roomId);
      setMobileShowFeed(true);
    }
    setGroupNameInput('');
    setGroupAvatarPreview('');
    setGroupAvatarFile(null);
    setSelectedGroupMemberIds([]);
    setGroupMemberSearch('');
    setGroupModalOpen(false);
    onNotify(language === 'en' ? 'Group chat created' : 'Групповой чат создан');
  };

  const toggleGroupMember = (userId: string) => {
    setSelectedGroupMemberIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const groupCandidateUsers = useMemo(() => {
    const clean = groupMemberSearch.trim().replace(/^@+/, '').toLowerCase();
    return usersMap.list
      .filter((u) => u.id !== profile.id)
      .filter(
        (u) =>
          !clean ||
          u.username.toLowerCase().includes(clean) ||
          u.name.toLowerCase().includes(clean)
      );
  }, [usersMap.list, profile.id, groupMemberSearch]);

  const handleSaveGroupSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || activeRoom.type !== 'group' || !onUpdateGroupRoom) return;
    setSavingGroupSettings(true);
    const res = await onUpdateGroupRoom({
      roomId: activeRoom.id,
      name: editGroupName.trim(),
      description: editGroupDesc.trim(),
      avatarUrl: editGroupAvatar.trim(),
    });
    setSavingGroupSettings(false);
    if (res.error) {
      onNotify(res.error);
      return;
    }
    onNotify(language === 'en' ? 'Group settings saved' : 'Настройки группы сохранены');
  };

  const handleGroupAvatarFile = async (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const dataUrl = await compressImageToDataUrl(file, 360, 0.8);
    if (dataUrl) {
      setEditGroupAvatar(dataUrl);
    }
  };

  const handleAddMemberToGroup = async (user: PlatformUser) => {
    if (!activeRoom || activeRoom.type !== 'group' || !onUpdateGroupRoom) return;
    const res = await onUpdateGroupRoom({
      roomId: activeRoom.id,
      addMemberId: user.id,
    });
    if (res.error) {
      onNotify(res.error);
      return;
    }
    setAddMemberQuery('');
    onNotify(
      language === 'en'
        ? `@${user.username} added to group`
        : `@${user.username} добавлен в группу`
    );
  };

  const activeRoomParticipants = useMemo(() => {
    if (!activeRoom) return [];
    if (activeRoom.type === 'general') return usersMap.list;
    const setIds = new Set(activeRoom.memberIds);
    return usersMap.list.filter((u) => setIds.has(u.id));
  }, [activeRoom, usersMap.list]);

  const addableGroupCandidates = useMemo(() => {
    if (!activeRoom || activeRoom.type !== 'group') return [];
    const clean = addMemberQuery.trim().replace(/^@+/, '').toLowerCase();
    if (!clean) return [];
    const existingIds = new Set(activeRoom.memberIds);
    return usersMap.list
      .filter((u) => !existingIds.has(u.id))
      .filter(
        (u) =>
          u.username.toLowerCase().includes(clean) ||
          u.name.toLowerCase().includes(clean)
      )
      .slice(0, 6);
  }, [activeRoom, addMemberQuery, usersMap.list]);

  const selectedUserTelegramHref = selectedUser
    ? normalizeTelegramUrl(selectedUser.telegramUrl)
    : undefined;
  const selectedUserPortfolioHref = selectedUser
    ? safeHref(selectedUser.portfolioUrl)
    : undefined;

  const composerPlaceholder = !activeRoom
    ? ''
    : activeRoom.type === 'general'
      ? copy.chats.composerPlaceholderGeneral
      : activeRoom.type === 'support'
        ? language === 'en'
          ? 'Describe your question or issue...'
          : 'Опишите вопрос или проблему...'
        : activeRoom.type === 'dm'
          ? copy.chats.composerPlaceholderDm
          : copy.chats.composerPlaceholderGroup;

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-20 pt-4 sm:px-6 md:pb-8 md:pt-5 lg:px-8">
      <div className="flex h-[calc(100dvh-160px)] min-h-[460px] max-h-[820px] overflow-hidden rounded-2xl border border-[#27272a] bg-[#09090b]/95 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl md:h-[calc(100dvh-104px)]">
        {/* LEFT COLUMN: CHAT LIST & @USERNAME SEARCH */}
        <aside
          className={`${
            mobileShowFeed ? 'hidden md:flex' : 'flex'
          } w-full shrink-0 flex-col border-r border-[#27272a] bg-[#0c0c10] md:w-[310px] lg:w-[335px]`}
        >
          {/* Sidebar Header */}
          <div className="border-b border-[#27272a] px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[16px] font-bold text-white">
                {copy.chats.sidebarTitle}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setGroupError(null);
                  setGroupModalOpen(true);
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 text-[12px] font-medium text-white transition-colors hover:bg-white/[0.14]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{copy.chats.createGroupBtn.replace(/^\+\s*/, '')}</span>
              </button>
            </div>

            {/* Search by @username or name */}
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
              <input
                type="text"
                value={sidebarSearch}
                onChange={(e) => setSidebarSearch(e.target.value)}
                placeholder={copy.chats.searchPlaceholder}
                className="h-9 w-full rounded-xl border border-[#27272a] bg-[#121212] pl-9 pr-8 text-[12.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
              />
              {sidebarSearch && (
                <button
                  type="button"
                  onClick={() => setSidebarSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Rooms + Search Results */}
          <div className="flex-1 space-y-4 overflow-y-auto p-2.5">
            {/* Search Users Results for Starting DM */}
            {sidebarSearch.trim().length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
                  {copy.chats.searchUsersHeading}
                </p>
                {matchedSearchUsers.length === 0 ? (
                  <p className="px-2 py-2 text-[12px] text-neutral-500">
                    {language === 'en' ? 'No users found' : 'Участники не найдены'}
                  </p>
                ) : (
                  <div className="space-y-1">
                    {matchedSearchUsers.map((user) => (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => void handleStartDmWithUser(user)}
                        className="flex w-full items-center gap-2.5 rounded-xl border border-transparent px-2.5 py-2 text-left transition-colors hover:border-[#27272a] hover:bg-white/[0.05]"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#27272a] bg-[#121212] text-[11px] font-bold text-white">
                          {user.avatarUrl ? (
                            <img src={user.avatarUrl} alt={user.name} className="h-full w-full object-cover" />
                          ) : (
                            getInitials(user.name)
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <span className="truncate text-[13px] font-semibold text-white">
                              {user.name}
                            </span>
                            {(user.isVerified ?? user.badges?.includes('verified')) && (
                              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                            )}
                          </div>
                          <p className="truncate font-mono text-[11px] text-neutral-400">
                            @{user.username}
                          </p>
                        </div>
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Pinned General Community Chat & Support */}
            <div className="space-y-1">
              {generalRoom && (
                <button
                  type="button"
                  onClick={() => handleSelectRoom(generalRoom.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    activeRoom?.id === generalRoom.id
                      ? 'border-white/20 bg-white/[0.09]'
                      : 'border-transparent hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#27272a] bg-[#121212] text-white">
                    <Hash className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-[13.5px] font-semibold text-white">
                        {copy.chats.generalChatTitle}
                      </span>
                      {generalRoom.lastMessageAt && (roomMessages[generalRoom.id]?.length ?? 0) > 0 && (
                        <span className="shrink-0 font-mono text-[10px] text-neutral-500">
                          {formatTime(generalRoom.lastMessageAt, language)}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-neutral-400">
                      {generalRoom.lastMessageText || copy.chats.generalChatSubtitle}
                    </p>
                  </div>
                </button>
              )}

              {supportRoom && (
                <button
                  type="button"
                  onClick={() => handleSelectRoom(supportRoom.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    activeRoom?.id === supportRoom.id
                      ? 'border-white/20 bg-white/[0.09]'
                      : 'border-transparent hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-300">
                    <Headphones className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-[13.5px] font-semibold text-white">
                        {language === 'en' ? 'Support' : 'Поддержка'}
                      </span>
                      {supportRoom.lastMessageAt && (roomMessages[supportRoom.id]?.length ?? 0) > 0 && (
                        <span className="shrink-0 font-mono text-[10px] text-neutral-500">
                          {formatTime(supportRoom.lastMessageAt, language)}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-neutral-400">
                      {supportRoom.lastMessageText ||
                        (language === 'en' ? 'Direct line to VesperX team' : 'Связь с командой VesperX')}
                    </p>
                  </div>
                </button>
              )}
            </div>

            {/* Direct Messages */}
            {dmRooms.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
                  {copy.chats.dmSectionTitle}
                </p>
                <div className="space-y-1">
                  {dmRooms.map((room) => {
                    const isSelected = activeRoom?.id === room.id;
                    return (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => handleSelectRoom(room.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                          isSelected
                            ? 'border-white/20 bg-white/[0.09]'
                            : 'border-transparent hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#27272a] bg-[#121212] text-[12px] font-bold text-white">
                          {room.avatarUrl ? (
                            <img src={room.avatarUrl} alt={room.name} className="h-full w-full object-cover" />
                          ) : (
                            getInitials(room.name)
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate text-[13.5px] font-semibold text-white">
                              {room.name}
                            </span>
                            {room.lastMessageAt && (roomMessages[room.id]?.length ?? 0) > 0 && (
                              <span className="shrink-0 font-mono text-[10px] text-neutral-500">
                                {formatTime(room.lastMessageAt, language)}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[12px] text-neutral-400">
                            {room.lastMessageText ||
                              (room.peerUser ? `@${room.peerUser.username}` : copy.chats.dmSubtitle)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Group Chats */}
            {groupRooms.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
                  {copy.chats.groupsSectionTitle}
                </p>
                <div className="space-y-1">
                  {groupRooms.map((room) => {
                    const isSelected = activeRoom?.id === room.id;
                    return (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => handleSelectRoom(room.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                          isSelected
                            ? 'border-white/20 bg-white/[0.09]'
                            : 'border-transparent hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#27272a] bg-[#121212] text-neutral-200">
                          {room.avatarUrl ? (
                            <img src={room.avatarUrl} alt={room.name} className="h-full w-full object-cover" />
                          ) : (
                            <Users className="h-4.5 w-4.5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate text-[13.5px] font-semibold text-white">
                              {room.name}
                            </span>
                            {room.lastMessageAt && (roomMessages[room.id]?.length ?? 0) > 0 && (
                              <span className="shrink-0 font-mono text-[10px] text-neutral-500">
                                {formatTime(room.lastMessageAt, language)}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[12px] text-neutral-400">
                            {room.lastMessageText ||
                              `${room.memberIds.length} ${copy.chats.groupMembersCount}`}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT COLUMN: ACTIVE CONVERSATION OR EMPTY PLACEHOLDER */}
        <div
          className={`${
            mobileShowFeed ? 'flex' : 'hidden md:flex'
          } min-w-0 flex-1 flex-col`}
        >
          {!activeRoom ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#27272a] bg-[#121212] text-neutral-400">
                <MessageSquare className="h-6 w-6" />
              </div>
              <p className="mt-4 font-display text-[17px] font-semibold text-white">
                {language === 'en'
                  ? 'Select a chat to start messaging'
                  : 'Выберите чат, чтобы начать общение'}
              </p>
              <p className="mt-1.5 max-w-xs text-[13px] text-neutral-400">
                {language === 'en'
                  ? 'Open Community chat, Support, a DM by @username, or create a group.'
                  : 'Откройте общий чат, поддержку, личку по @username или создайте группу.'}
              </p>
            </div>
          ) : (
            <>
          {/* Header */}
          <header className="flex items-center justify-between gap-3 border-b border-[#27272a] bg-[#121212]/90 px-4 py-3.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileShowFeed(false)}
                aria-label={copy.chats.backToList}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#27272a] bg-[#09090b] text-neutral-300 hover:text-white md:hidden"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              {activeRoom.type === 'dm' ? (
                <button
                  type="button"
                  onClick={() => activeRoom.peerUser && setSelectedUser(activeRoom.peerUser)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#27272a] bg-[#09090b] text-[12px] font-bold text-white"
                >
                  {activeRoom.avatarUrl ? (
                    <img src={activeRoom.avatarUrl} alt={activeRoom.name} className="h-full w-full object-cover" />
                  ) : (
                    getInitials(activeRoom.name)
                  )}
                </button>
              ) : (
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border ${
                  activeRoom.type === 'support'
                    ? 'border-sky-500/30 bg-sky-500/10 text-sky-300'
                    : 'border-[#27272a] bg-[#09090b] text-white'
                }`}>
                  {activeRoom.type === 'group' && activeRoom.avatarUrl ? (
                    <img src={activeRoom.avatarUrl} alt={activeRoom.name} className="h-full w-full object-cover" />
                  ) : activeRoom.type === 'group' ? (
                    <Users className="h-4.5 w-4.5" />
                  ) : activeRoom.type === 'support' ? (
                    <Headphones className="h-4.5 w-4.5" />
                  ) : (
                    <Hash className="h-4.5 w-4.5" />
                  )}
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate font-display text-[15.5px] font-bold text-white sm:text-[16.5px]">
                    {activeRoom.type === 'general'
                      ? copy.chats.generalChatTitle
                      : activeRoom.type === 'support'
                        ? language === 'en' ? 'Support' : 'Поддержка'
                        : activeRoom.name}
                  </h1>
                  <span className="hidden items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-300 sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    {copy.chats.liveBadge}
                  </span>
                </div>
                <p className="truncate text-[12px] text-neutral-400">
                  {activeRoom.type === 'general'
                    ? copy.chats.generalChatSubtitle
                    : activeRoom.type === 'support'
                      ? language === 'en'
                        ? 'Direct line to VesperX team'
                        : 'Прямой канал связи с командой VesperX'
                      : activeRoom.type === 'dm'
                        ? `${activeRoom.peerUser ? `@${activeRoom.peerUser.username} · ` : ''}${copy.chats.dmSubtitle}`
                        : activeRoom.description ||
                          `${activeRoomParticipants.length} ${copy.chats.groupMembersCount}`}
                </p>
              </div>
            </div>

            {activeRoom.type === 'general' || activeRoom.type === 'group' ? (
              <button
                type="button"
                onClick={() => setMembersOpen((prev) => !prev)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-medium transition-colors ${
                  membersOpen
                    ? 'border-white/30 bg-white text-black'
                    : 'border-[#27272a] bg-[#09090b] text-neutral-300 hover:border-neutral-500 hover:text-white'
                }`}
              >
                {activeRoom.type === 'group' ? (
                  <Settings className="h-3.5 w-3.5" />
                ) : (
                  <Users className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {activeRoom.type === 'group'
                    ? language === 'en' ? 'Settings' : 'Настройки'
                    : copy.chats.membersBtn}
                </span>
                <span className="font-mono text-[11.5px] opacity-80">
                  {activeRoomParticipants.length}
                </span>
              </button>
            ) : activeRoom.type === 'dm' && activeRoom.peerUser ? (
              <button
                type="button"
                onClick={() => setSelectedUser(activeRoom.peerUser!)}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[12.5px] font-medium text-neutral-300 transition-colors hover:border-neutral-500 hover:text-white"
              >
                <span>@{activeRoom.peerUser.username}</span>
              </button>
            ) : null}
          </header>

          {/* Message Feed */}
          <div ref={feedContainerRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#27272a] bg-[#121212] text-neutral-300">
                  {activeRoom.type === 'support' ? (
                    <Headphones className="h-5 w-5 text-sky-300" />
                  ) : (
                    <Sparkles className="h-5 w-5" />
                  )}
                </div>
                <p className="mt-3 font-display text-[15.5px] font-semibold text-white">
                  {activeRoom.type === 'general'
                    ? copy.chats.generalChatTitle
                    : activeRoom.type === 'support'
                      ? language === 'en' ? 'VesperX Support' : 'Поддержка VesperX'
                      : activeRoom.name}
                </p>
                <p className="mt-1 max-w-sm text-[13px] text-neutral-400">
                  {activeRoom.type === 'support'
                    ? language === 'en'
                      ? 'Send us a message with screenshots or questions — the team will reply here.'
                      : 'Напишите вопрос или прикрепите скриншот — команда ответит прямо здесь.'
                    : copy.chats.emptyFeedDesc}
                </p>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const isOwn = msg.isCurrentUser || msg.senderId === profile.id;
                const author = handleResolveMessageUser(msg);
                const prevMsg = idx > 0 ? messages[idx - 1] : null;
                const currentDay = formatDateBadge(
                  msg.createdAt,
                  language,
                  copy.chats.todayLabel,
                  copy.chats.yesterdayLabel
                );
                const prevDay = prevMsg
                  ? formatDateBadge(
                      prevMsg.createdAt,
                      language,
                      copy.chats.todayLabel,
                      copy.chats.yesterdayLabel
                    )
                  : '';
                const showDateSeparator = Boolean(currentDay && currentDay !== prevDay);
                const isGroupedWithPrev =
                  !showDateSeparator &&
                  prevMsg?.senderId === msg.senderId &&
                  new Date(msg.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() <
                    4 * 60 * 1000;

                const images = (msg.attachments ?? []).filter(
                  (a) => a.isImage && safeMediaUrl(a.dataUrl)
                );
                const projectLinks = (msg.attachments ?? []).filter(
                  (a) => !a.isImage && a.mimeType === 'text/uri-list' && safeHref(a.dataUrl)
                );
                const attachedFiles = (msg.attachments ?? []).filter(
                  (a) => !a.isImage && a.mimeType !== 'text/uri-list' && safeMediaUrl(a.dataUrl)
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
                          {msg.content && (
                            <p className="whitespace-pre-wrap break-words">
                              {renderMessageText(msg.content)}
                            </p>
                          )}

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

                          {attachedFiles.length > 0 && (
                            <div
                              className={`${
                                msg.content || images.length > 0 || projectLinks.length > 0
                                  ? 'mt-2.5'
                                  : ''
                              } space-y-1.5`}
                            >
                              {attachedFiles.map((file) => {
                                const fileHref = safeMediaUrl(file.dataUrl)!;
                                return (
                                  <a
                                    key={file.id}
                                    href={fileHref}
                                    download={file.name}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-between gap-3 rounded-xl border border-[#27272a] bg-[#09090b] px-3 py-2 text-left transition-colors hover:border-white/25 hover:bg-black"
                                  >
                                    <div className="flex min-w-0 items-center gap-2.5">
                                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-neutral-200">
                                        <FileText className="h-4 w-4" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="truncate text-[12.5px] font-semibold text-white">
                                          {file.name}
                                        </p>
                                        <p className="truncate font-mono text-[11px] text-neutral-400">
                                          {file.sizeLabel}
                                        </p>
                                      </div>
                                    </div>
                                    <Download className="h-4 w-4 shrink-0 text-neutral-400" />
                                  </a>
                                );
                              })}
                            </div>
                          )}

                          <div className="mt-1 flex items-center justify-end">
                            <span className="font-mono text-[10.5px] text-neutral-500">
                              {formatTime(msg.createdAt, language)}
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
                      {copy.chats.projectFormTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLinkComposerOpen(false)}
                      aria-label="Close"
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
                      placeholder={copy.chats.projectUrlPlaceholder}
                      className="h-9 rounded-lg border border-[#27272a] bg-[#121212] px-3 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={projectTitleInput}
                      onChange={(e) => setProjectTitleInput(e.target.value)}
                      placeholder={copy.chats.projectTitlePlaceholder}
                      className="h-9 rounded-lg border border-[#27272a] bg-[#121212] px-3 text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="h-9 rounded-lg bg-white px-3.5 text-[12.5px] font-semibold text-black transition-colors hover:bg-neutral-200"
                    >
                      {copy.chats.projectAddBtn}
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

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
                    ) : att.mimeType === 'text/uri-list' ? (
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.05] text-sky-300">
                        <Link2 className="h-4 w-4" />
                      </div>
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.05] text-neutral-200">
                        <FileText className="h-4 w-4" />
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
                      aria-label="Remove attachment"
                      className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.08] text-neutral-400 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                void handlePickFiles(e.target.files);
                e.target.value = '';
              }}
            />

            <div className="flex items-end gap-2">
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  title={copy.chats.attachScreenshotBtn}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[12.5px] font-medium text-neutral-300 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
                >
                  {uploadingImage ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Paperclip className="h-4 w-4" />
                  )}
                  <span className="hidden sm:inline">{copy.chats.attachScreenshotBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLinkComposerOpen((prev) => !prev)}
                  title={copy.chats.attachProjectBtn}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-medium transition-colors ${
                    linkComposerOpen
                      ? 'border-white/30 bg-white text-black'
                      : 'border-[#27272a] bg-[#09090b] text-neutral-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <Link2 className="h-4 w-4" />
                  <span className="hidden sm:inline">{copy.chats.attachProjectBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onNotify(
                      language === 'en'
                        ? 'Polls are coming in the next update'
                        : 'Опросы появятся в следующем обновлении'
                    )
                  }
                  title={language === 'en' ? 'Poll' : 'Опрос'}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[12.5px] font-medium text-neutral-300 transition-colors hover:border-white/25 hover:text-white"
                >
                  <BarChart2 className="h-4 w-4" />
                  <span className="hidden lg:inline">{language === 'en' ? 'Poll' : 'Опрос'}</span>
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
                placeholder={composerPlaceholder}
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
                aria-label={copy.chats.sendBtn}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">{copy.chats.sendBtn}</span>
              </button>
            </div>
          </div>
            </>
          )}
        </div>

        {/* TOGGLEABLE PARTICIPANTS & GROUP SETTINGS SIDEBAR */}
        {membersOpen && activeRoom && (activeRoom.type === 'general' || activeRoom.type === 'group') && (
          <aside className="hidden w-72 shrink-0 flex-col border-l border-[#27272a] bg-[#121212]/95 lg:flex">
            <div className="flex items-center justify-between border-b border-[#27272a] px-4 py-3.5">
              <p className="text-[12.5px] font-semibold text-white">
                {activeRoom.type === 'group'
                  ? language === 'en' ? 'Group Settings' : 'Настройки группы'
                  : `${copy.chats.membersTitle} (${activeRoomParticipants.length})`}
              </p>
              <button
                type="button"
                onClick={() => setMembersOpen(false)}
                aria-label="Close"
                className="text-neutral-500 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-3">
              {activeRoom.type === 'group' && (
                <>
                  <form
                    onSubmit={(e) => void handleSaveGroupSettings(e)}
                    onPaste={(e) => {
                      const items = e.clipboardData?.items;
                      if (!items) return;
                      for (let i = 0; i < items.length; i++) {
                        if (items[i].type.startsWith('image/')) {
                          const blob = items[i].getAsFile();
                          if (blob) {
                            e.preventDefault();
                            void handleGroupAvatarFile(blob as File);
                          }
                          break;
                        }
                      }
                    }}
                    className="space-y-2.5 rounded-xl border border-[#27272a] bg-[#09090b] p-3"
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => groupAvatarInputRef.current?.click()}
                        className="group relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#27272a] bg-[#121212] text-neutral-300"
                        title={language === 'en' ? 'Change avatar' : 'Сменить аватар'}
                      >
                        {editGroupAvatar ? (
                          <img src={editGroupAvatar} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Camera className="h-4 w-4" />
                        )}
                      </button>
                      <input
                        ref={groupAvatarInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          void handleGroupAvatarFile(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] text-neutral-400">
                          {language === 'en' ? 'Group avatar (or Ctrl+V)' : 'Аватар группы (или Ctrl+V)'}
                        </p>
                        <button
                          type="button"
                          onClick={() => groupAvatarInputRef.current?.click()}
                          className="mt-1 text-[11.5px] font-medium text-sky-400 hover:text-sky-300"
                        >
                          {language === 'en' ? 'Upload image' : 'Загрузить файл'}
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={editGroupName}
                      onChange={(e) => setEditGroupName(e.target.value)}
                      placeholder={language === 'en' ? 'Group name' : 'Название группы'}
                      className="h-9 w-full rounded-lg border border-[#27272a] bg-[#121212] px-2.5 text-[12.5px] text-white focus:border-white/30 focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      value={editGroupDesc}
                      onChange={(e) => setEditGroupDesc(e.target.value)}
                      placeholder={language === 'en' ? 'Description...' : 'Описание группы...'}
                      className="w-full resize-none rounded-lg border border-[#27272a] bg-[#121212] p-2.5 text-[12px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={savingGroupSettings}
                      className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-white text-[12px] font-semibold text-black hover:bg-neutral-200 disabled:opacity-50"
                    >
                      {savingGroupSettings && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {language === 'en' ? 'Save' : 'Сохранить'}
                    </button>
                  </form>

                  {/* Add member by @username */}
                  <div className="space-y-2 rounded-xl border border-[#27272a] bg-[#09090b] p-3">
                    <p className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-neutral-300">
                      <UserPlus className="h-3.5 w-3.5" />
                      {language === 'en' ? 'Add member by @username' : 'Добавить по @username'}
                    </p>
                    <input
                      type="text"
                      value={addMemberQuery}
                      onChange={(e) => setAddMemberQuery(e.target.value)}
                      placeholder="@username"
                      className="h-8.5 w-full rounded-lg border border-[#27272a] bg-[#121212] px-2.5 font-mono text-[12px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                    {addableGroupCandidates.length > 0 && (
                      <div className="space-y-1">
                        {addableGroupCandidates.map((cand) => (
                          <button
                            key={cand.id}
                            type="button"
                            onClick={() => void handleAddMemberToGroup(cand)}
                            className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] hover:bg-white/[0.06]"
                          >
                            <span className="truncate text-white">@{cand.username}</span>
                            <Plus className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              <div>
                <p className="mb-1.5 px-1 text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
                  {copy.chats.membersTitle} ({activeRoomParticipants.length})
                </p>
                <div className="space-y-1">
                  {activeRoomParticipants.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => setSelectedUser(member)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-white/[0.06]"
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
                          @{member.username} · {getCityLabel(member.city, language)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* CREATE GROUP MODAL */}
      <AnimatePresence>
        {groupModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={copy.chats.groupModalTitle}
            className="fixed inset-0 z-[125] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setGroupModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[460px] rounded-2xl border border-[#27272a] bg-[#121212] p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#27272a] pb-3.5">
                <div>
                  <h2 className="font-display text-[17px] font-bold text-white">
                    {copy.chats.groupModalTitle}
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-neutral-400">
                    {copy.chats.groupModalSubtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGroupModalOpen(false)}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272a] bg-[#09090b] text-neutral-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form
                onSubmit={(e) => void handleCreateGroupSubmit(e)}
                onPaste={(e) => {
                  const items = e.clipboardData?.items;
                  if (!items) return;
                  for (let i = 0; i < items.length; i++) {
                    if (items[i].type.startsWith('image/')) {
                      const blob = items[i].getAsFile();
                      if (blob) {
                        e.preventDefault();
                        void handleCreateGroupAvatarFile(blob as File);
                      }
                      break;
                    }
                  }
                }}
                className="mt-4 space-y-3.5"
              >
                <div className="flex items-center gap-3.5 rounded-xl border border-[#27272a] bg-[#09090b] p-3">
                  <button
                    type="button"
                    onClick={() => createGroupAvatarInputRef.current?.click()}
                    aria-label={copy.chats.groupAvatarUploadBtn}
                    className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#27272a] bg-[#121212] text-neutral-400 transition-colors hover:border-white/30 hover:text-white"
                  >
                    {groupAvatarPreview ? (
                      <img
                        src={groupAvatarPreview}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Camera className="h-5 w-5" />
                    )}
                  </button>
                  <input
                    ref={createGroupAvatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleCreateGroupAvatarFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-medium text-white">
                      {copy.chats.groupAvatarLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] text-neutral-500">
                      {copy.chats.groupAvatarHint}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => createGroupAvatarInputRef.current?.click()}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 text-[11.5px] font-medium text-white transition-colors hover:bg-white/[0.12]"
                      >
                        <Camera className="h-3 w-3" />
                        <span>{copy.chats.groupAvatarUploadBtn}</span>
                      </button>
                      {groupAvatarPreview && (
                        <button
                          type="button"
                          onClick={() => {
                            setGroupAvatarPreview('');
                            setGroupAvatarFile(null);
                          }}
                          className="inline-flex h-7 items-center rounded-lg border border-[#27272a] bg-[#121212] px-2.5 text-[11.5px] text-neutral-400 transition-colors hover:text-white"
                        >
                          {copy.chats.groupAvatarRemoveBtn}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[12px] text-neutral-400">
                    {copy.chats.groupNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={groupNameInput}
                    onChange={(e) => setGroupNameInput(e.target.value)}
                    placeholder={copy.chats.groupNamePlaceholder}
                    className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-[12px] text-neutral-400">
                      {copy.chats.groupMembersLabel} ({selectedGroupMemberIds.length})
                    </label>
                  </div>
                  <input
                    type="text"
                    value={groupMemberSearch}
                    onChange={(e) => setGroupMemberSearch(e.target.value)}
                    placeholder={copy.chats.searchPlaceholder}
                    className="mt-1 h-9 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />

                  <div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-xl border border-[#27272a] bg-[#09090b] p-2">
                    {groupCandidateUsers.map((user) => {
                      const checked = selectedGroupMemberIds.includes(user.id);
                      return (
                        <button
                          key={user.id}
                          type="button"
                          onClick={() => toggleGroupMember(user.id)}
                          className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                            checked ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#27272a] bg-[#121212] text-[10px] font-bold text-white">
                              {user.avatarUrl ? (
                                <img src={user.avatarUrl} alt={user.name} className="h-full w-full object-cover" />
                              ) : (
                                getInitials(user.name)
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-[12.5px] font-medium text-white">
                                {user.name}
                              </p>
                              <p className="truncate font-mono text-[11px] text-neutral-500">
                                @{user.username}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                              checked
                                ? 'border-white bg-white text-black'
                                : 'border-[#27272a] bg-[#121212]'
                            }`}
                          >
                            {checked && <Check className="h-3.5 w-3.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {groupError && <p className="text-[12.5px] text-rose-400">{groupError}</p>}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setGroupModalOpen(false)}
                    className="inline-flex h-10 items-center rounded-xl border border-[#27272a] bg-[#09090b] px-4 text-[13px] font-medium text-neutral-300 hover:text-white"
                  >
                    {copy.chats.groupCancel}
                  </button>
                  <button
                    type="submit"
                    disabled={creatingGroup}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
                  >
                    {creatingGroup && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{copy.chats.groupCreateSubmit}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DISCORD-STYLE COMPACT PARTICIPANT MINI-CARD MODAL */}
      <AnimatePresence>
        {selectedUser && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedUser.name}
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
              <div className="relative h-20 w-full overflow-hidden bg-gradient-to-br from-white/[0.12] via-[#18181b] to-[#09090b]">
                {selectedUser.bannerUrl && (
                  <img
                    src={selectedUser.bannerUrl}
                    alt="Banner"
                    className="h-full w-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#121212] via-transparent to-transparent" />
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  aria-label="Close"
                  className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/65 text-neutral-300 backdrop-blur-md transition-colors hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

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
                    {copy.nav.levelShort} {selectedUser.level}
                  </span>
                </div>

                <div className="mt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="font-display text-[17px] font-bold text-white">
                      {selectedUser.name}
                    </h2>
                    {(selectedUser.isVerified ?? selectedUser.badges?.includes('verified')) && (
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

                <div className="mt-3.5 space-y-2 rounded-xl border border-[#27272a] bg-[#09090b] p-3 text-[12.5px]">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-neutral-500">{copy.chats.nicheLabel}</span>
                    <span className="text-right font-medium text-neutral-100">
                      {selectedUser.role}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#27272a]/70 pt-2">
                    <span className="text-neutral-500">{copy.chats.cityLabel}</span>
                    <span className="inline-flex items-center gap-1 font-medium text-neutral-200">
                      <MapPin className="h-3 w-3 text-neutral-400" />
                      {getCityLabel(selectedUser.city || 'Россия', language)}
                    </span>
                  </div>
                  {selectedUser.bio && (
                    <p className="border-t border-[#27272a]/70 pt-2 text-[12px] leading-relaxed text-neutral-400">
                      {selectedUser.bio}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-col gap-2">
                  {selectedUser.id !== profile.id && (
                    <button
                      type="button"
                      onClick={() => void handleStartDmWithUser(selectedUser)}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200"
                    >
                      <MessageSquare className="h-4 w-4" />
                      <span>{copy.chats.writeDmFromCard}</span>
                    </button>
                  )}

                  {selectedUserTelegramHref ? (
                    <a
                      href={selectedUserTelegramHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#0088cc]/35 bg-[#0088cc]/20 px-4 text-[13px] font-semibold text-[#38bdf8] transition-colors hover:bg-[#0088cc]/30"
                    >
                      <TelegramLogo className="h-4 w-4 shrink-0 text-[#38bdf8]" />
                      <span>{copy.chats.writeTelegram}</span>
                    </a>
                  ) : (
                    <div className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#27272a] bg-[#09090b] px-4 text-[12.5px] text-neutral-500">
                      <TelegramLogo className="h-4 w-4 shrink-0 opacity-50" />
                      <span>{copy.chats.noTelegram}</span>
                    </div>
                  )}

                  {selectedUserPortfolioHref && (
                    <a
                      href={selectedUserPortfolioHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[12px] font-medium text-neutral-300 transition-colors hover:border-white/25 hover:text-white"
                    >
                      <span>{copy.chats.portfolioBtn}</span>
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
              aria-label="Close"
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
