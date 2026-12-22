import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Globe, Link2, Loader2 } from 'lucide-react';
import { CaseStudy, DealRecord, PlatformUser, UserProfile } from '../types';
import { mapCaseRow, mapProfileRow, normalizeUsername, supabase } from '../lib/supabase';
import { RankProgress } from '../utils/vesperHelpers';
import { useLanguage } from '../contexts/LanguageContext';
import { VesperLogo } from './VesperLogo';
import { VesperIdCard, VesperIdCardData, VesperIdProject } from './VesperIdCard';

interface PublicCardViewProps {
  username: string;
  isAuthenticated: boolean;
  currentProfile?: UserProfile;
  currentRankInfo?: RankProgress;
  currentDeals?: Record<string, DealRecord>;
  platformUsers?: PlatformUser[];
  allCases?: CaseStudy[];
  onBackToApp: () => void;
  onOpenFounderCard?: () => void;
  onNotify?: (message: string) => void;
}

export const PublicCardView: React.FC<PublicCardViewProps> = ({
  username,
  isAuthenticated,
  currentProfile,
  currentRankInfo,
  currentDeals,
  platformUsers = [],
  allCases = [],
  onBackToApp,
  onOpenFounderCard,
  onNotify,
}) => {
  const { language, copy } = useLanguage();
  const cleanTarget = normalizeUsername(username);
  const [loading, setLoading] = useState(false);
  const [remoteUser, setRemoteUser] = useState<PlatformUser | null>(null);
  const [remoteCases, setRemoteCases] = useState<CaseStudy[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);

  const isOwnProfile = Boolean(
    currentProfile &&
      cleanTarget &&
      normalizeUsername(currentProfile.username) === cleanTarget
  );

  const matchedLocalUser = useMemo(
    () =>
      platformUsers.find((u) => normalizeUsername(u.username) === cleanTarget) ?? null,
    [platformUsers, cleanTarget]
  );

  useEffect(() => {
    if (!cleanTarget) return;
    let active = true;

    const loadPublicProfile = async () => {
      if (!isOwnProfile && !matchedLocalUser) {
        setLoading(true);
      }

      try {
        const { data: profileRow } = await supabase
          .from('public_profiles')
          .select('*')
          .ilike('username', cleanTarget)
          .maybeSingle();

        if (!active) return;

        if (profileRow) {
          const mappedUser = mapProfileRow(profileRow as Record<string, unknown>);
          setRemoteUser(mappedUser);

          const { data: caseRows } = await supabase
            .from('cases')
            .select('*')
            .eq('author_id', mappedUser.id)
            .order('created_at', { ascending: false });

          if (active && Array.isArray(caseRows)) {
            const pMap = new Map<string, PlatformUser>([[mappedUser.id, mappedUser]]);
            const mapped = caseRows
              .map((r) => mapCaseRow(r as Record<string, unknown>, pMap))
              .filter((c) => !c.isHidden);
            setRemoteCases(mapped);
          }
        }
      } catch {
        // Fallback smoothly to local state when available
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadPublicProfile();
    return () => {
      active = false;
    };
  }, [cleanTarget, isOwnProfile, matchedLocalUser]);

  const cardData = useMemo<VesperIdCardData | null>(() => {
    if (isOwnProfile && currentProfile) {
      return {
        name: currentProfile.name,
        username: currentProfile.username,
        role: currentProfile.senderRole,
        city: currentProfile.city,
        level: currentRankInfo?.level ?? remoteUser?.level ?? 1,
        rankTitle: currentRankInfo?.rankTitle ?? remoteUser?.rankTitle ?? 'Специалист',
        avatarUrl: currentProfile.avatarUrl || remoteUser?.avatarUrl,
        bannerUrl: currentProfile.bannerUrl || remoteUser?.bannerUrl,
        bio: currentProfile.bio || remoteUser?.bio,
        telegramUrl: currentProfile.telegramUrl || remoteUser?.telegramUrl,
        portfolioUrl: currentProfile.portfolioUrl || remoteUser?.portfolioUrl,
        isVerified: Boolean(
          currentProfile.isVerified ??
            currentProfile.badges?.includes('verified') ??
            remoteUser?.isVerified
        ),
        isPro: Boolean(currentProfile.isPro ?? remoteUser?.isPro),
        customBadge: currentProfile.customBadge || remoteUser?.customBadge,
      };
    }

    const user = remoteUser ?? matchedLocalUser;
    if (!user) return null;

    return {
      name: user.name,
      username: user.username,
      role: user.role,
      city: user.city,
      level: user.level,
      rankTitle: user.rankTitle,
      avatarUrl: user.avatarUrl,
      bannerUrl: user.bannerUrl,
      bio: user.bio,
      telegramUrl: user.telegramUrl,
      portfolioUrl: user.portfolioUrl,
      isVerified: Boolean(user.isVerified ?? user.badges?.includes('verified')),
      isPro: Boolean(user.isPro),
      customBadge: user.customBadge,
    };
  }, [isOwnProfile, currentProfile, currentRankInfo, remoteUser, matchedLocalUser]);

  const projects = useMemo<VesperIdProject[]>(() => {
    const out: VesperIdProject[] = [];
    const seen = new Set<string>();

    const pushUnique = (item: VesperIdProject) => {
      const key = `${item.clientName.toLowerCase()}::${(item.liveUrl ?? '').toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push(item);
    };

    if (isOwnProfile && currentDeals) {
      Object.values(currentDeals)
        .filter((d) => d.stage === 'completed' && Boolean(d.liveUrl))
        .forEach((d) =>
          pushUnique({
            id: `deal-${d.businessId}`,
            clientName: d.clientName,
            city: d.city,
            nicheLabel: d.nicheLabel,
            liveUrl: d.liveUrl,
            previewImage: d.previewImage,
            checkAmount: d.amount,
            note: d.note,
            durationLabel: `${d.durationDays ?? 14} дн.`,
          })
        );
    }

    const sourceCases =
      remoteCases.length > 0
        ? remoteCases
        : allCases.filter(
            (c) =>
              !c.isHidden &&
              (normalizeUsername(c.authorUsername) === cleanTarget ||
                (remoteUser?.id && c.authorId === remoteUser.id))
          );

    sourceCases.forEach((c) =>
      pushUnique({
        id: `case-${c.id}`,
        clientName: c.clientName,
        city: c.city,
        nicheLabel: c.nicheLabel,
        liveUrl: c.liveUrl,
        previewImage: c.previewImage,
        checkAmount: c.checkAmount,
        note: c.resultMetric || c.format,
        durationLabel: c.duration,
      })
    );

    return out;
  }, [isOwnProfile, currentDeals, remoteCases, allCases, cleanTarget, remoteUser?.id]);

  const displayUrl = `vesperx.ru/@${cardData?.username || cleanTarget}`;
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/@${cardData?.username || cleanTarget}`
      : `https://${displayUrl}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onNotify?.('Ссылка на визитку скопирована');
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      onNotify?.('Не удалось скопировать ссылку');
    }
  };

  return (
    <div className="relative min-h-screen bg-[#050507] text-[#F5F5F7]">
      {/* Subtle ambient monochrome glow */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute left-1/2 top-[-140px] h-[480px] w-[960px] -translate-x-1/2 rounded-full blur-[120px]"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(255,255,255,0.06) 0%, transparent 72%)',
          }}
        />
      </div>

      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#050507]/85 backdrop-blur-2xl">
        <div className="mx-auto flex h-14 max-w-[920px] items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={onBackToApp}
            className="inline-flex items-center gap-2 text-[13px] font-medium text-neutral-300 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>
              {isAuthenticated
                ? language === 'en'
                  ? 'Back to VesperX'
                  : 'Вернуться в VesperX'
                : language === 'en'
                  ? 'Sign in to VesperX'
                  : 'Войти в VesperX'}
            </span>
          </button>

          <div className="flex items-center gap-2">
            <VesperLogo size="sm" />
            <span className="font-mono text-[11.5px] text-neutral-400">VesperX ID</span>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-[920px] px-4 py-8 sm:px-6 sm:py-12">
        {loading ? (
          <div className="vesper-glass flex min-h-[340px] flex-col items-center justify-center gap-3 rounded-3xl p-10">
            <Loader2 className="h-5 w-5 animate-spin text-white" />
            <p className="text-[13.5px] text-neutral-400">
              {language === 'en'
                ? `Loading card @${cleanTarget}...`
                : `Загружаем визитку @${cleanTarget}...`}
            </p>
          </div>
        ) : !cardData ? (
          <div className="vesper-glass rounded-3xl p-10 text-center">
            <p className="font-display text-[19px] font-bold text-white">
              {language === 'en'
                ? `Card @${cleanTarget || 'unknown'} not found`
                : `Визитка @${cleanTarget || 'unknown'} не найдена`}
            </p>
            <p className="mt-2 text-[13.5px] text-neutral-400">
              {language === 'en'
                ? 'Check the URL or return to the VesperX home screen.'
                : 'Проверьте правильность ссылки или вернитесь на главную страницу VesperX.'}
            </p>
            <button
              type="button"
              onClick={onBackToApp}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-white px-5 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200"
            >
              <ArrowLeft className="h-4 w-4" />
              {language === 'en' ? 'Go to VesperX' : 'Перейти в VesperX'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-neutral-400">
                <Globe className="h-3.5 w-3.5" />
                {displayUrl}
              </span>

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.05] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:border-white/[0.24] hover:bg-white/[0.1]"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    {copy.card.copiedLinkBtn}
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    {language === 'en' ? 'Share card' : 'Поделиться визиткой'}
                  </>
                )}
              </button>
            </div>

            <article className="vesper-glass overflow-hidden rounded-3xl">
              <VesperIdCard
                data={cardData}
                projects={projects}
                cardUrl={shareUrl}
                onOpenFounderCard={onOpenFounderCard}
                emptyProjectsText={
                  language === 'en'
                    ? 'Verified case studies will appear here once published.'
                    : 'Подтверждённые кейсы специалиста появятся здесь после публикации.'
                }
              />
            </article>
          </div>
        )}

        <footer className="mt-10 flex items-center justify-center border-t border-white/[0.06] pt-6 text-[12px] text-neutral-500">
          <span>
            {language === 'en' ? 'VesperX ID · Built by ' : 'VesperX ID · Создано '}
            {onOpenFounderCard ? (
              <button
                type="button"
                onClick={onOpenFounderCard}
                className="cursor-pointer font-medium text-neutral-400 transition-colors hover:text-white"
              >
                Ralph
              </button>
            ) : (
              'Ralph'
            )}
          </span>
        </footer>
      </main>
    </div>
  );
};
