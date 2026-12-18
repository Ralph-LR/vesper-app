import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Briefcase, Check, Compass, Crown } from 'lucide-react';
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
 * Restrained monochrome VesperX PRO Activation modal with subtle brushed-silver
 * metallic accents, concentric monochrome ripples, and clean privilege cards.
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
      aria-label="Активация VesperX PRO"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[210] flex items-center justify-center overflow-hidden bg-black/88 px-4 py-6 backdrop-blur-xl"
    >
      {/* Subtle monochrome silver ambient illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[120px]"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.09) 0%, rgba(161,161,170,0.035) 45%, transparent 72%)',
        }}
      />

      {/* Restrained monochrome metallic card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        className="vesperx-ceremony-card-shell relative z-10 w-full max-w-[472px] rounded-[28px] p-[1px] shadow-[0_28px_90px_rgba(0,0,0,0.92)]"
      >
        <div className="relative overflow-hidden rounded-[27px] bg-[#0b0b0f]/96 px-6 pb-7 pt-8 text-center backdrop-blur-2xl sm:px-8 sm:pb-8 sm:pt-9">
          {/* Top hairline metallic highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent"
          />

          {/* Centered Emblem with subtle brushed-silver ring */}
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.38, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="relative mx-auto flex h-22 w-22 items-center justify-center"
          >
            <div className="pointer-events-none absolute inset-0 rounded-full border border-white/15 bg-white/[0.03] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]" />
            <VesperLogo size="xl" variant="hero" sheen />
          </motion.div>

          {/* Status Eyebrow + Title */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.12 }}
            className="mt-5 flex flex-col items-center"
          >
            <VesperProBadge size="md" label="VESPERX PRO" />

            <h2 className="vesperx-metallic-gold-text mt-3.5 font-display text-[22px] font-bold tracking-[0.04em] sm:text-[24px]">
              VESPERX PRO АКТИВИРОВАН
            </h2>

            <p className="mt-2 font-mono text-[13px] text-zinc-400">
              Доступ открыт для{' '}
              <span className="font-semibold text-white">
                @{cleanUsername || 'member'}
              </span>
            </p>
          </motion.div>

          {/* Privileges list */}
          <div className="mt-6 space-y-2.5 text-left">
            {PRO_PRIVILEGES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: 0.28,
                    delay: 0.18 + idx * 0.08,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="flex items-start gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] text-zinc-200">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-[12px] leading-snug text-zinc-400">
                      {item.subtitle}
                    </p>
                  </div>
                  <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-zinc-200">
                    <Check className="h-3 w-3" />
                  </span>
                </motion.div>
              );
            })}
          </div>

          {/* Primary Monochrome CTA Button */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.42 }}
            className="mt-6"
          >
            <button
              type="button"
              onClick={onComplete}
              className="group inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-white via-zinc-100 to-zinc-300 px-6 font-display text-[14px] font-bold text-black shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_10px_28px_rgba(0,0,0,0.55)] transition-all hover:brightness-105 active:scale-[0.985]"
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
