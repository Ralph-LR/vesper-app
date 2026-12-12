import React, { useCallback, useState } from 'react';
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
import { ProfileView } from './components/ProfileView';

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

  const handleAddToDeals = useCallback(
    (business: Business, note?: string) => {
      store.upsertDealFromBusiness(business, 'contacted', note);
    },
    [store]
  );

  return (
    <div className="min-h-screen bg-[#08080A] text-[#F4F5F7]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        profile={store.profile}
        level={store.rankInfo.level}
        news={VESPER_NEWS}
        readNewsIds={store.readNewsIds}
        onMarkNewsRead={store.markAllNewsRead}
      />

      <main className="relative z-10">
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
      </main>

      {/* Subtle Toast Stack */}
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
              className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/[0.11] bg-[#14151D]/95 px-4 py-2.5 text-[13px] font-medium text-white shadow-[0_16px_36px_rgba(0,0,0,0.65)] backdrop-blur-xl"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#38BDF8]" />
              <span>{toast.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
