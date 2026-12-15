import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Hash,
  Headphones,
  ImagePlus,
  Loader2,
  LogOut,
  MapPin,
  PanelRight,
  Pin,
  PinOff,
  Plus,
  Search,
  Send,
  Star,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Business,
  ChatCompanyCard,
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
  searchCompaniesInSupabase,
  searchProfilesInSupabase,
} from '../lib/supabase';

export type ChatTarget =
  | { type: 'support' }
  | { type: 'general' }
  | { type: 'group'; roomId: string }
  | { type: 'dm'; username: string };

interface ChatsViewProps {
  initialTarget: ChatTarget;
  initialDraft?: string;
  onConsumeInitialDraft?: () => void;
  businesses: Business[];
  platformUsers: PlatformUser[];
  groups: GroupChat[];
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
    companyCard?: ChatCompanyCard;
  }) => Promise<{ error?: string }>;
  onCreateGroupChat: (params: {
    name: string;
    memberIds: string[];
  }) => Promise<{ group?: GroupChat; error?: string }>;
  onLeaveGroupChat?: (roomId: string) => Promise<{ error?: string }>;
  onDeleteGroupChat?: (roomId: string) => Promise<{ error?: string }>;
  onTogglePinRoom: (roomId: string) => void;
  onToggleFriend: (username: string) => void;
  onOpenUserProfile: (usernameOrUser: string | PlatformUser) => void;
  onOpenCompanyInSearch: (businessId: string, companyName?: string) => void;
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
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'VX'
  );
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderHighlightedText(
  text: string,
  query: string,
  isOwnBubble: boolean
): React.ReactNode {
  const clean = query.trim();
  if (!clean) return text;
  const regex = new RegExp(`(${escapeRegExp(clean)})`, 'gi');
  const parts = text.split(regex);
  if (parts.length <= 1) return text;

  const lower = clean.toLowerCase();
  return parts.map((part, idx) =>
    part.toLowerCase() === lower ? (
      <mark
        key={idx}
        className={
          isOwnBubble
            ? 'rounded bg-sky-500/35 px-0.5 font-semibold text-black'
            : 'rounded bg-[#0088cc]/40 px-0.5 font-medium text-sky-100'
        }
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function mergeUniqueUsers(lists: PlatformUser[][]): PlatformUser[] {
  const byId = new Map<string, PlatformUser>();
  for (const list of lists) {
    for (const user of list) {
      if (!user.id) continue;
      if (!byId.has(user.id)) {
        byId.set(user.id, user);
      }
    }
  }
  return Array.from(byId.values());
}

function toCompanyCard(biz: Business): ChatCompanyCard {
  return {
    id: biz.id,
    name: biz.name,
    city: biz.city,
    nicheLabel: biz.nicheLabel,
    rating: biz.rating,
    reviewCount: biz.reviewCount,
    status: biz.status,
  };
}

interface DialogEntry {
  roomId: string;
  target: ChatTarget;
  title: string;
  subtitle: string;
  preview: string;
  timeIso?: string;
  avatarUrl?: string;
  kind: 'support' | 'general' | 'group' | 'dm';
  badgeCount?: number;
  lockedPin?: boolean;
  peerUser?: PlatformUser;
  group?: GroupChat;
}

const MessageCompanyCard: React.FC<{
  card: ChatCompanyCard;
  isOwn?: boolean;
  onOpenInSearch: (businessId: string, companyName?: string) => void;
}> = ({ card, isOwn, onOpenInSearch }) => {
  const isNoSite = card.status === 'no_site';

  return (
    <div
      className={`w-full min-w-[240px] max-w-[330px] rounded-xl border p-3 text-left ${
        isOwn
          ? 'border-black/15 bg-black/[0.06] text-neutral-900'
          : 'border-[#27272a] bg-[#09090b] text-neutral-100'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px]">
            <Building2 className={`h-3.5 w-3.5 shrink-0 ${isOwn ? 'text-neutral-600' : 'text-neutral-500'}`} />
            <span className={`truncate ${isOwn ? 'text-neutral-600' : 'text-neutral-400'}`}>
              {card.nicheLabel}
            </span>
          </div>
          <p
            className={`mt-1 truncate font-display text-[14px] font-semibold ${
              isOwn ? 'text-black' : 'text-white'
            }`}
          >
            {card.name}
          </p>
        </div>

        {isNoSite ? (
          <span
            className={`shrink-0 rounded border px-1.5 py-0.5 text-[10.5px] font-medium ${
              isOwn
                ? 'border-red-900/25 bg-red-950/15 text-red-900'
                : 'border-[#4c1d24] bg-[#2a1215] text-[#f87171]'
            }`}
          >
            Нет сайта
          </span>
        ) : (
          <span
            className={`shrink-0 rounded border px-1.5 py-0.5 text-[10.5px] font-medium ${
              isOwn
                ? 'border-black/15 bg-black/5 text-neutral-700'
                : 'border-[#27272a] bg-[#121212] text-neutral-400'
            }`}
          >
            Есть сайт
          </span>
        )}
      </div>

      <div
        className={`mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] ${
          isOwn ? 'text-neutral-700' : 'text-neutral-400'
        }`}
      >
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3 w-3 opacity-75" />
          {card.city}
        </span>
        {card.rating > 0 && (
          <>
            <span aria-hidden="true" className="opacity-45">
              ·
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[11.5px]">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {card.rating.toFixed(1)}
            </span>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={() => onOpenInSearch(card.id, card.name)}
        className={`mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors ${
          isOwn
            ? 'border-black/20 bg-black text-white hover:bg-neutral-800'
            : 'border-[#27272a] bg-[#121212] text-white hover:border-neutral-600 hover:bg-[#1a1a1f]'
        }`}
      >
        <span>Открыть в поиске</span>
        <ArrowUpRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

export const ChatsView: React.FC<ChatsViewProps> = ({
  initialTarget,
  initialDraft,
  onConsumeInitialDraft,
  businesses,
  platformUsers,
  groups,
  friendUsernames,
  pinnedRoomIds,
  supportMessages,
  roomMessages,
  profile,
  onAppendSupportMessage,
  onClearSupportMessages,
  onSendRoomMessage,
  onCreateGroupChat,
  onLeaveGroupChat,
  onDeleteGroupChat,
  onTogglePinRoom,
  onToggleFriend,
  onOpenUserProfile,
  onOpenCompanyInSearch,
  onNotify,
}) => {
  const [activeTarget, setActiveTarget] = useState<ChatTarget>(initialTarget);
  const [mobilePane, setMobilePane] = useState<'list' | 'chat'>(
    initialTarget.type === 'dm' || initialDraft ? 'chat' : 'list'
  );

  // Telegram-style in-chat message search & right-hand info/members drawer
  const [messageSearchOpen, setMessageSearchOpen] = useState(false);
  const [messageSearchQuery, setMessageSearchQuery] = useState('');
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);
  const [leavingOrDeletingGroup, setLeavingOrDeletingGroup] = useState(false);

  // Smart live Supabase profiles search (sidebar dropdown)
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [sidebarSearchFocused, setSidebarSearchFocused] = useState(false);
  const [liveProfileResults, setLiveProfileResults] = useState<PlatformUser[]>([]);
  const [searchingProfiles, setSearchingProfiles] = useState(false);
  const [resolvedUsersCache, setResolvedUsersCache] = useState<Record<string, PlatformUser>>({});

  // '+' action menu & modals
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [directModalOpen, setDirectModalOpen] = useState(false);
  const [directQuery, setDirectQuery] = useState('');
  const [directRemoteResults, setDirectRemoteResults] = useState<PlatformUser[]>([]);
  const [directSearching, setDirectSearching] = useState(false);

  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupMemberQuery, setGroupMemberQuery] = useState('');
  const [groupRemoteResults, setGroupRemoteResults] = useState<PlatformUser[]>([]);
  const [groupSearching, setGroupSearching] = useState(false);
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  // Composer state
  const [draft, setDraft] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<SupportAttachment[]>([]);
  const [pendingCompanyCard, setPendingCompanyCard] = useState<ChatCompanyCard | null>(null);
  const [sending, setSending] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  // Attach company from DB modal
  const [companyPickerOpen, setCompanyPickerOpen] = useState(false);
  const [companyQuery, setCompanyQuery] = useState('');
  const [remoteCompanies, setRemoteCompanies] = useState<Business[]>([]);
  const [searchingCompanies, setSearchingCompanies] = useState(false);

  const searchWrapperRef = useRef<HTMLDivElement | null>(null);
  const plusMenuRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const messageSearchInputRef = useRef<HTMLInputElement | null>(null);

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

  // Close dropdowns on outside click / Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchWrapperRef.current &&
        !searchWrapperRef.current.contains(e.target as Node)
      ) {
        setSidebarSearchFocused(false);
      }
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setPlusMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSidebarSearchFocused(false);
        setPlusMenuOpen(false);
        setDirectModalOpen(false);
        setGroupModalOpen(false);
        setCompanyPickerOpen(false);
        setLightboxSrc(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Combined known users (Supabase store + dynamically found via live ilike)
  const allKnownUsers = useMemo(
    () => mergeUniqueUsers([platformUsers, Object.values(resolvedUsersCache)]),
    [platformUsers, resolvedUsersCache]
  );

  const otherUsers = useMemo(
    () => allKnownUsers.filter((u) => u.id !== profile.id),
    [allKnownUsers, profile.id]
  );

  const userByIdMap = useMemo(() => {
    const map = new Map<string, PlatformUser>();
    allKnownUsers.forEach((u) => map.set(u.id, u));
    return map;
  }, [allKnownUsers]);

  const cacheUsers = (users: PlatformUser[]) => {
    if (users.length === 0) return;
    setResolvedUsersCache((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const u of users) {
        if (!next[u.id]) {
          next[u.id] = u;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  };

  // Live Supabase profiles ilike search for sidebar input
  useEffect(() => {
    const q = sidebarQuery.trim();
    if (!q) {
      setLiveProfileResults([]);
      setSearchingProfiles(false);
      return;
    }

    let cancelled = false;
    setSearchingProfiles(true);
    const timer = window.setTimeout(() => {
      void searchProfilesInSupabase(q, profile.id, 18)
        .then((remote) => {
          if (cancelled) return;
          cacheUsers(remote);
          setLiveProfileResults(remote);
        })
        .finally(() => {
          if (!cancelled) setSearchingProfiles(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sidebarQuery, profile.id]);

  // Live Supabase profiles ilike search for "Написать участнику" modal
  useEffect(() => {
    if (!directModalOpen) return;
    const q = directQuery.trim();
    if (!q) {
      setDirectRemoteResults([]);
      setDirectSearching(false);
      return;
    }

    let cancelled = false;
    setDirectSearching(true);
    const timer = window.setTimeout(() => {
      void searchProfilesInSupabase(q, profile.id, 20)
        .then((remote) => {
          if (cancelled) return;
          cacheUsers(remote);
          setDirectRemoteResults(remote);
        })
        .finally(() => {
          if (!cancelled) setDirectSearching(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [directModalOpen, directQuery, profile.id]);

  // Live Supabase profiles ilike search for "Создать группу" modal
  useEffect(() => {
    if (!groupModalOpen) return;
    const q = groupMemberQuery.trim();
    if (!q) {
      setGroupRemoteResults([]);
      setGroupSearching(false);
      return;
    }

    let cancelled = false;
    setGroupSearching(true);
    const timer = window.setTimeout(() => {
      void searchProfilesInSupabase(q, profile.id, 20)
        .then((remote) => {
          if (cancelled) return;
          cacheUsers(remote);
          setGroupRemoteResults(remote);
        })
        .finally(() => {
          if (!cancelled) setGroupSearching(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [groupModalOpen, groupMemberQuery, profile.id]);

  // Live Supabase companies ilike search for "Прикрепить компанию из базы" modal
  useEffect(() => {
    if (!companyPickerOpen) return;
    const q = companyQuery.trim();
    if (!q) {
      setRemoteCompanies([]);
      setSearchingCompanies(false);
      return;
    }

    let cancelled = false;
    setSearchingCompanies(true);
    const timer = window.setTimeout(() => {
      void searchCompaniesInSupabase(q, 16)
        .then((remote) => {
          if (!cancelled) setRemoteCompanies(remote);
        })
        .finally(() => {
          if (!cancelled) setSearchingCompanies(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [companyPickerOpen, companyQuery]);

  const sidebarMatchedUsers = useMemo(() => {
    const q = sidebarQuery.trim();
    if (!q) return [];
    const local = searchPlatformUsers(otherUsers, q);
    return mergeUniqueUsers([liveProfileResults, local]).filter(
      (u) => u.id !== profile.id
    );
  }, [sidebarQuery, liveProfileResults, otherUsers, profile.id]);

  const directModalUsers = useMemo(() => {
    const q = directQuery.trim();
    if (!q) return otherUsers.slice(0, 16);
    const local = searchPlatformUsers(otherUsers, q);
    return mergeUniqueUsers([directRemoteResults, local]).filter(
      (u) => u.id !== profile.id
    );
  }, [directQuery, directRemoteResults, otherUsers, profile.id]);

  const groupModalUsers = useMemo(() => {
    const q = groupMemberQuery.trim();
    if (!q) return otherUsers.slice(0, 20);
    const local = searchPlatformUsers(otherUsers, q);
    return mergeUniqueUsers([groupRemoteResults, local]).filter(
      (u) => u.id !== profile.id
    );
  }, [groupMemberQuery, groupRemoteResults, otherUsers, profile.id]);

  const pickerCompanies = useMemo(() => {
    const q = companyQuery.trim().toLowerCase();
    const localMatches = q
      ? businesses.filter(
          (b) =>
            b.name.toLowerCase().includes(q) ||
            b.city.toLowerCase().includes(q) ||
            b.nicheLabel.toLowerCase().includes(q)
        )
      : businesses.slice(0, 16);

    const byId = new Map<string, Business>();
    for (const c of [...remoteCompanies, ...localMatches]) {
      if (!byId.has(c.id)) byId.set(c.id, c);
    }
    return Array.from(byId.values()).slice(0, 20);
  }, [companyQuery, businesses, remoteCompanies]);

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
    if (activeTarget.type === 'general') return GENERAL_ROOM_ID;
    if (activeTarget.type === 'group') return activeTarget.roomId;
    if (activeDmUser && profile.id) {
      return buildDmRoomId(profile.id, activeDmUser.id);
    }
    return GENERAL_ROOM_ID;
  }, [activeTarget, activeDmUser, profile.id]);

  const currentRoomMessages = useMemo(() => {
    if (activeTarget.type === 'support') return [];
    return roomMessages[activeRoomId] ?? [];
  }, [activeTarget.type, roomMessages, activeRoomId]);

  // Reset in-chat search when switching dialogs
  useEffect(() => {
    setMessageSearchOpen(false);
    setMessageSearchQuery('');
    setActiveMatchIndex(0);
  }, [activeRoomId]);

  // Compute matching message IDs for Telegram-style search inside open chat
  const matchedMessageIds = useMemo(() => {
    const q = messageSearchQuery.trim().toLowerCase();
    if (!q) return [] as string[];
    if (activeTarget.type === 'support') {
      return supportMessages
        .filter(
          (m) =>
            m.text.toLowerCase().includes(q) ||
            (m.companyCard?.name.toLowerCase().includes(q) ?? false)
        )
        .map((m) => m.id);
    }
    return currentRoomMessages
      .filter(
        (m) =>
          m.content.toLowerCase().includes(q) ||
          m.senderName.toLowerCase().includes(q) ||
          (m.companyCard?.name.toLowerCase().includes(q) ?? false)
      )
      .map((m) => m.id);
  }, [activeTarget.type, supportMessages, currentRoomMessages, messageSearchQuery]);

  useEffect(() => {
    setActiveMatchIndex(matchedMessageIds.length > 0 ? matchedMessageIds.length - 1 : 0);
  }, [matchedMessageIds.length, messageSearchQuery]);

  const activeMatchedMessageId =
    matchedMessageIds.length > 0
      ? matchedMessageIds[Math.min(activeMatchIndex, matchedMessageIds.length - 1)]
      : null;

  useEffect(() => {
    if (!activeMatchedMessageId || !scrollRef.current) return;
    const targetEl = scrollRef.current.querySelector(
      `[data-msg-id="${CSS.escape(activeMatchedMessageId)}"]`
    );
    if (targetEl instanceof HTMLElement) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeMatchedMessageId, activeMatchIndex]);

  useEffect(() => {
    if (messageSearchQuery.trim()) return;
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeRoomId, supportMessages.length, currentRoomMessages.length, sending, mobilePane, messageSearchQuery]);

  const drawerMembers = useMemo<PlatformUser[]>(() => {
    if (activeTarget.type === 'group' && activeGroup) {
      const resolved = activeGroup.memberIds
        .map((id) => userByIdMap.get(id))
        .filter((u): u is PlatformUser => Boolean(u));
      if (resolved.length > 0) return resolved;
    }
    if (activeTarget.type === 'dm' && activeDmUser) {
      return [activeDmUser];
    }
    return allKnownUsers;
  }, [activeTarget.type, activeGroup, activeDmUser, userByIdMap, allKnownUsers]);

  const isGroupCreator = Boolean(
    activeGroup &&
      (!activeGroup.creatorId ||
        activeGroup.creatorId === profile.id ||
        profile.isAdmin)
  );

  const handleLeaveGroup = async () => {
    if (!activeGroup || !onLeaveGroupChat || leavingOrDeletingGroup) return;
    setLeavingOrDeletingGroup(true);
    const res = await onLeaveGroupChat(activeGroup.roomId);
    setLeavingOrDeletingGroup(false);
    if (res.error) {
      onNotify(res.error);
      return;
    }
    setInfoDrawerOpen(false);
    setActiveTarget({ type: 'general' });
    onNotify(`Вы вышли из группы «${activeGroup.name}»`);
  };

  const handleDeleteGroup = async () => {
    if (!activeGroup || !onDeleteGroupChat || leavingOrDeletingGroup) return;
    setLeavingOrDeletingGroup(true);
    const res = await onDeleteGroupChat(activeGroup.roomId);
    setLeavingOrDeletingGroup(false);
    if (res.error) {
      onNotify(res.error);
      return;
    }
    setInfoDrawerOpen(false);
    setActiveTarget({ type: 'general' });
    onNotify(`Группа «${activeGroup.name}» удалена`);
  };

  // Visible custom groups where current user is a member or creator
  const myGroups = useMemo(
    () =>
      groups.filter(
        (g) =>
          !profile.id ||
          g.creatorId === profile.id ||
          g.memberIds.includes(profile.id)
      ),
    [groups, profile.id]
  );

  // Assemble dialog sections: Pinned (Support + General + custom pins), Groups, Direct Messages
  const { pinnedDialogs, groupDialogs, dmDialogs } = useMemo(() => {
    const lastSupport = supportMessages[supportMessages.length - 1];
    const generalThread = roomMessages[GENERAL_ROOM_ID] ?? [];
    const lastGeneral = generalThread[generalThread.length - 1];

    const totalMembersCount = Math.max(1, platformUsers.length);

    const supportEntry: DialogEntry = {
      roomId: 'support',
      target: { type: 'support' },
      title: 'Поддержка VesperX',
      subtitle: 'Администрация и помощь по платформе',
      preview: lastSupport?.companyCard
        ? `Компания: ${lastSupport.companyCard.name}`
        : lastSupport?.text || 'Задайте вопрос по VesperX',
      timeIso: lastSupport?.createdAt,
      kind: 'support',
      lockedPin: true,
    };

    const generalEntry: DialogEntry = {
      roomId: GENERAL_ROOM_ID,
      target: { type: 'general' },
      title: 'Общий чат VesperX',
      subtitle: 'Канал всех участников платформы',
      preview: lastGeneral
        ? lastGeneral.companyCard
          ? `${lastGeneral.senderName}: карточка «${lastGeneral.companyCard.name}»`
          : `${lastGeneral.senderName}: ${lastGeneral.content || 'Изображение'}`
        : 'Общий канал комьюнити — делитесь лидами и вопросами',
      timeIso: lastGeneral?.createdAt,
      kind: 'general',
      badgeCount: totalMembersCount,
      lockedPin: true,
    };

    const pinned: DialogEntry[] = [supportEntry, generalEntry];
    const regularGroups: DialogEntry[] = [];
    const regularDms: DialogEntry[] = [];

    // Custom groups
    myGroups.forEach((grp) => {
      const thread = roomMessages[grp.roomId] ?? [];
      const lastMsg = thread[thread.length - 1];
      const entry: DialogEntry = {
        roomId: grp.roomId,
        target: { type: 'group', roomId: grp.roomId },
        title: grp.name,
        subtitle: `${grp.memberIds.length} уч.`,
        preview: lastMsg
          ? lastMsg.companyCard
            ? `${lastMsg.senderName}: ${lastMsg.companyCard.name}`
            : `${lastMsg.senderName}: ${lastMsg.content || 'Вложение'}`
          : 'Групповой чат создан',
        timeIso: lastMsg?.createdAt ?? grp.createdAt,
        avatarUrl: grp.avatarUrl,
        kind: 'group',
        badgeCount: grp.memberIds.length,
        group: grp,
      };
      if (pinnedRoomIds.includes(grp.roomId)) pinned.push(entry);
      else regularGroups.push(entry);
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
        const entry: DialogEntry = {
          roomId,
          target: { type: 'dm', username: user.username },
          title: user.name,
          subtitle: `@${user.username}`,
          preview: lastMsg
            ? lastMsg.companyCard
              ? `Компания: ${lastMsg.companyCard.name}`
              : lastMsg.content || 'Изображение'
            : user.role || 'Начните личный диалог',
          timeIso: lastMsg?.createdAt,
          avatarUrl: user.avatarUrl,
          kind: 'dm',
          peerUser: user,
        };
        if (pinnedRoomIds.includes(roomId)) pinned.push(entry);
        else regularDms.push(entry);
      });

    const sortByTime = (a: DialogEntry, b: DialogEntry) => {
      const ta = a.timeIso ? new Date(a.timeIso).getTime() : 0;
      const tb = b.timeIso ? new Date(b.timeIso).getTime() : 0;
      return tb - ta;
    };

    regularGroups.sort(sortByTime);
    regularDms.sort(sortByTime);

    return {
      pinnedDialogs: pinned,
      groupDialogs: regularGroups,
      dmDialogs: regularDms,
    };
  }, [
    supportMessages,
    roomMessages,
    platformUsers.length,
    myGroups,
    otherUsers,
    friendUsernames,
    activeDmUser,
    profile.id,
    pinnedRoomIds,
  ]);

  const openDialog = (target: ChatTarget) => {
    setActiveTarget(target);
    setMobilePane('chat');
  };

  const openDirectWithUser = (user: PlatformUser) => {
    cacheUsers([user]);
    openDialog({ type: 'dm', username: user.username });
    setSidebarQuery('');
    setSidebarSearchFocused(false);
    setDirectModalOpen(false);
    setDirectQuery('');
  };

  const handleImagesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const next: SupportAttachment[] = [];

    for (const file of Array.from(files).slice(0, 4)) {
      if (!file.type.startsWith('image/')) {
        onNotify(`Файл «${file.name}» не является изображением`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        onNotify(`Изображение «${file.name}» больше 3 МБ`);
        continue;
      }
      let dataUrl: string | undefined;
      try {
        dataUrl = await readFileAsDataUrl(file);
      } catch {
        dataUrl = undefined;
      }

      if (dataUrl) {
        next.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          sizeLabel: formatBytes(file.size),
          mimeType: file.type || 'image/png',
          isImage: true,
          dataUrl,
        });
      }
    }

    if (next.length > 0) {
      setPendingAttachments((prev) => [...prev, ...next].slice(0, 4));
    }
  };

  const removeAttachment = (id: string) => {
    setPendingAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSelectCompanyToAttach = (biz: Business) => {
    setPendingCompanyCard(toCompanyCard(biz));
    setCompanyPickerOpen(false);
    setCompanyQuery('');
  };

  const handleCreateGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = groupName.trim();
    if (cleanName.length < 2) {
      onNotify('Введите название группы (минимум 2 символа)');
      return;
    }
    if (selectedGroupMemberIds.length === 0) {
      onNotify('Выберите хотя бы одного участника');
      return;
    }
    setCreatingGroup(true);
    const res = await onCreateGroupChat({
      name: cleanName,
      memberIds: selectedGroupMemberIds,
    });
    setCreatingGroup(false);

    if (res.error) {
      onNotify(res.error);
      return;
    }
    if (res.group) {
      setGroupModalOpen(false);
      setGroupName('');
      setGroupMemberQuery('');
      setSelectedGroupMemberIds([]);
      openDialog({ type: 'group', roomId: res.group.roomId });
      onNotify(`Группа «${res.group.name}» создана`);
    }
  };

  const toggleGroupMember = (userId: string) => {
    setSelectedGroupMemberIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const sendMessage = async () => {
    const trimmed = draft.trim();
    const hasAttachments = pendingAttachments.length > 0;
    const hasCompany = Boolean(pendingCompanyCard);
    if (!trimmed && !hasAttachments && !hasCompany) return;
    if (sending) return;

    const attachmentsToSend = [...pendingAttachments];
    const companyToSend = pendingCompanyCard ?? undefined;

    setDraft('');
    setPendingAttachments([]);
    setPendingCompanyCard(null);

    if (activeTarget.type === 'support') {
      setSending(true);
      const userMsg: SupportMessage = {
        id: `sup-u-${Date.now()}`,
        role: 'user',
        text: trimmed,
        createdAt: new Date().toISOString(),
        attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
        companyCard: companyToSend,
      };
      onAppendSupportMessage(userMsg);

      try {
        const supportPrompt = trimmed
          ? companyToSend
            ? `${trimmed}\n[Прикреплена компания: ${companyToSend.name}, ${companyToSend.city}]`
            : trimmed
          : companyToSend
            ? `Прикреплена компания из базы: ${companyToSend.name} (${companyToSend.city}).`
            : 'Пользователь отправил изображение в поддержку VesperX.';

        const response = await fetch('/api/ai/support', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: supportPrompt,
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
            'Сообщение получено! Если нужно, уточните детали или прикрепите скриншот.',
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
      companyCard: companyToSend,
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

  const isTargetSelected = (entry: DialogEntry) => {
    if (entry.kind === 'support') return activeTarget.type === 'support';
    if (entry.kind === 'general') return activeTarget.type === 'general';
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

  const isGroupChannel = activeTarget.type === 'general' || activeTarget.type === 'group';

  const handleOpenSenderProfile = (msg: RealtimeChatMessage) => {
    const known = userByIdMap.get(msg.senderId);
    if (known) {
      onOpenUserProfile(known);
      return;
    }
    onOpenUserProfile({
      id: msg.senderId,
      username: msg.senderUsername,
      name: msg.senderName,
      role: msg.senderRole || 'Участник VesperX',
      city: msg.senderCity || 'Россия',
      level: msg.senderLevel || 1,
      rankTitle: 'Участник',
      casesCount: 0,
      bio: '',
      skills: [],
      avatarUrl: msg.senderAvatarUrl,
    });
  };

  const renderDialogRow = (entry: DialogEntry) => {
    const selected = isTargetSelected(entry);
    const isPinned = entry.lockedPin || pinnedRoomIds.includes(entry.roomId);

    return (
      <div
        key={entry.roomId}
        className={`group relative flex items-center gap-1 rounded-xl border transition-colors ${
          selected
            ? 'border-[#27272a] bg-[#1a1a1f]'
            : 'border-transparent hover:bg-[#18181b]'
        }`}
      >
        <button
          type="button"
          onClick={() => openDialog(entry.target)}
          className="flex min-w-0 flex-1 items-center gap-3 px-2.5 py-2.5 text-left"
        >
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#27272a] bg-[#09090b] font-display text-[12px] font-semibold text-white">
            {entry.kind === 'support' ? (
              <Headphones className="h-4 w-4 text-neutral-200" />
            ) : entry.kind === 'general' ? (
              <Hash className="h-4 w-4 text-white" />
            ) : entry.kind === 'group' ? (
              <Users className="h-4 w-4 text-neutral-200" />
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
              <div className="flex min-w-0 items-center gap-1.5">
                <p className="truncate text-[13.5px] font-medium text-white">
                  {entry.title}
                </p>
                {typeof entry.badgeCount === 'number' && (
                  <span className="shrink-0 rounded border border-[#27272a] bg-[#09090b] px-1.5 py-0.5 font-mono text-[10px] leading-none text-neutral-400">
                    {entry.badgeCount}
                  </span>
                )}
              </div>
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

        {!entry.lockedPin && (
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
            className={`mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all ${
              isPinned
                ? 'text-neutral-300 hover:bg-[#27272a] hover:text-white'
                : 'text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-[#27272a] hover:text-white'
            }`}
          >
            {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>
    );
  };

  const showSearchDropdown = sidebarSearchFocused && sidebarQuery.trim().length > 0;

  return (
    <div className="min-h-[calc(100vh-56px)] px-3 pb-24 pt-4 sm:px-5 md:pb-6 lg:px-6">
      <div className="mx-auto grid h-[calc(100dvh-146px)] min-h-[540px] max-w-[1380px] grid-cols-1 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111113]/85 backdrop-blur-xl shadow-[0_24px_64px_rgba(0,0,0,0.55)] md:h-[calc(100vh-104px)] md:grid-cols-[330px_minmax(0,1fr)] lg:grid-cols-[356px_minmax(0,1fr)]">
        {/* LEFT PANE: Search + Pinned + Groups + DMs */}
        <aside
          className={`min-h-0 flex-col border-white/[0.08] bg-[#111113]/75 md:flex md:border-r ${
            mobilePane === 'list' ? 'flex' : 'hidden'
          }`}
        >
          {/* Search Bar + '+' Menu */}
          <div ref={searchWrapperRef} className="relative border-b border-[#27272a] p-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                <input
                  type="text"
                  value={sidebarQuery}
                  onFocus={() => setSidebarSearchFocused(true)}
                  onChange={(e) => {
                    setSidebarQuery(e.target.value);
                    setSidebarSearchFocused(true);
                  }}
                  placeholder="Поиск по имени, @username или роли..."
                  className="h-9.5 w-full rounded-lg border border-[#27272a] bg-[#09090b] pl-9 pr-8 text-[13px] text-white placeholder:text-neutral-500 focus:border-neutral-500 focus:outline-none"
                />
                {searchingProfiles ? (
                  <Loader2 className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-neutral-400" />
                ) : sidebarQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSidebarQuery('');
                      setLiveProfileResults([]);
                    }}
                    aria-label="Очистить поиск"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              {/* '+' Action Dropdown */}
              <div ref={plusMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setPlusMenuOpen((prev) => !prev)}
                  aria-label="Создать диалог или группу"
                  title="Написать участнику или создать группу"
                  className={`flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                    plusMenuOpen
                      ? 'border-white bg-white text-black'
                      : 'border-[#27272a] bg-[#09090b] text-white hover:border-neutral-500'
                  }`}
                >
                  <Plus className="h-4 w-4" />
                </button>

                <AnimatePresence>
                  {plusMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.97 }}
                      transition={{ duration: 0.14 }}
                      className="absolute right-0 top-[calc(100%+6px)] z-40 w-52 overflow-hidden rounded-xl border border-[#27272a] bg-[#121212] p-1.5 shadow-2xl"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setPlusMenuOpen(false);
                          setDirectModalOpen(true);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-neutral-200 transition-colors hover:bg-[#1a1a1f] hover:text-white"
                      >
                        <User className="h-4 w-4 text-neutral-400" />
                        <span>Написать участнику</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPlusMenuOpen(false);
                          setGroupModalOpen(true);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-neutral-200 transition-colors hover:bg-[#1a1a1f] hover:text-white"
                      >
                        <Users className="h-4 w-4 text-neutral-400" />
                        <span>Создать группу</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Real-time Dropdown Results from Supabase profiles */}
            <AnimatePresence>
              {showSearchDropdown && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.14 }}
                  className="absolute left-3 right-3 top-[calc(100%-2px)] z-30 max-h-[320px] overflow-y-auto rounded-xl border border-[#27272a] bg-[#121212] p-1.5 shadow-2xl"
                >
                  <div className="flex items-center justify-between px-2.5 py-1 text-[11px] uppercase tracking-[0.06em] text-neutral-500">
                    <span>Пользователи VesperX</span>
                    <span className="font-mono">{sidebarMatchedUsers.length}</span>
                  </div>

                  {searchingProfiles && sidebarMatchedUsers.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 py-6 text-[12.5px] text-neutral-400">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Ищем в базе...</span>
                    </div>
                  ) : sidebarMatchedUsers.length === 0 ? (
                    <p className="px-2.5 py-5 text-center text-[12.5px] text-neutral-500">
                      По запросу «{sidebarQuery}» никого не найдено
                    </p>
                  ) : (
                    <div className="space-y-0.5">
                      {sidebarMatchedUsers.map((user) => (
                        <div
                          key={user.id}
                          onClick={() => openDirectWithUser(user)}
                          className="group flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 transition-colors hover:bg-[#1a1a1f]"
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenUserProfile(user);
                            }}
                            title={`Открыть профиль ${user.name}`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#27272a] bg-[#09090b] font-display text-[11.5px] font-semibold text-white transition-colors hover:border-neutral-500"
                          >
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
                          </button>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenUserProfile(user);
                                }}
                                className="truncate text-[13px] font-medium text-white hover:underline"
                              >
                                {user.name}
                              </button>
                              <span className="truncate font-mono text-[11px] text-neutral-500">
                                @{user.username}
                              </span>
                            </div>
                            <p className="truncate text-[11.5px] text-neutral-400">
                              {user.role}
                              {user.city ? ` · ${user.city}` : ''}
                            </p>
                          </div>

                          <span className="shrink-0 rounded border border-[#27272a] bg-[#09090b] px-2 py-0.5 text-[11px] text-neutral-300 opacity-0 transition-opacity group-hover:opacity-100">
                            Написать
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Dialogs Scroll List */}
          <div className="flex-1 overflow-y-auto p-2">
            {/* Pinned Block: Support + General Chat + User Pinned */}
            <div>
              <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-500">
                Закреплённые
              </p>
              <div className="space-y-0.5">{pinnedDialogs.map(renderDialogRow)}</div>
            </div>

            {/* Custom Groups Block */}
            {groupDialogs.length > 0 && (
              <div className="mt-4">
                <p className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-500">
                  Группы
                </p>
                <div className="space-y-0.5">{groupDialogs.map(renderDialogRow)}</div>
              </div>
            )}

            {/* Direct Messages Block */}
            <div className="mt-4">
              <p className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-500">
                Личные сообщения
              </p>
              {dmDialogs.length > 0 ? (
                <div className="space-y-0.5">{dmDialogs.map(renderDialogRow)}</div>
              ) : (
                <p className="px-2.5 py-2 text-[12px] leading-relaxed text-neutral-500">
                  Найдите участника в поиске выше или нажмите «+», чтобы начать личный диалог.
                </p>
              )}
            </div>
          </div>
        </aside>

        {/* RIGHT PANE: Active Chat Workspace + Optional Telegram-style Info Sidebar */}
        <section
          className={`relative min-h-0 flex-row bg-[#09090b]/55 md:flex ${
            mobilePane === 'chat' ? 'flex' : 'hidden'
          }`}
        >
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* Chat Header */}
          <div className="flex items-center justify-between gap-2.5 border-b border-white/[0.08] bg-[#111113]/85 px-3.5 py-3 backdrop-blur-xl sm:px-5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobilePane('list')}
                aria-label="Назад к списку чатов"
                className="inline-flex h-8.5 shrink-0 items-center gap-1 rounded-lg border border-[#27272a] bg-[#09090b] px-2.5 text-[12.5px] font-medium text-white transition-colors hover:border-neutral-600 md:hidden"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Назад</span>
              </button>

              {activeTarget.type === 'support' && (
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#27272a] bg-[#09090b] text-white">
                    <Headphones className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-[15px] font-semibold text-white">
                      Поддержка VesperX
                    </h2>
                    <p className="truncate text-[12px] text-neutral-400">
                      Помощь по платформе, сделкам и поиску клиентов
                    </p>
                  </div>
                </div>
              )}

              {activeTarget.type === 'general' && (
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#27272a] bg-[#09090b] text-white">
                    <Hash className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate font-display text-[15px] font-semibold text-white">
                        Общий чат VesperX
                      </h2>
                      <span className="shrink-0 rounded border border-[#27272a] bg-[#09090b] px-2 py-0.5 font-mono text-[11px] text-neutral-400">
                        {Math.max(1, platformUsers.length)} уч.
                      </span>
                    </div>
                    <p className="truncate text-[12px] text-neutral-400">
                      Единый канал комьюнити — обсуждение лидов, скриптов и проектов
                    </p>
                  </div>
                </div>
              )}

              {activeTarget.type === 'group' && activeGroup && (
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#27272a] bg-[#09090b] text-white">
                    <Users className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate font-display text-[15px] font-semibold text-white">
                        {activeGroup.name}
                      </h2>
                      <span className="shrink-0 rounded border border-[#27272a] bg-[#09090b] px-2 py-0.5 font-mono text-[11px] text-neutral-400">
                        {activeGroup.memberIds.length} уч.
                      </span>
                    </div>
                    <p className="truncate text-[12px] text-neutral-400">
                      {activeGroup.memberIds
                        .map((id) => userByIdMap.get(id)?.name)
                        .filter(Boolean)
                        .slice(0, 4)
                        .join(', ') || 'Групповой чат'}
                    </p>
                  </div>
                </div>
              )}

              {activeTarget.type === 'dm' && activeDmUser && (
                <button
                  type="button"
                  onClick={() => onOpenUserProfile(activeDmUser)}
                  className="group flex min-w-0 items-center gap-3 text-left"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#27272a] bg-[#09090b] font-display text-[12px] font-semibold text-white transition-colors group-hover:border-neutral-500">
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
                    <h2 className="truncate font-display text-[15px] font-semibold text-white group-hover:underline">
                      {activeDmUser.name}
                    </h2>
                    <p className="truncate text-[12px] text-neutral-400">
                      <span className="font-mono">@{activeDmUser.username}</span>
                      {activeDmUser.role ? ` · ${activeDmUser.role}` : ''}
                    </p>
                  </div>
                </button>
              )}
            </div>

            {/* Right Header Controls: Telegram-style Message Search + Chat Info/Members + Contextual actions */}
            <div className="flex shrink-0 items-center gap-1.5">
              {activeTarget.type === 'support' && (
                <button
                  type="button"
                  onClick={() => {
                    onClearSupportMessages();
                    onNotify('История поддержки очищена');
                  }}
                  className="inline-flex h-8.5 shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#09090b]/80 px-2.5 text-[12px] font-medium text-neutral-400 transition-colors hover:border-white/20 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">Очистить</span>
                </button>
              )}

              {activeTarget.type === 'dm' && activeDmUser && (
                <button
                  type="button"
                  onClick={() => onToggleFriend(activeDmUser.username)}
                  className={`inline-flex h-8.5 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${
                    isActiveDmFriend
                      ? 'border-white/20 bg-white/[0.08] text-white'
                      : 'border-white/[0.08] bg-[#09090b]/80 text-neutral-300 hover:border-white/20 hover:text-white'
                  }`}
                >
                  {isActiveDmFriend ? (
                    <UserCheck className="h-3.5 w-3.5" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden lg:inline">
                    {isActiveDmFriend ? 'В друзьях' : 'В друзья'}
                  </span>
                </button>
              )}

              {/* Button 1: Search in messages */}
              <button
                type="button"
                onClick={() => {
                  setMessageSearchOpen((prev) => {
                    const next = !prev;
                    if (!next) {
                      setMessageSearchQuery('');
                    } else {
                      window.setTimeout(() => messageSearchInputRef.current?.focus(), 60);
                    }
                    return next;
                  });
                }}
                title="Поиск по сообщениям"
                aria-label="Поиск по сообщениям"
                aria-pressed={messageSearchOpen}
                className={`flex h-8.5 w-8.5 items-center justify-center rounded-lg border transition-colors ${
                  messageSearchOpen
                    ? 'border-white/30 bg-white text-black'
                    : 'border-white/[0.08] bg-[#09090b]/80 text-neutral-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <Search className="h-4 w-4" />
              </button>

              {/* Button 2: Chat Info / Participants right sidebar */}
              <button
                type="button"
                onClick={() => setInfoDrawerOpen((prev) => !prev)}
                title="Инфо о чате и участники"
                aria-label="Инфо о чате и участники"
                aria-pressed={infoDrawerOpen}
                className={`flex h-8.5 w-8.5 items-center justify-center rounded-lg border transition-colors ${
                  infoDrawerOpen
                    ? 'border-white/30 bg-white text-black'
                    : 'border-white/[0.08] bg-[#09090b]/80 text-neutral-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <PanelRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Slide-down Telegram-style Message Search Bar */}
          <AnimatePresence>
            {messageSearchOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="overflow-hidden border-b border-white/[0.08] bg-[#111113]/90 backdrop-blur-xl"
              >
                <div className="flex items-center gap-2 px-3.5 py-2 sm:px-5">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                    <input
                      ref={messageSearchInputRef}
                      type="text"
                      value={messageSearchQuery}
                      onChange={(e) => setMessageSearchQuery(e.target.value)}
                      placeholder="Поиск по сообщениям в этом диалоге..."
                      className="h-8.5 w-full rounded-lg border border-white/[0.08] bg-[#09090b]/85 pl-8.5 pr-8 text-[12.5px] text-white placeholder:text-neutral-500 focus:border-white/25 focus:outline-none"
                    />
                    {messageSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setMessageSearchQuery('')}
                        aria-label="Очистить поиск сообщений"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {messageSearchQuery.trim() && (
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="px-1.5 font-mono text-[11.5px] tabular-nums text-neutral-400">
                        {matchedMessageIds.length > 0
                          ? `${Math.min(activeMatchIndex + 1, matchedMessageIds.length)} / ${matchedMessageIds.length}`
                          : '0 совп.'}
                      </span>
                      <button
                        type="button"
                        disabled={matchedMessageIds.length === 0}
                        onClick={() =>
                          setActiveMatchIndex((i) =>
                            i > 0 ? i - 1 : Math.max(0, matchedMessageIds.length - 1)
                          )
                        }
                        aria-label="Предыдущее совпадение"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] bg-[#09090b] text-neutral-300 transition-colors hover:border-white/20 hover:text-white disabled:opacity-35"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={matchedMessageIds.length === 0}
                        onClick={() =>
                          setActiveMatchIndex((i) =>
                            i + 1 < matchedMessageIds.length ? i + 1 : 0
                          )
                        }
                        aria-label="Следующее совпадение"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] bg-[#09090b] text-neutral-300 transition-colors hover:border-white/20 hover:text-white disabled:opacity-35"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMessageSearchOpen(false);
                      setMessageSearchQuery('');
                    }}
                    aria-label="Закрыть поиск"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/[0.06] hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Messages Stream */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5"
          >
            {activeTarget.type === 'support' && (
              <>
                {supportMessages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const isActiveMatch = activeMatchedMessageId === msg.id;
                  return (
                    <div
                      key={msg.id}
                      data-msg-id={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed transition-shadow sm:max-w-[74%] ${
                          isUser
                            ? 'rounded-br-sm bg-white text-black'
                            : 'rounded-bl-sm border border-white/[0.08] bg-[#111113]/90 text-neutral-100'
                        } ${isActiveMatch ? 'ring-2 ring-[#38bdf8]/75' : ''}`}
                      >
                        {msg.companyCard && (
                          <div className={msg.text || msg.attachments?.length ? 'mb-2.5' : ''}>
                            <MessageCompanyCard
                              card={msg.companyCard}
                              isOwn={isUser}
                              onOpenInSearch={onOpenCompanyInSearch}
                            />
                          </div>
                        )}

                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mb-2 space-y-2">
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
                                    className="max-h-60 w-auto rounded-xl object-cover"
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
                                      : 'border-[#27272a] bg-[#09090b] text-neutral-200'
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

                        {msg.text && (
                          <p className="whitespace-pre-line">
                            {renderHighlightedText(msg.text, messageSearchQuery, isUser)}
                          </p>
                        )}

                        <p
                          className={`mt-1 text-right font-mono text-[10.5px] ${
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
                    <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-[#27272a] bg-[#121212] px-3.5 py-2.5 text-[13px] text-neutral-300">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                      <span>Поддержка печатает...</span>
                    </div>
                  </div>
                )}
              </>
            )}

            {activeTarget.type !== 'support' && (
              <>
                {currentRoomMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#27272a] bg-[#121212] text-neutral-300">
                      {activeTarget.type === 'general' ? (
                        <Hash className="h-5 w-5" />
                      ) : activeTarget.type === 'group' ? (
                        <Users className="h-5 w-5" />
                      ) : (
                        <User className="h-5 w-5" />
                      )}
                    </div>
                    <p className="mt-3 font-display text-[15px] font-semibold text-white">
                      {activeTarget.type === 'general'
                        ? 'Общий чат VesperX'
                        : activeTarget.type === 'group' && activeGroup
                          ? `Группа «${activeGroup.name}»`
                          : activeDmUser
                            ? `Начните диалог с ${activeDmUser.name}`
                            : 'Выберите диалог'}
                    </p>
                    <p className="mt-1 max-w-sm text-[13px] text-neutral-500">
                      Напишите сообщение, прикрепите скриншот или карточку компании из базы — сообщения синхронизируются в реальном времени.
                    </p>
                  </div>
                ) : (
                  currentRoomMessages.map((msg) => {
                    const isMe = Boolean(msg.isCurrentUser);
                    const isActiveMatch = activeMatchedMessageId === msg.id;

                    return (
                      <div
                        key={msg.id}
                        data-msg-id={msg.id}
                        className={`flex items-end gap-2.5 ${
                          isMe ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        {/* Clickable Sender Avatar in General / Group Chats */}
                        {!isMe && isGroupChannel && (
                          <button
                            type="button"
                            onClick={() => handleOpenSenderProfile(msg)}
                            title={`Открыть профиль ${msg.senderName}`}
                            className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#27272a] bg-[#121212] font-display text-[11px] font-semibold text-white transition-colors hover:border-neutral-500"
                          >
                            {msg.senderAvatarUrl ? (
                              <img
                                src={msg.senderAvatarUrl}
                                alt={msg.senderName}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              getInitials(msg.senderName)
                            )}
                          </button>
                        )}

                        <div
                          className={`flex max-w-[84%] flex-col sm:max-w-[72%] ${
                            isMe ? 'items-end' : 'items-start'
                          }`}
                        >
                          {/* Clickable Sender Name in General / Group Chats */}
                          {!isMe && isGroupChannel && (
                            <div className="mb-1 flex items-center gap-1.5 pl-1">
                              <button
                                type="button"
                                onClick={() => handleOpenSenderProfile(msg)}
                                className="text-[12px] font-medium text-neutral-200 transition-colors hover:text-white hover:underline"
                              >
                                {msg.senderName}
                              </button>
                              <span className="font-mono text-[10.5px] text-neutral-500">
                                @{msg.senderUsername}
                              </span>
                            </div>
                          )}

                          <div
                            className={`rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed transition-shadow ${
                              isMe
                                ? 'rounded-br-sm bg-white text-black'
                                : 'rounded-bl-sm border border-white/[0.08] bg-[#111113]/90 text-neutral-100'
                            } ${isActiveMatch ? 'ring-2 ring-[#38bdf8]/75' : ''}`}
                          >
                            {msg.companyCard && (
                              <div
                                className={
                                  msg.content || msg.attachments?.length ? 'mb-2.5' : ''
                                }
                              >
                                <MessageCompanyCard
                                  card={msg.companyCard}
                                  isOwn={isMe}
                                  onOpenInSearch={onOpenCompanyInSearch}
                                />
                              </div>
                            )}

                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="mb-2 space-y-2">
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
                                        className="max-h-60 w-auto rounded-xl object-cover"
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
                                          : 'border-[#27272a] bg-[#09090b] text-neutral-200'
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
                              <p className="whitespace-pre-line">
                                {renderHighlightedText(msg.content, messageSearchQuery, isMe)}
                              </p>
                            )}

                            <p
                              className={`mt-1 text-right font-mono text-[10.5px] ${
                                isMe ? 'text-neutral-600' : 'text-neutral-500'
                              }`}
                            >
                              {formatTime(msg.createdAt)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </>
            )}
          </div>

          {/* Pending Attachments / Company Card Preview Strip */}
          {(pendingAttachments.length > 0 || pendingCompanyCard) && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#27272a] bg-[#121212] px-4 py-2.5 sm:px-5">
              {pendingCompanyCard && (
                <div className="flex items-center gap-2 rounded-lg border border-[#27272a] bg-[#09090b] px-2.5 py-1.5 text-[12px] text-neutral-200">
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                  <span className="max-w-[180px] truncate font-medium text-white">
                    {pendingCompanyCard.name}
                  </span>
                  <span className="text-neutral-500">· {pendingCompanyCard.city}</span>
                  <button
                    type="button"
                    onClick={() => setPendingCompanyCard(null)}
                    aria-label="Убрать карточку компании"
                    className="ml-1 text-neutral-500 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {pendingAttachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center gap-2 rounded-lg border border-[#27272a] bg-[#09090b] px-2.5 py-1.5 text-[12px] text-neutral-200"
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
                    aria-label="Удалить изображение"
                    className="text-neutral-500 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Clean Composer Bar: Image Upload + Attach Company from DB + Text Input + Send (NO Microphone) */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-[#27272a] bg-[#121212] px-3.5 py-3 sm:px-5"
          >
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleImagesSelected(e.target.files);
                e.currentTarget.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              title="Прикрепить изображение"
              aria-label="Прикрепить изображение"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#27272a] bg-[#09090b] text-neutral-400 transition-colors hover:border-neutral-600 hover:text-white"
            >
              <ImagePlus className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setCompanyPickerOpen(true)}
              title="Прикрепить компанию из базы"
              aria-label="Прикрепить компанию из базы"
              className={`flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium transition-colors ${
                pendingCompanyCard
                  ? 'border-white/40 bg-[#1a1a1f] text-white'
                  : 'border-[#27272a] bg-[#09090b] text-neutral-300 hover:border-neutral-600 hover:text-white'
              }`}
            >
              <Building2 className="h-4 w-4 text-neutral-400" />
              <span className="hidden lg:inline">Компания</span>
            </button>

            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                activeTarget.type === 'general'
                  ? 'Написать в общий чат VesperX...'
                  : activeTarget.type === 'support'
                    ? 'Написать в поддержку VesperX...'
                    : 'Написать сообщение...'
              }
              className="h-10 min-w-0 flex-1 rounded-lg border border-[#27272a] bg-[#09090b] px-3.5 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-neutral-500 focus:outline-none"
            />

            <button
              type="submit"
              disabled={
                sending ||
                (!draft.trim() && pendingAttachments.length === 0 && !pendingCompanyCard)
              }
              aria-label="Отправить сообщение"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-black transition-colors hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-35"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </form>
          </div>

          {/* Telegram-style Right Slide-over Info & Participants Sidebar */}
          <AnimatePresence>
            {infoDrawerOpen && (
              <motion.aside
                initial={{ opacity: 0, x: 28 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 24 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-y-0 right-0 z-30 flex w-[285px] max-w-[85vw] flex-col border-l border-white/[0.08] bg-[#111113]/95 backdrop-blur-2xl shadow-2xl xl:static xl:z-auto xl:shadow-none"
              >
                <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
                  <span className="font-display text-[13.5px] font-semibold text-white">
                    Инфо о чате
                  </span>
                  <button
                    type="button"
                    onClick={() => setInfoDrawerOpen(false)}
                    aria-label="Закрыть панель информации"
                    className="flex h-7.5 w-7.5 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/[0.06] hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Chat Identity Summary */}
                <div className="border-b border-white/[0.08] px-4 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-[#09090b] font-display text-[13px] font-semibold text-white">
                      {activeTarget.type === 'support' ? (
                        <Headphones className="h-5 w-5" />
                      ) : activeTarget.type === 'general' ? (
                        <Hash className="h-5 w-5" />
                      ) : activeTarget.type === 'group' ? (
                        <Users className="h-5 w-5" />
                      ) : activeDmUser?.avatarUrl ? (
                        <img
                          src={activeDmUser.avatarUrl}
                          alt={activeDmUser.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(activeDmUser?.name || 'VX')
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-display text-[14.5px] font-semibold text-white">
                        {activeTarget.type === 'support'
                          ? 'Поддержка VesperX'
                          : activeTarget.type === 'general'
                            ? 'Общий чат VesperX'
                            : activeTarget.type === 'group' && activeGroup
                              ? activeGroup.name
                              : activeDmUser?.name || 'Личный диалог'}
                      </p>
                      <p className="mt-0.5 text-[12px] text-neutral-400">
                        {activeTarget.type === 'support'
                          ? 'Служба поддержки'
                          : activeTarget.type === 'general'
                            ? `${Math.max(1, drawerMembers.length)} участников`
                            : activeTarget.type === 'group' && activeGroup
                              ? `${activeGroup.memberIds.length} участников`
                              : activeDmUser
                                ? `@${activeDmUser.username}`
                                : ''}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Participants List */}
                <div className="flex-1 overflow-y-auto px-2.5 py-3">
                  <div className="mb-2 flex items-center justify-between px-2">
                    <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-500">
                      {activeTarget.type === 'dm' ? 'Участник' : 'Участники'}
                    </span>
                    <span className="font-mono text-[11px] text-neutral-500">
                      {activeTarget.type === 'support' ? '1' : drawerMembers.length}
                    </span>
                  </div>

                  {activeTarget.type === 'support' ? (
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 text-[12.5px] leading-relaxed text-neutral-300">
                      Команда VesperX отвечает по вопросам базы компаний, CRM-канбана и доступа к платформе.
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      {drawerMembers.map((member) => {
                        const isSelf = member.id === profile.id;
                        const isCreator =
                          activeTarget.type === 'group' &&
                          activeGroup?.creatorId === member.id;
                        return (
                          <button
                            key={member.id}
                            type="button"
                            onClick={() => onOpenUserProfile(member)}
                            className="group flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors hover:bg-white/[0.06]"
                          >
                            <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-[#09090b] font-display text-[11px] font-semibold text-white">
                              {member.avatarUrl ? (
                                <img
                                  src={member.avatarUrl}
                                  alt={member.name}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                getInitials(member.name)
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-[13px] font-medium text-white group-hover:underline">
                                  {member.name}
                                </span>
                                {isSelf && (
                                  <span className="shrink-0 rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-neutral-300">
                                    Вы
                                  </span>
                                )}
                                {isCreator && (
                                  <span className="shrink-0 rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-neutral-300">
                                    Создатель
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-[11.5px] text-neutral-400">
                                <span className="font-mono">@{member.username}</span>
                                {member.role ? ` · ${member.role}` : ''}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Group Management Actions (Leave / Delete for custom user groups) */}
                {activeTarget.type === 'group' && activeGroup && (
                  <div className="space-y-1.5 border-t border-white/[0.08] p-3">
                    {onLeaveGroupChat && (
                      <button
                        type="button"
                        disabled={leavingOrDeletingGroup}
                        onClick={() => void handleLeaveGroup()}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[12.5px] font-medium text-neutral-200 transition-colors hover:border-amber-500/35 hover:bg-amber-500/10 hover:text-amber-300 disabled:opacity-50"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Выйти из группы</span>
                      </button>
                    )}

                    {isGroupCreator && onDeleteGroupChat && (
                      <button
                        type="button"
                        disabled={leavingOrDeletingGroup}
                        onClick={() => void handleDeleteGroup()}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-[12.5px] font-medium text-rose-300 transition-colors hover:border-rose-500/45 hover:bg-rose-500/20 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Удалить группу</span>
                      </button>
                    )}
                  </div>
                )}
              </motion.aside>
            )}
          </AnimatePresence>
        </section>
      </div>

      {/* Modal 1: «Написать участнику» (Live Supabase profiles search) */}
      <AnimatePresence>
        {directModalOpen && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDirectModalOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Написать участнику"
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              className="relative z-10 flex max-h-[82vh] w-full max-w-[460px] flex-col overflow-hidden rounded-xl border border-[#27272a] bg-[#121212] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#27272a] px-5 py-3.5">
                <h3 className="font-display text-[15px] font-semibold text-white">
                  Написать участнику
                </h3>
                <button
                  type="button"
                  onClick={() => setDirectModalOpen(false)}
                  aria-label="Закрыть"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272a] bg-[#09090b] text-neutral-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="border-b border-[#27272a] p-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                  <input
                    type="text"
                    autoFocus
                    value={directQuery}
                    onChange={(e) => setDirectQuery(e.target.value)}
                    placeholder="Имя, @username, специализация или город..."
                    className="h-10 w-full rounded-lg border border-[#27272a] bg-[#09090b] pl-9 pr-8 text-[13px] text-white placeholder:text-neutral-500 focus:border-neutral-500 focus:outline-none"
                  />
                  {directSearching && (
                    <Loader2 className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-neutral-400" />
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2">
                {directModalUsers.length === 0 ? (
                  <p className="py-10 text-center text-[13px] text-neutral-500">
                    {directSearching ? 'Поиск участников...' : 'Участники не найдены'}
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    {directModalUsers.map((user) => (
                      <div
                        key={user.id}
                        onClick={() => openDirectWithUser(user)}
                        className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-[#1a1a1f]"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDirectModalOpen(false);
                            onOpenUserProfile(user);
                          }}
                          className="flex h-9.5 w-9.5 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#27272a] bg-[#09090b] font-display text-[12px] font-semibold text-white"
                        >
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
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-medium text-white">
                            {user.name}
                          </p>
                          <p className="truncate text-[12px] text-neutral-400">
                            <span className="font-mono">@{user.username}</span> · {user.role}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal 2: «Создать группу» */}
      <AnimatePresence>
        {groupModalOpen && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setGroupModalOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.form
              role="dialog"
              aria-modal="true"
              aria-label="Создать группу"
              onSubmit={(e) => void handleCreateGroupSubmit(e)}
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              className="relative z-10 flex max-h-[85vh] w-full max-w-[480px] flex-col overflow-hidden rounded-xl border border-[#27272a] bg-[#121212] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#27272a] px-5 py-3.5">
                <h3 className="font-display text-[15px] font-semibold text-white">
                  Создать группу
                </h3>
                <button
                  type="button"
                  onClick={() => setGroupModalOpen(false)}
                  aria-label="Закрыть"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272a] bg-[#09090b] text-neutral-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 border-b border-[#27272a] p-4">
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-neutral-300">
                    Название группы
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="Например: Команда по дизайну и продажам"
                    className="h-10 w-full rounded-lg border border-[#27272a] bg-[#09090b] px-3.5 text-[13px] text-white placeholder:text-neutral-500 focus:border-neutral-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-neutral-300">
                    Участники ({selectedGroupMemberIds.length})
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                    <input
                      type="text"
                      value={groupMemberQuery}
                      onChange={(e) => setGroupMemberQuery(e.target.value)}
                      placeholder="Найти участников по имени или @username..."
                      className="h-9.5 w-full rounded-lg border border-[#27272a] bg-[#09090b] pl-9 pr-8 text-[13px] text-white placeholder:text-neutral-500 focus:border-neutral-500 focus:outline-none"
                    />
                    {groupSearching && (
                      <Loader2 className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-neutral-400" />
                    )}
                  </div>
                </div>

                {selectedGroupMemberIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedGroupMemberIds.map((id) => {
                      const u = userByIdMap.get(id);
                      if (!u) return null;
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#27272a] bg-[#09090b] px-2 py-1 text-[12px] text-neutral-200"
                        >
                          <span>{u.name}</span>
                          <button
                            type="button"
                            onClick={() => toggleGroupMember(id)}
                            className="text-neutral-500 hover:text-white"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-2">
                {groupModalUsers.length === 0 ? (
                  <p className="py-8 text-center text-[13px] text-neutral-500">
                    Участники не найдены
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    {groupModalUsers.map((user) => {
                      const checked = selectedGroupMemberIds.includes(user.id);
                      return (
                        <button
                          key={user.id}
                          type="button"
                          onClick={() => toggleGroupMember(user.id)}
                          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                            checked ? 'bg-[#1a1a1f]' : 'hover:bg-[#18181b]'
                          }`}
                        >
                          <span
                            className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition-colors ${
                              checked
                                ? 'border-white bg-white text-black'
                                : 'border-[#27272a] bg-[#09090b]'
                            }`}
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                          <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#27272a] bg-[#09090b] text-[11px] font-semibold text-white">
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
                            <p className="truncate text-[13px] font-medium text-white">
                              {user.name}
                            </p>
                            <p className="truncate text-[11.5px] text-neutral-400">
                              <span className="font-mono">@{user.username}</span> · {user.role}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#27272a] px-4 py-3">
                <button
                  type="button"
                  onClick={() => setGroupModalOpen(false)}
                  className="rounded-lg border border-[#27272a] bg-[#09090b] px-3.5 py-2 text-[13px] font-medium text-neutral-300 hover:text-white"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={
                    creatingGroup ||
                    groupName.trim().length < 2 ||
                    selectedGroupMemberIds.length === 0
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {creatingGroup && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Создать группу</span>
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Modal 3: «Прикрепить компанию из базы» (Live Supabase companies search) */}
      <AnimatePresence>
        {companyPickerOpen && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCompanyPickerOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Прикрепить компанию из базы"
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              className="relative z-10 flex max-h-[82vh] w-full max-w-[520px] flex-col overflow-hidden rounded-xl border border-[#27272a] bg-[#121212] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#27272a] px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-neutral-400" />
                  <h3 className="font-display text-[15px] font-semibold text-white">
                    Прикрепить компанию из базы
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCompanyPickerOpen(false)}
                  aria-label="Закрыть"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272a] bg-[#09090b] text-neutral-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="border-b border-[#27272a] p-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                  <input
                    type="text"
                    autoFocus
                    value={companyQuery}
                    onChange={(e) => setCompanyQuery(e.target.value)}
                    placeholder="Поиск компании по названию, городу или нише..."
                    className="h-10 w-full rounded-lg border border-[#27272a] bg-[#09090b] pl-9 pr-8 text-[13px] text-white placeholder:text-neutral-500 focus:border-neutral-500 focus:outline-none"
                  />
                  {searchingCompanies && (
                    <Loader2 className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-neutral-400" />
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2">
                {pickerCompanies.length === 0 ? (
                  <p className="py-10 text-center text-[13px] text-neutral-500">
                    {searchingCompanies ? 'Ищем компании...' : 'Компании не найдены'}
                  </p>
                ) : (
                  <div className="space-y-1">
                    {pickerCompanies.map((biz) => (
                      <button
                        key={biz.id}
                        type="button"
                        onClick={() => handleSelectCompanyToAttach(biz)}
                        className="flex w-full items-center justify-between gap-3 rounded-lg border border-transparent px-3 py-2.5 text-left transition-colors hover:border-[#27272a] hover:bg-[#1a1a1f]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-[13.5px] font-medium text-white">
                              {biz.name}
                            </p>
                            {biz.status === 'no_site' && (
                              <span className="shrink-0 rounded border border-[#4c1d24] bg-[#2a1215] px-1.5 py-0.5 text-[10px] font-medium text-[#f87171]">
                                Нет сайта
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-neutral-400">
                            <span>{biz.city}</span>
                            <span aria-hidden="true" className="text-neutral-600">
                              ·
                            </span>
                            <span className="truncate">{biz.nicheLabel}</span>
                            {biz.rating > 0 && (
                              <>
                                <span aria-hidden="true" className="text-neutral-600">
                                  ·
                                </span>
                                <span className="inline-flex items-center gap-0.5 font-mono text-[11.5px] text-neutral-300">
                                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                  {biz.rating.toFixed(1)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <span className="shrink-0 rounded-lg border border-[#27272a] bg-[#09090b] px-2.5 py-1 text-[11.5px] font-medium text-neutral-200">
                          Выбрать
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Image Lightbox */}
      <AnimatePresence>
        {lightboxSrc && (
          <div
            onClick={() => setLightboxSrc(null)}
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          >
            <button
              type="button"
              onClick={() => setLightboxSrc(null)}
              aria-label="Закрыть просмотр"
              className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-lg border border-[#27272a] bg-[#121212] text-white hover:border-neutral-500"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxSrc}
              alt="Просмотр изображения"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[88vh] max-w-[92vw] rounded-xl border border-[#27272a] object-contain shadow-2xl"
            />
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
