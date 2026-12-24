import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { ActiveTab, Business, PlatformUser } from './types';
import { VESPER_NEWS } from './data/offers';
import { useVesperStore } from './hooks/useVesperStore';
import { AuthView } from './components/AuthView';
import { TopBar } from './components/TopBar';
import { MobileTabBar } from './components/MobileTabBar';
import { SearchWorkspaceView } from './components/SearchWorkspaceView';
import { ScriptsView } from './components/ScriptsView';
import { CasesView } from './components/CasesView';
import { ArticlesView } from './components/ArticlesView';
import { ChatsView, ChatTarget } from './components/ChatsView';
import { ProfileView } from './components/ProfileView';
import { UserProfileModal } from './components/UserProfileModal';
import { Footer } from './components/Footer';
import { LegalDocType, LegalModal } from './components/LegalModal';
import { VesperXProCeremony, VesperXSplash } from './components/VesperXSplash';
import { VesperLogo } from './components/VesperLogo';
import { WelcomeModal } from './components/WelcomeModal';
import { FounderCardModal } from './components/FounderCardModal';
import { RalphBusinessCard } from './components/RalphBusinessCard';
import { AdminPanelTab } from './components/AdminPanelTab';
import { PublicCardView } from './components/PublicCardView';
import { PasswordRecoveryModal } from './components/PasswordRecoveryModal';
import { VesperOrbitalWatermark } from './components/VesperOrbitalWatermark';
import { CookieBanner } from './components/CookieBanner';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';

const WELCOME_SEEN_KEY = 'vesperx_welcome_seen';
const ACTIVE_TAB_STORAGE_KEY = 'vesperx_active_tab';
const ADMIN_SUBTAB_STORAGE_KEY = 'vesperx_admin_subtab';
const PROFILE_SUBTAB_STORAGE_KEY = 'vesperx_profile_subtab';
const VALID_ACTIVE_TABS = new Set<ActiveTab>([
  'search',
  'scripts',
  'cases',
  'articles',
  'chats',
  'profile',
  'admin',
]);

function readStoredActiveTab(): ActiveTab {
  if (typeof window === 'undefined') return 'search';
  if (window.location.pathname.startsWith('/admin')) return 'admin';
  try {
    const saved = window.localStorage.getItem(ACTIVE_TAB_STORAGE_KEY);
    if (saved && VALID_ACTIVE_TABS.has(saved as ActiveTab)) {
      return saved as ActiveTab;
    }
  } catch {
    // ignore storage errors
  }
  return 'search';
}

function extractPublicCardUsername(pathname: string): string | null {
  const match = pathname.match(/^\/@([a-zA-Z0-9_.-]+)\/?$/);
  return match ? match[1] : null;
}

interface ToastItem {
  id: number;
  message: string;
}

export default function App() {
  const store = useVesperStore();

  return (
    <LanguageProvider cloudLanguage={store.profile.language}>
      <AppContent store={store} />
    </LanguageProvider>
  );
}

function AppContent({ store }: { store: ReturnType<typeof useVesperStore> }) {
  const { language, copy } = useLanguage();
  const [activeTab, setActiveTab] = useState<ActiveTab>(readStoredActiveTab);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [chatTarget, setChatTarget] = useState<ChatTarget | undefined>(undefined);
  const [chatInitialDraft, setChatInitialDraft] = useState<string>('');
  const [profileModalUsername, setProfileModalUsername] = useState<string | null>(null);
  const [profileModalUserOverride, setProfileModalUserOverride] = useState<PlatformUser | null>(null);
  const [searchFocusCompany, setSearchFocusCompany] = useState<{ id: string; name?: string } | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [founderCardOpen, setFounderCardOpen] = useState(false);
  const [publicCardUsername, setPublicCardUsername] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return extractPublicCardUsername(window.location.pathname);
  });

  // Strict /admin route guard + persist active tab across F5 reloads
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (store.authLoading) return;
    if (store.session && store.dataLoading && !store.isAdmin) return;
    const isAdminPath = window.location.pathname.startsWith('/admin');
    if (!store.session || !store.isAdmin) {
      if (isAdminPath) {
        window.history.replaceState(null, '', '/');
      }
      if (activeTab === 'admin') {
        setActiveTab('search');
        try {
          window.localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, 'search');
        } catch {
          // ignore storage errors
        }
      }
      return;
    }

    if (isAdminPath && activeTab !== 'admin') {
      setActiveTab('admin');
      return;
    }

    if (activeTab === 'admin' && !isAdminPath) {
      window.history.replaceState(null, '', '/admin');
    }
  }, [store.authLoading, store.dataLoading, store.session, store.isAdmin, activeTab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeTab === 'admin' && (store.authLoading || (store.session && store.dataLoading && !store.isAdmin))) {
      return;
    }
    try {
      window.localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, activeTab);
    } catch {
      // ignore storage errors
    }
  }, [activeTab, store.authLoading, store.dataLoading, store.session, store.isAdmin]);

  // Keep /admin and /@username URLs synced with browser Back/Forward navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const cardUser = extractPublicCardUsername(window.location.pathname);
      setPublicCardUsername(cardUser);
      if (cardUser) return;

      const isAdminPath = window.location.pathname.startsWith('/admin');
      if (isAdminPath) {
        if (store.session && store.isAdmin) {
          setActiveTab('admin');
        } else {
          window.history.replaceState(null, '', '/');
          setActiveTab('search');
        }
      } else {
        setActiveTab((prev) => (prev === 'admin' ? 'search' : prev));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [store.session, store.isAdmin]);

  const handleOpenPublicCard = useCallback((username: string) => {
    const clean = username.trim().replace(/^@+/, '');
    if (!clean) return;
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', `/@${clean}`);
    }
    setPublicCardUsername(clean);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleExitPublicCard = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/');
    }
    setPublicCardUsername(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Show Welcome Modal automatically on first login once splash finishes
  useEffect(() => {
    if (store.authLoading || !store.session || store.showLoginSplash) return;
    if (typeof window === 'undefined') return;
    try {
      if (window.localStorage.getItem(WELCOME_SEEN_KEY) !== 'true') {
        setWelcomeOpen(true);
      }
    } catch {
      // ignore storage access errors
    }
  }, [store.authLoading, store.session, store.showLoginSplash]);

  const handleCloseWelcome = useCallback(() => {
    setWelcomeOpen(false);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(WELCOME_SEEN_KEY, 'true');
      } catch {
        // ignore storage access errors
      }
    }
  }, []);

  const notify = useCallback((message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const unreadNewsCount = useMemo(
    () => VESPER_NEWS.filter((item) => !store.readNewsIds.includes(item.id)).length,
    [store.readNewsIds]
  );

  const handleSelectTab = useCallback(
    (tab: ActiveTab) => {
      if (tab === 'admin' && !store.isAdmin) {
        if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
          window.history.replaceState(null, '', '/');
        }
        setActiveTab('search');
        return;
      }

      if (typeof window !== 'undefined') {
        if (tab === 'admin' && !window.location.pathname.startsWith('/admin')) {
          window.history.pushState(null, '', '/admin');
        } else if (tab !== 'admin' && window.location.pathname.startsWith('/admin')) {
          window.history.pushState(null, '', '/');
        }
      }

      setActiveTab(tab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [store.isAdmin]
  );

  const handleAddToDeals = useCallback(
    (business: Business, note?: string) => {
      store.upsertDealFromBusiness(business, 'new', note);
    },
    [store]
  );

  const handleToggleFriendWithToast = useCallback(
    async (username: string) => {
      const res = await store.toggleFriend(username);
      if (res.error) {
        notify(res.error);
        return;
      }
      notify(
        res.isNowFriend
          ? `@${username} добавлен в друзья`
          : `@${username} удалён из друзей`
      );
    },
    [store, notify]
  );

  const handleOpenUserProfile = useCallback(
    (usernameOrUser: string | PlatformUser) => {
      if (typeof usernameOrUser !== 'string') {
        const myUsername = store.profile.username.replace(/^@/, '').toLowerCase();
        if (
          usernameOrUser.id === store.profile.id ||
          usernameOrUser.username.replace(/^@/, '').toLowerCase() === myUsername
        ) {
          setProfileModalUsername(null);
          setProfileModalUserOverride(null);
          setActiveTab('profile');
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        setProfileModalUserOverride(usernameOrUser);
        setProfileModalUsername(usernameOrUser.username);
        return;
      }

      const normalized = usernameOrUser.replace(/^@/, '').toLowerCase();
      const myUsername = store.profile.username.replace(/^@/, '').toLowerCase();
      if (normalized === myUsername) {
        setProfileModalUsername(null);
        setProfileModalUserOverride(null);
        setActiveTab('profile');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const found = store.platformUsers.find(
        (u) => u.username.toLowerCase() === normalized
      );
      if (found) {
        setProfileModalUserOverride(null);
        setProfileModalUsername(found.username);
      } else {
        notify(`Профиль @${normalized} не найден`);
      }
    },
    [store.profile.id, store.profile.username, store.platformUsers, notify]
  );

  const handleMessageUser = useCallback(
    (username: string, prefill?: string) => {
      const normalized = username.replace(/^@/, '').toLowerCase();
      setProfileModalUsername(null);
      setProfileModalUserOverride(null);
      setChatTarget({ type: 'dm', username: normalized });
      setChatInitialDraft(prefill ?? '');
      setActiveTab('chats');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleProposeCollaboration = useCallback(
    (user: PlatformUser) => {
      const firstName = user.name.split(' ')[0] || user.name;
      const draft =
        language === 'en'
          ? `Hi ${firstName}! Saw your VesperX profile — want to team up on a client website project?`
          : `Привет, ${firstName}! Посмотрел твой профиль в VesperX — давай обсудим совместный проект для клиента?`;
      handleMessageUser(user.username, draft);
    },
    [handleMessageUser, language]
  );

  const handleSignOut = useCallback(async () => {
    await store.signOut();
    if (typeof window !== 'undefined') {
      if (window.location.pathname.startsWith('/admin')) {
        window.history.replaceState(null, '', '/');
      }
      try {
        window.localStorage.removeItem(ACTIVE_TAB_STORAGE_KEY);
        window.localStorage.removeItem(ADMIN_SUBTAB_STORAGE_KEY);
        window.localStorage.removeItem(PROFILE_SUBTAB_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
    }
    setActiveTab('search');
    setProfileModalUsername(null);
  }, [store]);

  const handleRefreshCompanies = useCallback(async () => {
    const res = await store.refreshCompanies();
    if (res.error) {
      notify(`Ошибка загрузки: ${res.error}`);
    } else if (res.count === 0) {
      notify('База проверена — компаний пока нет');
    } else {
      notify(`Загружено компаний: ${res.count}`);
    }
  }, [store, notify]);

  const activeModalUser = useMemo(() => {
    if (!profileModalUsername) return null;
    const fromStore = store.platformUsers.find(
      (u) => u.username.toLowerCase() === profileModalUsername.toLowerCase()
    );
    if (fromStore) return fromStore;
    if (
      profileModalUserOverride &&
      profileModalUserOverride.username.toLowerCase() === profileModalUsername.toLowerCase()
    ) {
      return profileModalUserOverride;
    }
    return null;
  }, [profileModalUsername, profileModalUserOverride, store.platformUsers]);

  const visibleCases = useMemo(
    () => store.allCases.filter((c) => !c.isHidden),
    [store.allCases]
  );

  const activeDealsCount = useMemo(
    () => Object.values(store.deals).filter((d) => d.stage !== 'completed').length,
    [store.deals]
  );

  const modalUserCases = useMemo(() => {
    if (!activeModalUser) return [];
    const target = activeModalUser.username.toLowerCase();
    return visibleCases.filter(
      (c) =>
        c.authorId === activeModalUser.id ||
        c.authorUsername?.toLowerCase() === target
    );
  }, [activeModalUser, visibleCases]);

  const modalUserArticles = useMemo(() => {
    if (!activeModalUser) return [];
    const target = activeModalUser.username.toLowerCase();
    return store.allArticles.filter(
      (a) =>
        a.authorId === activeModalUser.id ||
        a.authorUsername.toLowerCase() === target
    );
  }, [activeModalUser, store.allArticles]);

  const handlePasswordRecoverySuccess = useCallback(() => {
    store.completePasswordRecovery();
    setActiveTab('search');
    notify(copy.settings.updatedPasswordBtn);
  }, [store, notify, copy.settings.updatedPasswordBtn]);

  const globalOverlays = (
    <>
      <AnimatePresence>
        {store.showLoginSplash && (
          <VesperXSplash key="vesperx-splash" onComplete={store.dismissLoginSplash} />
        )}
      </AnimatePresence>

      <PasswordRecoveryModal
        open={store.passwordRecoveryOpen}
        onSuccess={handlePasswordRecoverySuccess}
      />

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />

      <FounderCardModal
        open={founderCardOpen}
        onClose={() => setFounderCardOpen(false)}
      />

      <CookieBanner onOpenPrivacy={() => setLegalDoc('privacy')} />
    </>
  );

  // Public VesperX ID Business Card route (/@username) — accessible to everyone
  if (publicCardUsername) {
    return (
      <>
        {globalOverlays}
        <PublicCardView
          username={publicCardUsername}
          isAuthenticated={Boolean(store.session)}
          currentProfile={store.session ? store.profile : undefined}
          currentRankInfo={store.session ? store.rankInfo : undefined}
          currentDeals={store.session ? store.deals : undefined}
          platformUsers={store.platformUsers}
          allCases={visibleCases}
          onBackToApp={handleExitPublicCard}
          onOpenFounderCard={() => setFounderCardOpen(true)}
          onNotify={notify}
        />
      </>
    );
  }

  // Initial Supabase session loading state
  if (store.authLoading) {
    return (
      <>
        {globalOverlays}
        <div className="flex min-h-screen items-center justify-center bg-[#0a0a0a] text-[#F5F5F7]">
          <div className="flex flex-col items-center gap-3.5">
            <VesperLogo size="lg" variant="hero" />
            <div className="flex items-center gap-2 text-[13px] text-neutral-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
              <span>{language === 'en' ? 'Connecting VesperX...' : 'Подключаем VesperX...'}</span>
            </div>
          </div>
        </div>
      </>
    );
  }

  // Unauthenticated SpaceX / Linear Hero-Banner + Auth Screen
  if (!store.session) {
    return (
      <>
        {globalOverlays}
        <AuthView
          onSignInEmail={store.signInWithEmail}
          onSignUpEmail={store.signUpWithEmail}
          onSignInTelegram={store.signInWithTelegram}
          onSignInOAuth={store.signInWithOAuth}
        />
      </>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[#08080a] text-[#F5F5F7]">
      {/* Global iridescent ambient mesh glow & SpaceX-style VESPERX Big Logo behind all workspace pages */}
      <VesperOrbitalWatermark />

      {globalOverlays}

      {/* Luxury Fullscreen VesperX PRO Activation Ceremony */}
      <AnimatePresence>
        {store.proCeremonyTargetName && (
          <VesperXProCeremony
            targetUsername={store.proCeremonyTargetName}
            onComplete={store.dismissProCeremony}
          />
        )}
      </AnimatePresence>

      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        profile={store.profile}
        isAdmin={store.isAdmin}
        level={store.rankInfo.level}
        rankTitle={store.rankInfo.rankTitle}
        activeDealsCount={activeDealsCount}
        deals={store.deals}
        companiesCount={store.companiesTotalCount}
        news={VESPER_NEWS}
        readNotificationIds={store.readNewsIds}
        unreadNewsCount={unreadNewsCount}
        onMarkNewsRead={store.markAllNewsRead}
        onSubmitSupportTicket={store.submitSupportTicket}
        onNotify={notify}
        onOpenWelcome={() => setWelcomeOpen(true)}
      />

      <main className="relative z-10 flex-1 pt-[57px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'search' && (
              <SearchWorkspaceView
                businesses={store.companies}
                initialFocusCompany={searchFocusCompany}
                onConsumeFocusCompany={() => setSearchFocusCompany(null)}
                isLoading={store.dataLoading}
                companiesError={store.companiesError}
                isRefreshing={store.refreshingCompanies}
                onRefreshCompanies={handleRefreshCompanies}
                platformUsers={store.platformUsers}
                favorites={store.favorites}
                friendUsernames={store.friendUsernames}
                deals={store.deals}
                cases={visibleCases}
                onOpenCasesShowcase={() => handleSelectTab('cases')}
                customScripts={store.customScripts}
                communityScripts={store.communityScripts}
                profile={store.profile}
                onToggleFavorite={store.toggleFavorite}
                onToggleFriend={(username) => void handleToggleFriendWithToast(username)}
                onOpenUserProfile={handleOpenUserProfile}
                onMessageUser={(username) => handleMessageUser(username)}
                onAddToDeals={handleAddToDeals}
                onSubmitCrowdLead={store.submitCrowdLead}
                onReportCompanyWebsite={store.reportCompanyWebsite}
                contactQuota={store.contactQuota}
                onConsumeContactReveal={store.consumeContactReveal}
                onAutoCollectFilter={store.autoCollectForFilter}
                onNotify={notify}
              />
            )}

            {activeTab === 'scripts' && (
              <ScriptsView
                customScripts={store.customScripts}
                communityScripts={store.communityScripts}
                onSaveToMyScripts={store.addCustomScript}
                onDeleteCustomScript={store.deleteCustomScript}
                onPublishCommunityScript={store.publishCommunityScript}
                onOpenUserProfile={handleOpenUserProfile}
                onOpenSearch={() => handleSelectTab('search')}
                onNotify={notify}
              />
            )}

            {activeTab === 'cases' && (
              <CasesView
                cases={visibleCases}
                defaultCity={store.profile.city}
                onPublishCase={store.publishCase}
                onOpenUserProfile={handleOpenUserProfile}
                onNotify={notify}
              />
            )}

            {activeTab === 'articles' && (
              <ArticlesView
                articles={store.allArticles}
                onPublishArticle={store.publishArticle}
                onOpenUserProfile={handleOpenUserProfile}
                onNotify={notify}
              />
            )}

            {activeTab === 'chats' && (
              <ChatsView
                initialTarget={chatTarget}
                onConsumeInitialTarget={() => setChatTarget(undefined)}
                initialDraft={chatInitialDraft}
                onConsumeInitialDraft={() => setChatInitialDraft('')}
                platformUsers={store.platformUsers}
                profilesLoaded={!store.dataLoading}
                chatRooms={store.chatRooms}
                roomMessages={store.roomMessages}
                profile={store.profile}
                isAdmin={store.isAdmin}
                chatError={store.chatError}
                roomChatErrors={store.roomChatErrors}
                onRefreshChats={store.refreshChats}
                onLoadRoomMessages={store.loadRoomMessages}
                onOpenOrCreateDm={store.openOrCreateDmRoom}
                onOpenOrCreateSupportRoom={store.openOrCreateSupportRoom}
                onCreateGroupRoom={store.createGroupRoom}
                onUpdateGroupRoom={store.updateGroupRoom}
                onLeaveGroupRoom={store.leaveGroupRoom}
                onDeleteGroupRoom={store.deleteGroupRoom}
                onSendRoomMessage={store.sendRoomMessage}
                onNotify={notify}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileView
                profile={store.profile}
                isAdmin={store.isAdmin}
                rankInfo={store.rankInfo}
                businesses={store.companies}
                allCases={store.allCases}
                platformUsers={store.platformUsers}
                favorites={store.favorites}
                deals={store.deals}
                onToggleFavorite={store.toggleFavorite}
                onAddBusinessToDeals={(biz) => handleAddToDeals(biz)}
                onCreateManualDeal={store.createManualDeal}
                onUpdateDealStage={store.updateDealStage}
                onUpdateDealAmount={store.updateDealAmount}
                onUpdateDealReminder={store.updateDealReminder}
                onCompleteDealVerified={store.completeDealVerified}
                onRemoveDeal={store.removeDeal}
                onUpdateProfile={store.updateProfile}
                onChangePassword={store.changePassword}
                onRefreshProfiles={store.refreshProfiles}
                onAdminUpdateUser={store.adminUpdateUser}
                onAdminCreateCompany={store.adminCreateCompany}
                onAdminUpdateCompany={store.adminUpdateCompany}
                onAdminDeleteCompany={store.adminDeleteCompany}
                onBulkInsertCompanies={store.bulkInsertCompanies}
                siteReports={store.siteReports}
                onModerateSiteReport={store.adminModerateSiteReport}
                supportTickets={store.supportTickets}
                onRefreshSupportTickets={store.refreshSupportTickets}
                onUpdateSupportTicketStatus={store.adminUpdateSupportTicketStatus}
                onAdminToggleCaseHidden={store.adminToggleCaseHidden}
                onPublishCase={store.publishCase}
                onOpenPublicCard={handleOpenPublicCard}
                onOpenFounderCard={() => setFounderCardOpen(true)}
                onOpenSupportChat={() => {
                  setChatTarget({ type: 'support' });
                  handleSelectTab('chats');
                }}
                onSignOut={() => void handleSignOut()}
                onNotify={notify}
              />
            )}

            {activeTab === 'admin' && store.isAdmin && (
              <section className="mx-auto max-w-[1200px] px-4 pb-24 pt-6 sm:px-6 md:pb-16 lg:px-8">
                <AdminPanelTab
                  platformUsers={store.platformUsers}
                  businesses={store.companies}
                  cases={store.allCases}
                  siteReports={store.siteReports}
                  supportTickets={store.supportTickets}
                  activeDealsCount={activeDealsCount}
                  defaultCity={store.profile.city}
                  onAdminUpdateUser={store.adminUpdateUser}
                  onAdminCreateCompany={store.adminCreateCompany}
                  onAdminUpdateCompany={store.adminUpdateCompany}
                  onAdminDeleteCompany={store.adminDeleteCompany}
                  onBulkInsertCompanies={store.bulkInsertCompanies}
                  onModerateSiteReport={store.adminModerateSiteReport}
                  onRefreshSupportTickets={store.refreshSupportTickets}
                  onUpdateSupportTicketStatus={store.adminUpdateSupportTicketStatus}
                  onAdminToggleCaseHidden={store.adminToggleCaseHidden}
                  onPublishCase={store.publishCase}
                  onRefreshProfiles={store.refreshProfiles}
                  onNotify={notify}
                />
              </section>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <RalphBusinessCard
        onSelectTab={handleSelectTab}
        onOpenModal={() => setFounderCardOpen(true)}
      />

      <Footer
        activeTab={activeTab}
        language={store.profile.language}
        onSelectTab={handleSelectTab}
        onOpenLegal={(doc) => setLegalDoc(doc)}
        onOpenFounderCard={() => setFounderCardOpen(true)}
      />

      <MobileTabBar
        activeTab={activeTab}
        language={store.profile.language}
        onSelectTab={handleSelectTab}
      />

      <UserProfileModal
        user={activeModalUser}
        isFriend={
          activeModalUser
            ? store.friendUsernames.includes(activeModalUser.username)
            : false
        }
        cases={modalUserCases}
        articles={modalUserArticles}
        onClose={() => setProfileModalUsername(null)}
        onToggleFriend={(username) => void handleToggleFriendWithToast(username)}
        onMessageUser={(username) => handleMessageUser(username)}
        onProposeCollaboration={handleProposeCollaboration}
        onOpenFounderCard={() => setFounderCardOpen(true)}
        onNotify={notify}
      />

      <WelcomeModal
        open={welcomeOpen}
        userName={store.profile.name}
        companiesCount={store.companiesTotalCount}
        onClose={handleCloseWelcome}
      />

      {/* Monochrome Apple Dark Glass Toast Stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-4 z-50 flex flex-col items-end gap-2 md:bottom-5 md:right-5"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#101014]/95 px-4 py-2.5 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1),0_18px_40px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-white" />
              <span>{toast.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
