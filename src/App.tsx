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
import { VolnaView } from './components/VolnaView';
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
import { AdminPanelTab } from './components/AdminPanelTab';
import { PublicCardView } from './components/PublicCardView';
import { PasswordRecoveryModal } from './components/PasswordRecoveryModal';

const WELCOME_SEEN_KEY = 'vesperx_welcome_seen';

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
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
      return 'admin';
    }
    return 'search';
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [chatTarget, setChatTarget] = useState<ChatTarget>({ type: 'support' });
  const [chatInitialDraft, setChatInitialDraft] = useState<string>('');
  const [profileModalUsername, setProfileModalUsername] = useState<string | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [founderCardOpen, setFounderCardOpen] = useState(false);
  const [publicCardUsername, setPublicCardUsername] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return extractPublicCardUsername(window.location.pathname);
  });

  // Strict /admin route guard: non-admins or unauthenticated visitors are redirected immediately to /
  useEffect(() => {
    if (store.authLoading || typeof window === 'undefined') return;
    if (store.session && store.dataLoading && !store.isAdmin) return;
    const isAdminPath = window.location.pathname.startsWith('/admin');
    if (!store.session || !store.isAdmin) {
      if (isAdminPath) {
        window.history.replaceState(null, '', '/');
      }
      if (activeTab === 'admin') {
        setActiveTab('search');
      }
    } else if (isAdminPath && activeTab !== 'admin') {
      setActiveTab('admin');
    }
  }, [store.authLoading, store.dataLoading, store.session, store.isAdmin, activeTab]);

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
    (username: string) => {
      const normalized = username.replace(/^@/, '').toLowerCase();
      const myUsername = store.profile.username.replace(/^@/, '').toLowerCase();
      if (normalized === myUsername) {
        setProfileModalUsername(null);
        setActiveTab('profile');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const found = store.platformUsers.find(
        (u) => u.username.toLowerCase() === normalized
      );
      if (found) {
        setProfileModalUsername(found.username);
      } else {
        notify(`Профиль @${normalized} не найден`);
      }
    },
    [store.profile.username, store.platformUsers, notify]
  );

  const handleMessageUser = useCallback((username: string, prefill?: string) => {
    const normalized = username.replace(/^@/, '').toLowerCase();
    setProfileModalUsername(null);
    setChatTarget({ type: 'dm', username: normalized });
    setChatInitialDraft(prefill ?? '');
    setActiveTab('chats');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleProposeCollaboration = useCallback(
    (user: PlatformUser) => {
      const firstName = user.name.split(' ')[0] || user.name;
      const draft = `Привет, ${firstName}! Посмотрел твой профиль в VesperX — давай обсудим совместный проект для клиента?`;
      handleMessageUser(user.username, draft);
    },
    [handleMessageUser]
  );

  const handleSignOut = useCallback(async () => {
    await store.signOut();
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
      window.history.replaceState(null, '', '/');
    }
    setActiveTab('search');
    setProfileModalUsername(null);
  }, [store]);

  const handleRefreshCompanies = useCallback(async () => {
    const res = await store.refreshCompanies();
    if (res.error) {
      notify(`Ошибка Supabase: ${res.error}`);
    } else if (res.count === 0) {
      notify('База проверена — таблица companies пока пуста');
    } else {
      notify(`Загружено компаний: ${res.count}`);
    }
  }, [store, notify]);

  const activeModalUser = useMemo(() => {
    if (!profileModalUsername) return null;
    return (
      store.platformUsers.find(
        (u) => u.username.toLowerCase() === profileModalUsername.toLowerCase()
      ) ?? null
    );
  }, [profileModalUsername, store.platformUsers]);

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
    notify('Пароль успешно обновлён');
  }, [store, notify]);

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
              <span>Подключаем VesperX...</span>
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
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[#050507] text-[#F5F5F7]">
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

      {/* Multi-layered Apple Pro Display / macOS Dark Liquid Glass Ambient Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="absolute left-1/2 top-[-140px] h-[540px] w-[1120px] -translate-x-1/2 rounded-full blur-[120px]"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(255,255,255,0.065) 0%, rgba(226,232,240,0.024) 44%, transparent 72%)',
          }}
        />
        <div
          className="absolute -left-40 top-[14%] h-[520px] w-[520px] rounded-full blur-[140px]"
          style={{
            background:
              'radial-gradient(circle, rgba(220,230,245,0.042) 0%, rgba(255,255,255,0.014) 48%, transparent 74%)',
          }}
        />
        <div
          className="absolute -right-32 top-[42%] h-[560px] w-[560px] rounded-full blur-[150px]"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,0.036) 0%, rgba(214,224,240,0.014) 50%, transparent 76%)',
          }}
        />
        <div
          className="absolute bottom-[-160px] left-[22%] h-[420px] w-[760px] rounded-full blur-[140px]"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(235,240,248,0.032) 0%, transparent 70%)',
          }}
        />
        <div
          className="absolute inset-x-0 top-14 h-px opacity-60"
          style={{
            background:
              'linear-gradient(90deg, transparent 8%, rgba(255,255,255,0.12) 50%, transparent 92%)',
          }}
        />
      </div>

      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        profile={store.profile}
        isAdmin={store.isAdmin}
        level={store.rankInfo.level}
        news={VESPER_NEWS}
        unreadNewsCount={unreadNewsCount}
        onMarkNewsRead={store.markAllNewsRead}
        onOpenWelcome={() => setWelcomeOpen(true)}
        onOpenFounderCard={() => setFounderCardOpen(true)}
      />

      <main className="relative z-10 flex-1">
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
                isLoading={store.dataLoading}
                companiesError={store.companiesError}
                isRefreshing={store.refreshingCompanies}
                onRefreshCompanies={handleRefreshCompanies}
                platformUsers={store.platformUsers}
                favorites={store.favorites}
                friendUsernames={store.friendUsernames}
                deals={store.deals}
                customScripts={store.customScripts}
                communityScripts={store.communityScripts}
                profile={store.profile}
                onToggleFavorite={store.toggleFavorite}
                onToggleFriend={(username) => void handleToggleFriendWithToast(username)}
                onOpenUserProfile={handleOpenUserProfile}
                onMessageUser={(username) => handleMessageUser(username)}
                onAddToDeals={handleAddToDeals}
                onNotify={notify}
              />
            )}

            {activeTab === 'volna' && (
              <VolnaView
                businesses={store.companies}
                isLoading={store.dataLoading}
                companiesError={store.companiesError}
                isRefreshing={store.refreshingCompanies}
                onRefreshCompanies={handleRefreshCompanies}
                favorites={store.favorites}
                deals={store.deals}
                customScripts={store.customScripts}
                communityScripts={store.communityScripts}
                profile={store.profile}
                onAddFavorite={store.addFavorite}
                onAddToDeals={handleAddToDeals}
                onNotify={notify}
              />
            )}

            {activeTab === 'scripts' && (
              <ScriptsView
                communityScripts={store.communityScripts}
                onSaveToMyScripts={store.addCustomScript}
                onPublishCommunityScript={store.publishCommunityScript}
                onOpenUserProfile={handleOpenUserProfile}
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
                initialDraft={chatInitialDraft}
                onConsumeInitialDraft={() => setChatInitialDraft('')}
                platformUsers={store.platformUsers}
                friendUsernames={store.friendUsernames}
                pinnedRoomIds={store.pinnedRoomIds}
                supportMessages={store.supportMessages}
                roomMessages={store.roomMessages}
                profile={store.profile}
                onAppendSupportMessage={store.appendSupportMessage}
                onClearSupportMessages={store.clearSupportMessages}
                onSendRoomMessage={store.sendRoomMessage}
                onTogglePinRoom={store.togglePinRoom}
                onToggleFriend={(username) => void handleToggleFriendWithToast(username)}
                onOpenUserProfile={handleOpenUserProfile}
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
                customScripts={store.customScripts}
                onToggleFavorite={store.toggleFavorite}
                onAddBusinessToDeals={(biz) => handleAddToDeals(biz)}
                onCreateManualDeal={store.createManualDeal}
                onUpdateDealStage={store.updateDealStage}
                onUpdateDealAmount={store.updateDealAmount}
                onUpdateDealReminder={store.updateDealReminder}
                onCompleteDealVerified={store.completeDealVerified}
                onRemoveDeal={store.removeDeal}
                onAddCustomScript={store.addCustomScript}
                onDeleteCustomScript={store.deleteCustomScript}
                onUpdateProfile={store.updateProfile}
                onAdminUpdateUser={store.adminUpdateUser}
                onAdminCreateCompany={store.adminCreateCompany}
                onAdminUpdateCompany={store.adminUpdateCompany}
                onAdminDeleteCompany={store.adminDeleteCompany}
                onAdminToggleCaseHidden={store.adminToggleCaseHidden}
                onPublishCase={store.publishCase}
                onOpenPublicCard={handleOpenPublicCard}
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
                  activeDealsCount={activeDealsCount}
                  defaultCity={store.profile.city}
                  onAdminUpdateUser={store.adminUpdateUser}
                  onAdminCreateCompany={store.adminCreateCompany}
                  onAdminUpdateCompany={store.adminUpdateCompany}
                  onAdminDeleteCompany={store.adminDeleteCompany}
                  onAdminToggleCaseHidden={store.adminToggleCaseHidden}
                  onPublishCase={store.publishCase}
                  onNotify={notify}
                />
              </section>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenLegal={(doc) => setLegalDoc(doc)}
        onOpenFounderCard={() => setFounderCardOpen(true)}
      />

      <MobileTabBar activeTab={activeTab} onSelectTab={handleSelectTab} />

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
        onNotify={notify}
      />

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />

      <WelcomeModal
        open={welcomeOpen}
        userName={store.profile.name}
        companiesCount={store.companies.length}
        onClose={handleCloseWelcome}
      />

      <FounderCardModal
        open={founderCardOpen}
        onClose={() => setFounderCardOpen(false)}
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
