import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Briefcase, Check, Compass, Crown, Sparkles } from 'lucide-react';
import { VesperLogo } from './VesperLogo';
import { VesperProBadge } from './VesperProBadge';

interface VesperXSplashProps {
  onComplete: () => void;
}

/**
 * Minimalist dark welcome splash (#0a0a0a) with VesperX emblem, welcome greeting,
 * and a thin progress bar filling from 0% to 100% over 1.2s followed by smooth fade-out.
 */
export const VesperXSplash: React.FC<VesperXSplashProps> = ({ onComplete }) => {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 1280);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-hidden bg-[#0a0a0a] px-6"
    >
      {/* Subtle monochrome top ambient glow */}
      <div
        className="pointer-events-none absolute h-[380px] w-[380px] rounded-full blur-[110px]"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 48%, transparent 74%)',
        }}
      />

      {/* Centered VesperX Brand + Greeting */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex flex-col items-center text-center"
      >
        <div className="flex items-center gap-3.5">
          <VesperLogo size="lg" variant="hero" />
          <span className="font-display text-[28px] font-bold tracking-[-0.02em] text-white sm:text-[32px]">
            VesperX
          </span>
        </div>

        <p className="mt-4 text-[14.5px] font-medium tracking-[-0.01em] text-neutral-400 sm:text-[15px]">
          Добро пожаловать, рады вас приветствовать
        </p>

        {/* Thin 1.2s Progress Bar */}
        <div className="mt-7 h-[2px] w-[220px] overflow-hidden rounded-full bg-[#262626] sm:w-[260px]">
          <motion.div
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            className="h-full rounded-full bg-white"
          />
        </div>
      </motion.div>
    </motion.div>
  );
};

interface VesperXProCeremonyProps {
  targetUsername: string;
  onComplete: () => void;
}

const PRO_PRIVILEGES = [
  {
    icon: Compass,
    title: 'Приоритетный доступ к поиску лидов',
    subtitle: 'Мгновенный доступ к свежим компаниям без сайта и расширенным фильтрам',
  },
  {
    icon: Briefcase,
    title: 'Безлимит сделок в CRM',
    subtitle: 'Полная канбан-воронка, напоминания и ручное добавление клиентов',
  },
  {
    icon: Crown,
    title: 'Премиум-бейдж PRO в профиле',
    subtitle: 'Металлический знак статуса в шапке профиля и списке участников',
  },
];

/**
 * Fullscreen luxury VesperX PRO Activation Ceremony with concentric light waves,
 * shimmering glass card, strictly single-@ handle display, animated privileges list,
 * and explicit "Продолжить" CTA.
 */
export const VesperXProCeremony: React.FC<VesperXProCeremonyProps> = ({
  targetUsername,
  onComplete,
}) => {
  const cleanUsername = targetUsername.trim().replace(/^@+/, '');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        onComplete();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onComplete]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Церемония активации VesperX PRO"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[210] flex items-center justify-center overflow-hidden bg-black/92 px-4 py-6 backdrop-blur-2xl"
    >
      {/* Deep layered radial champagne-silver illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[680px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(243,223,162,0.22) 0%, rgba(255,255,255,0.09) 34%, rgba(212,212,216,0.025) 60%, transparent 76%)',
        }}
      />

      {/* Concentric expanding light waves radiating from logo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 sm:top-[30%]"
      >
        <div className="vesperx-ceremony-wave-1 absolute left-1/2 top-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#f3dfa2]/35" />
        <div className="vesperx-ceremony-wave-2 absolute left-1/2 top-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25" />
        <div className="vesperx-ceremony-wave-3 absolute left-1/2 top-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#f3dfa2]/20" />
      </div>

      {/* Shimmering Dark-Glass Luxury Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="vesperx-ceremony-card-shell relative z-10 w-full max-w-[500px] rounded-[30px] p-[1px] shadow-[0_32px_100px_rgba(0,0,0,0.95),0_0_80px_-20px_rgba(243,223,162,0.28)]"
      >
        <div className="relative overflow-hidden rounded-[29px] bg-[#08080C]/94 px-6 pb-7 pt-8 text-center backdrop-blur-2xl sm:px-8 sm:pb-8 sm:pt-9">
          {/* Top ambient specular highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#f7e7ba]/75 to-transparent"
          />

          {/* Centered Emblem with subtle orbital ring */}
          <motion.div
            initial={{ scale: 0.72, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="relative mx-auto flex h-24 w-24 items-center justify-center"
          >
            <div className="pointer-events-none absolute inset-0 rounded-full border border-[#f3dfa2]/25 bg-[#f3dfa2]/[0.04] shadow-[0_0_40px_rgba(243,223,162,0.22)]" />
            <VesperLogo size="xl" variant="pro" sheen />
          </motion.div>

          {/* Status Eyebrow + Title */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.2 }}
            className="mt-5 flex flex-col items-center"
          >
            <div className="inline-flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-[#f3dfa2]" />
              <VesperProBadge size="md" label="VESPERX PRO" />
              <Sparkles className="h-3.5 w-3.5 text-[#f3dfa2]" />
            </div>

            <h2 className="vesperx-metallic-gold-text mt-3.5 font-display text-[23px] font-extrabold tracking-[0.06em] sm:text-[26px]">
              VESPERX PRO АКТИВИРОВАН
            </h2>

            <p className="mt-2 font-mono text-[13px] text-neutral-300">
              Персональный доступ открыт для{' '}
              <span className="font-semibold text-[#f7e7ba]">
                @{cleanUsername || 'member'}
              </span>
            </p>
          </motion.div>

          {/* Animated List of Unlocked Privileges */}
          <div className="mt-6 space-y-2.5 text-left">
            {PRO_PRIVILEGES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: 0.38,
                    delay: 0.32 + idx * 0.11,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="flex items-start gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#f3dfa2]/30 bg-[#f3dfa2]/[0.08] text-[#f3dfa2]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-[12px] leading-snug text-neutral-400">
                      {item.subtitle}
                    </p>
                  </div>
                  <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#f3dfa2]/15 text-[#f3dfa2]">
                    <Check className="h-3 w-3" />
                  </span>
                </motion.div>
              );
            })}
          </div>

          {/* Primary CTA Button */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.68 }}
            className="mt-6"
          >
            <button
              type="button"
              onClick={onComplete}
              className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#fffdf7] via-[#f5e7c4] to-[#e0c891] px-6 font-display text-[14.5px] font-bold text-black shadow-[0_12px_32px_-8px_rgba(243,223,162,0.45)] transition-all hover:brightness-105 active:scale-[0.985]"
            >
              <span>Продолжить</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
};
