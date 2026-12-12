import React, { useCallback, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';
import { ActiveTab, Business } from './types';
import { BUSINESSES } from './data/businesses';
import { VESPER_NEWS } from './data/offers';
import { useVesperStore } from './hooks/useVesperStore';
import { TopBar } from './components/TopBar';
import { SearchWorkspaceView } from './components/SearchWorkspaceView';
import { VolnaView } from './components/VolnaView';
import { ScriptsView } from './components/ScriptsView';
import { CasesView } from './components/CasesView';
import { SupportView } from './components/SupportView';
import { ProfileView } from './components/ProfileView';
import { Footer } from './components/Footer';
import { OfflineIndicator } from './components/PWAInstallButton';

interface ToastItem {
  id: number;
  message: string;
}

export default function App() {
  const store = useVesperStore();
  const [activeTab, setActiveTab] = useState<ActiveTab>('search');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const unreadNewsCount = useMemo(
    () => VESPER_NEWS.filter((item) => !store.readNewsIds.includes(item.id)).length,
    [store.readNewsIds]
  );

  const handleSelectTab = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleAddToDeals = useCallback(
    (business: Business, note?: string) => {
      store.upsertDealFromBusiness(business, 'contacted', note);
    },
    [store]
  );

  return (
    <div className="relative flex min-h-screen flex-col bg-[#050507] text-[#F5F5F7]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        profile={store.profile}
        level={store.rankInfo.level}
        news={VESPER_NEWS}
        unreadNewsCount={unreadNewsCount}
        onMarkNewsRead={store.markAllNewsRead}
        onNotify={notify}
      />

      <main className="relative z-10 flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'search' && (
              <SearchWorkspaceView
                businesses={BUSINESSES}
                favorites={store.favorites}
                deals={store.deals}
                profile={store.profile}
                onToggleFavorite={store.toggleFavorite}
                onAddToDeals={handleAddToDeals}
                onNotify={notify}
              />
            )}

            {activeTab === 'volna' && (
              <VolnaView
                businesses={BUSINESSES}
                favorites={store.favorites}
                deals={store.deals}
                profile={store.profile}
                onAddFavorite={store.addFavorite}
                onAddToDeals={handleAddToDeals}
                onNotify={notify}
              />
            )}

            {activeTab === 'scripts' && (
              <ScriptsView
                onSaveToMyScripts={store.addCustomScript}
                onNotify={notify}
              />
            )}

            {activeTab === 'cases' && <CasesView cases={store.allCases} />}

            {activeTab === 'support' && (
              <SupportView
                messages={store.supportMessages}
                profile={store.profile}
                onAppendMessage={store.appendSupportMessage}
                onClearMessages={store.clearSupportMessages}
                onNotify={notify}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileView
                profile={store.profile}
                rankInfo={store.rankInfo}
                businesses={BUSINESSES}
                favorites={store.favorites}
                deals={store.deals}
                customScripts={store.customScripts}
                onToggleFavorite={store.toggleFavorite}
                onAddBusinessToDeals={(biz) => handleAddToDeals(biz)}
                onUpdateDealStage={store.updateDealStage}
                onUpdateDealAmount={store.updateDealAmount}
                onCompleteDealVerified={store.completeDealVerified}
                onRemoveDeal={store.removeDeal}
                onAddCustomScript={store.addCustomScript}
                onDeleteCustomScript={store.deleteCustomScript}
                onUpdateProfile={store.updateProfile}
                onNotify={notify}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onNotify={notify}
      />

      <OfflineIndicator />

      {/* Monochrome Apple Dark Glass Toast Stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/[0.14] bg-[#101014]/95 px-4 py-2.5 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1),0_18px_40px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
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
