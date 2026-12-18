import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Database, Sparkles, X, Zap } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { VesperLogo } from './VesperLogo';

interface WelcomeModalProps {
  open: boolean;
  userName?: string;
  companiesCount: number;
  onClose: () => void;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  open,
  userName,
  companiesCount,
  onClose,
}) => {
  const { language } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const firstName = (userName ?? '').trim().split(/\s+/)[0] || '';
  const greetingName =
    firstName && firstName.toLowerCase() !== 'member' ? `, ${firstName}` : '';

  const isEn = language === 'en';
  const baseCountLabel =
    companiesCount > 0
      ? isEn
        ? `${companiesCount.toLocaleString('en-US')} companies in catalog`
        : `${companiesCount.toLocaleString('ru-RU')} компаний в базе`
      : isEn
        ? 'Live company catalog'
        : 'Живая база компаний';

  const quickStartSteps = isEn
    ? [
        { num: '01', text: 'Filter by niche & website status' },
        { num: '02', text: 'Copy a tailored outreach message' },
        { num: '03', text: 'Message in Telegram & track in Deals' },
      ]
    : [
        { num: '01', text: 'Отфильтруй нишу и статус' },
        { num: '02', text: 'Скопируй персональный оффер' },
        { num: '03', text: 'Напиши в мессенджер и добавь в сделки' },
      ];

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Welcome to VesperX' : 'Добро пожаловать в VesperX'}
          className="fixed inset-0 z-[140] flex items-center justify-center p-4 sm:p-6"
        >
          {/* Deep blurred backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
          />

          {/* Glassmorphism Welcome Card */}
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-[600px] overflow-hidden rounded-[28px] border border-white/[0.11] bg-[#0A0A0E]/92 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_36px_100px_rgba(0,0,0,0.94)] backdrop-blur-2xl"
          >
            {/* Subtle top atmospheric light highlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-44"
              style={{
                background:
                  'radial-gradient(ellipse 75% 80% at 50% 0%, rgba(255,255,255,0.08) 0%, transparent 72%)',
              }}
            />

            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close welcome dialog' : 'Закрыть приветственное окно'}
              className="absolute right-4 top-4 z-20 flex h-8.5 w-8.5 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-neutral-400 transition-colors hover:border-white/[0.16] hover:bg-white/[0.1] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative z-10 px-6 pb-6 pt-7 sm:px-8 sm:pb-7 sm:pt-8">
              {/* Top compact badge */}
              <div className="flex items-center gap-2.5">
                <VesperLogo size="xs" />
                <span className="inline-flex items-center rounded-md border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-300">
                  VESPERX • EARLY ACCESS
                </span>
              </div>

              {/* Headline & Subtitle */}
              <h2 className="mt-5 font-display text-[25px] font-bold leading-[1.16] tracking-[-0.025em] text-white sm:text-[30px]">
                {isEn ? `Welcome to VesperX${greetingName}` : `Добро пожаловать в VesperX${greetingName}`}
              </h2>
              <p className="mt-2.5 max-w-[500px] text-[14px] leading-[1.6] text-neutral-400 sm:text-[14.5px]">
                {isEn
                  ? 'Private local business radar for finding clients with no website or weak conversion'
                  : 'Закрытый радар локального бизнеса для поиска клиентов без сайта или со слабым сайтом'}
              </p>

              {/* 3 Compact Metric Tiles */}
              <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-400">
                    <Database className="h-3.5 w-3.5 text-neutral-300" />
                    <span>{isEn ? 'Live database' : 'Актуальная база'}</span>
                  </div>
                  <p className="mt-1.5 font-mono text-[13.5px] font-semibold tabular-nums text-white">
                    {baseCountLabel}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-400">
                    <Sparkles className="h-3.5 w-3.5 text-neutral-300" />
                    <span>{isEn ? 'Growth leads' : 'Точки роста'}</span>
                  </div>
                  <p className="mt-1.5 text-[13px] font-semibold leading-snug text-white">
                    {isEn ? 'High rating, no website' : 'Высокий рейтинг без сайта'}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-400">
                    <Zap className="h-3.5 w-3.5 text-neutral-300" />
                    <span>{isEn ? 'Speed' : 'Скорость'}</span>
                  </div>
                  <p className="mt-1.5 text-[13px] font-semibold leading-snug text-white">
                    {isEn ? '1-click outreach scripts' : 'Готовые скрипты в 1 клик'}
                  </p>
                </div>
              </div>

              {/* Quick Start 3-Step Strip */}
              <div className="mt-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                <p className="text-[11.5px] font-medium text-neutral-400">
                  {isEn ? 'Quick start' : 'Быстрый старт'}
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
                  {quickStartSteps.map((step, idx) => (
                    <div key={step.num} className="relative flex items-start gap-2 sm:flex-col sm:gap-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11.5px] font-semibold tabular-nums text-white/75">
                          {step.num}.
                        </span>
                        {idx < quickStartSteps.length - 1 && (
                          <span
                            aria-hidden="true"
                            className="hidden text-[11px] text-neutral-600 sm:inline"
                          >
                            →
                          </span>
                        )}
                      </div>
                      <p className="text-[12.5px] leading-[1.45] text-neutral-200">{step.text}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom CTA & Founder Link */}
              <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-5 font-display text-[14px] font-semibold text-black shadow-[0_6px_24px_rgba(255,255,255,0.14)] transition-all hover:bg-neutral-200 active:scale-[0.98] sm:w-auto"
                >
                  <span>{isEn ? 'Enter the radar' : 'Войти в радар'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <a
                  href="https://t.me/ralphnco"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-neutral-400 transition-colors hover:text-white"
                >
                  <span>{isEn ? 'Built by Ralph · Telegram (@ralphnco)' : 'Создано Ralph · Telegram (@ralphnco)'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
