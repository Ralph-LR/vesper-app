import React, { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';
import { ActiveTab, Business } from './types';
import { BUSINESSES } from './data/businesses';
import { useVesperStore } from './hooks/useVesperStore';
import { TopBar } from './components/TopBar';
import { VitrinaView } from './components/VitrinaView';
import { VolnaView } from './components/VolnaView';
import { CompanyDetailView } from './components/CompanyDetailView';
import { ProfileView } from './components/ProfileView';
import { OfferModal } from './components/OfferModal';

interface ToastItem {
  id: number;
  message: string;
}

export default function App() {
  const store = useVesperStore();
  const [activeTab, setActiveTab] = useState<ActiveTab>('vitrina');
  const [openedBusinessId, setOpenedBusinessId] = useState<string | null>(null);
  const [offerModalState, setOfferModalState] = useState<{
    open: boolean;
    business: Business | null;
    channel: 'whatsapp' | 'telegram';
  }>({
    open: false,
    business: null,
    channel: 'telegram',
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const handleOpenBusiness = useCallback(
    (business: Business) => {
      store.recordView(business.id);
      setOpenedBusinessId(business.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [store]
  );

  const handleCopyPhone = useCallback(
    async (phone: string, companyName: string) => {
      try {
        await navigator.clipboard.writeText(phone);
        notify(`Телефон «${companyName}» скопирован`);
      } catch {
        notify(`Телефон: ${phone}`);
      }
    },
    [notify]
  );

  const handleOpenOffer = useCallback(
    (business: Business | null, channel: 'whatsapp' | 'telegram') => {
      setOfferModalState({
        open: true,
        business,
        channel,
      });
    },
    []
  );

  const openedBusiness = openedBusinessId
    ? BUSINESSES.find((b) => b.id === openedBusinessId) ?? null
    : null;

  return (
    <div className="min-h-screen bg-[#08080A] text-[#F4F5F7]">
      {/* Subtle top-edge ambient glow on Vitrina & Profile */}
      {activeTab !== 'volna' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[340px] bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,rgba(59,130,246,0.12),transparent_70%)]"
        />
      )}

      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        profile={store.profile}
        level={store.levelInfo.level}
        hasOpenCompany={Boolean(openedBusiness)}
        onResetCompany={() => setOpenedBusinessId(null)}
      />

      <main className="relative z-10">
        {openedBusiness ? (
          <CompanyDetailView
            business={openedBusiness}
            isFavorite={store.favorites.includes(openedBusiness.id)}
            deal={store.deals[openedBusiness.id]}
            onBack={() => setOpenedBusinessId(null)}
            onToggleFavorite={store.toggleFavorite}
            onCopyPhone={handleCopyPhone}
            onOpenOffer={(b, ch) => handleOpenOffer(b, ch)}
            onSetDealStage={store.setDealStage}
            onUpdateDealNote={store.updateDealNote}
            onCompleteDeal={store.completeDealWithUrl}
            onRemoveDeal={store.removeDeal}
            onNotify={notify}
          />
        ) : activeTab === 'vitrina' ? (
          <VitrinaView
            businesses={BUSINESSES}
            favorites={store.favorites}
            deals={store.deals}
            onOpenBusiness={handleOpenBusiness}
            onToggleFavorite={store.toggleFavorite}
            onCopyPhone={handleCopyPhone}
            onOpenOffer={handleOpenOffer}
          />
        ) : activeTab === 'volna' ? (
          <VolnaView
            businesses={BUSINESSES}
            favorites={store.favorites}
            onAddFavorite={store.addFavorite}
            onOpenBusiness={handleOpenBusiness}
            onCopyPhone={handleCopyPhone}
            onOpenOffer={(b, ch) => handleOpenOffer(b, ch)}
            onNotify={notify}
          />
        ) : (
          <ProfileView
            profile={store.profile}
            levelInfo={store.levelInfo}
            businesses={BUSINESSES}
            favorites={store.favorites}
            deals={store.deals}
            history={store.history}
            onOpenBusiness={handleOpenBusiness}
            onToggleFavorite={store.toggleFavorite}
            onCopyPhone={handleCopyPhone}
            onOpenOffer={(b, ch) => handleOpenOffer(b, ch)}
            onSetDealStage={store.setDealStage}
            onCompleteDeal={store.completeDealWithUrl}
            onRemoveDeal={store.removeDeal}
            onUpdateProfile={store.updateProfile}
            onClearHistory={store.clearHistory}
            onNotify={notify}
          />
        )}
      </main>

      {/* Offer Composer & Templates Modal */}
      <OfferModal
        isOpen={offerModalState.open}
        business={offerModalState.business}
        allBusinesses={BUSINESSES}
        initialChannel={offerModalState.channel}
        profile={store.profile}
        onClose={() => setOfferModalState((prev) => ({ ...prev, open: false }))}
        onMarkContacted={(bizId, note) => store.setDealStage(bizId, 'contacted', note)}
        onNotify={notify}
      />

      {/* Crisp Toast Notifications */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-white/[0.12] bg-[#14151D]/95 px-4 py-3 text-[13.5px] font-medium text-white shadow-[0_18px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl"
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
