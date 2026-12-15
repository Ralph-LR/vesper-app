import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
  X,
} from 'lucide-react';
import type { TelegramAuthUser } from '../hooks/useVesperStore';
import { supabase } from '../lib/supabase';
import { GoogleLogo, TelegramLogo } from './BrandIcons';
import { VesperLogo } from './VesperLogo';
import { LegalDocType, LegalModal } from './LegalModal';

declare global {
  interface Window {
    onTelegramAuth?: (user: TelegramAuthUser) => Promise<void> | void;
  }
}

type OAuthProviderOption = 'google' | 'github' | 'discord';

interface AuthViewProps {
  onSignInEmail: (email: string, password: string) => Promise<{ error?: string }>;
  onSignUpEmail: (params: {
    email: string;
    password: string;
    name: string;
  }) => Promise<{ error?: string; needsEmailConfirmation?: boolean }>;
  onSignInTelegram: (user: TelegramAuthUser) => Promise<{ error?: string }>;
  onSignInOAuth: (provider: OAuthProviderOption) => Promise<{ error?: string }>;
}

const TELEGRAM_BOT_USERNAME = 'vesperx_auth_bot';
const TELEGRAM_WIDGET_SCRIPT_SRC = 'https://telegram.org/js/telegram-widget.js?22';

const PARTICLES = [
  { left: '8%', top: '26%', size: 2, dur: '7.5s', delay: '0s' },
  { left: '19%', top: '68%', size: 3, dur: '9s', delay: '1.2s' },
  { left: '31%', top: '18%', size: 2, dur: '6.8s', delay: '2.4s' },
  { left: '44%', top: '80%', size: 2.5, dur: '8.2s', delay: '0.6s' },
  { left: '58%', top: '22%', size: 2, dur: '7.2s', delay: '3.1s' },
  { left: '72%', top: '72%', size: 3, dur: '9.4s', delay: '1.8s' },
  { left: '84%', top: '34%', size: 2, dur: '6.6s', delay: '0.9s' },
  { left: '91%', top: '62%', size: 2.5, dur: '8.8s', delay: '2.7s' },
];

export const AuthView: React.FC<AuthViewProps> = ({
  onSignInEmail,
  onSignUpEmail,
  onSignInTelegram,
  onSignInOAuth,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);
  const [telegramLoading, setTelegramLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);

  // Password reset modal state
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  const telegramContainerRef = useRef<HTMLDivElement | null>(null);
  const signInTelegramRef = useRef(onSignInTelegram);
  const oauthTimeoutRef = useRef<number | null>(null);

  const isVesperDomain = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.location.hostname.toLowerCase().includes('vesperx.ru');
  }, []);

  useEffect(() => {
    signInTelegramRef.current = onSignInTelegram;
  }, [onSignInTelegram]);

  const clearOAuthTimer = useCallback(() => {
    if (oauthTimeoutRef.current !== null) {
      window.clearTimeout(oauthTimeoutRef.current);
      oauthTimeoutRef.current = null;
    }
  }, []);

  const resetAuthLoading = useCallback(() => {
    clearOAuthTimer();
    setOauthLoading(null);
    setSubmitting(false);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('vesperx_oauth_pending');
    }
  }, [clearOAuthTimer]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted || document.visibilityState === 'visible') {
        resetAuthLoading();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        resetAuthLoading();
      }
    };

    const handleWindowFocus = () => {
      if (oauthTimeoutRef.current !== null) {
        resetAuthLoading();
      }
    };

    window.addEventListener('pageshow', handlePageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWindowFocus);
      clearOAuthTimer();
    };
  }, [resetAuthLoading, clearOAuthTimer]);

  // Close password reset modal on Escape
  useEffect(() => {
    if (!resetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setResetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resetOpen]);

  // Register global window.onTelegramAuth handler for Telegram Login Widget
  useEffect(() => {
    window.onTelegramAuth = async function onTelegramAuth(user: TelegramAuthUser) {
      setError(null);
      setInfoNotice(null);

      if (!user || !user.id || !user.hash || !user.auth_date) {
        setError('Telegram не передал данные профиля. Попробуйте войти ещё раз.');
        return;
      }

      setTelegramLoading(true);
      try {
        const res = await signInTelegramRef.current(user);
        if (res.error) {
          setError(res.error);
        }
      } catch {
        setError('Не удалось выполнить вход через Telegram. Попробуйте ещё раз.');
      } finally {
        setTelegramLoading(false);
      }
    };

    return () => {
      delete window.onTelegramAuth;
    };
  }, []);

  // Mount official Telegram Login Widget script as an interactive transparent overlay ONLY on vesperx.ru
  useEffect(() => {
    if (!isVesperDomain) return;
    const container = telegramContainerRef.current;
    if (!container) return;

    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }

    const script = document.createElement('script');
    script.src = TELEGRAM_WIDGET_SCRIPT_SRC;
    script.async = true;
    script.setAttribute('data-telegram-login', TELEGRAM_BOT_USERNAME);
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-radius', '8');
    script.setAttribute('data-onauth', 'onTelegramAuth(user)');
    script.setAttribute('data-request-access', 'write');
    container.appendChild(script);

    return () => {
      while (container.firstChild) {
        container.removeChild(container.firstChild);
      }
    };
  }, [isVesperDomain]);

  const handleTelegramFallbackClick = () => {
    if (isVesperDomain || isAnyAuthBusy) return;
    setError(null);
    setInfoNotice('Авторизация через Telegram доступна на основном домене vesperx.ru');
  };

  const handleGoogleOAuth = async () => {
    setError(null);
    setInfoNotice(null);

    clearOAuthTimer();
    setOauthLoading('google');

    oauthTimeoutRef.current = window.setTimeout(() => {
      oauthTimeoutRef.current = null;
      setOauthLoading(null);
      setSubmitting(false);
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem('vesperx_oauth_pending');
      }
    }, 6000);

    try {
      const res = await onSignInOAuth('google');
      if (res.error) {
        clearOAuthTimer();
        setError(res.error);
        setOauthLoading(null);
      }
    } catch {
      clearOAuthTimer();
      setError('Не удалось открыть страницу авторизации Google. Попробуйте ещё раз.');
      setOauthLoading(null);
    }
  };

  const openResetModal = () => {
    setResetEmail(email.trim());
    setResetError(null);
    setResetSuccess(null);
    setResetOpen(true);
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    setResetSuccess(null);

    const targetEmail = resetEmail.trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setResetError('Укажите корректный Email, привязанный к аккаунту.');
      return;
    }

    setResetSubmitting(true);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: window.location.origin,
      });

      if (resetErr) {
        const lower = resetErr.message.toLowerCase();
        if (lower.includes('rate limit') || lower.includes('too many')) {
          setResetError('Слишком много запросов. Повторите попытку через минуту.');
        } else {
          setResetError(resetErr.message || 'Не удалось отправить ссылку для сброса пароля.');
        }
      } else {
        setResetSuccess(
          `Ссылка для восстановления доступа отправлена на ${targetEmail}. Проверьте почту и папку «Спам».`
        );
      }
    } catch {
      setResetError('Ошибка сети. Проверьте подключение и попробуйте ещё раз.');
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Укажите корректный адрес электронной почты.');
      return;
    }
    if (password.length < 6) {
      setError('Пароль должен содержать минимум 6 символов.');
      return;
    }

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Укажите ваше имя.');
        return;
      }

      setSubmitting(true);
      const res = await onSignUpEmail({
        email: trimmedEmail,
        password,
        name: name.trim(),
      });
      setSubmitting(false);

      if (res.error) {
        setError(res.error);
      } else if (res.needsEmailConfirmation) {
        setInfoNotice(
          'Аккаунт создан. Проверьте почту, перейдите по ссылке подтверждения и войдите в VesperX.'
        );
        setMode('login');
      }
      return;
    }

    setSubmitting(true);
    const res = await onSignInEmail(trimmedEmail, password);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
    }
  };

  const isAnyAuthBusy = submitting || telegramLoading || oauthLoading !== null;

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-clip bg-[#030305] text-[#F5F5F7]">
      {/* SpaceX / Linear Deep Black Perspective Grid & Ambient Light Particles */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {/* Top metallic silver dome */}
        <div
          className="absolute left-1/2 top-[-200px] h-[560px] w-[1240px] -translate-x-1/2 rounded-full blur-[140px]"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(255,255,255,0.095) 0%, rgba(212,212,216,0.03) 44%, transparent 74%)',
          }}
        />

        {/* Perspective Grid Floor */}
        <div className="vesperx-perspective-grid absolute inset-x-[-20%] top-[28%] h-[78vh] opacity-75" />

        {/* Subtle horizon hairline */}
        <div
          className="absolute inset-x-0 top-[28%] h-px"
          style={{
            background:
              'linear-gradient(90deg, transparent 5%, rgba(255,255,255,0.14) 50%, transparent 95%)',
          }}
        />

        {/* Floating light particles */}
        {PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="vesperx-particle absolute rounded-full bg-white"
            style={
              {
                left: p.left,
                top: p.top,
                width: `${p.size}px`,
                height: `${p.size}px`,
                boxShadow: '0 0 10px rgba(255,255,255,0.75)',
                '--p-dur': p.dur,
                '--p-delay': p.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Top Minimal Brand Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-[1320px] items-center justify-between gap-2 px-4 pt-5 sm:px-8 sm:pt-6">
        <div className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
          <VesperLogo size="sm" />
          <span className="whitespace-nowrap font-display text-[17px] font-bold tracking-[-0.02em] text-white">
            VesperX
          </span>
        </div>

        <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-neutral-200">
          Early Access
        </span>
      </header>

      {/* Main Two-Column Hero + Auth Split */}
      <main className="relative z-10 mx-auto grid w-full max-w-[1320px] flex-1 grid-cols-1 items-center gap-7 px-4 py-6 sm:px-8 sm:py-9 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,460px)] lg:gap-14 lg:py-12">
        {/* LEFT COLUMN: Bold SpaceX / Linear Hero */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col items-start"
        >
          {/* Large Metallic Gleam Wordmark (hidden on mobile to avoid duplicating Header) */}
          <div className="hidden items-center gap-3.5 md:flex">
            <VesperLogo size="lg" variant="hero" />
            <span className="vesperx-metallic-text font-display text-[36px] font-extrabold tracking-[0.14em] sm:text-[48px]">
              VESPERX
            </span>
          </div>

          {/* Primary Bold Headline */}
          <h1 className="max-w-[680px] font-display text-2xl font-bold leading-tight tracking-[-0.025em] text-white sm:text-3xl md:mt-6 lg:text-[46px] lg:leading-[1.12] lg:tracking-[-0.03em]">
            Пока другие продают парсеры по лицензии — VesperX открыт бесплатно
          </h1>

          {/* Subtitle */}
          <p className="mt-3 max-w-[600px] text-[14.5px] leading-[1.6] text-neutral-300 sm:mt-4 sm:text-[16px] lg:mt-5 lg:text-[17px] lg:leading-[1.68]">
            База локального бизнеса РФ (Яндекс Карты и 2ГИС), фильтр «Без сайта», быстрый переход в Telegram / WhatsApp / MAX, CRM-канбан и комьюнити разработчиков
          </p>

          {/* Quiet Unboxed Feature Strip */}
          <div className="mt-5 grid w-full max-w-[620px] grid-cols-1 gap-3.5 border-t border-white/[0.08] pt-4 sm:mt-7 sm:grid-cols-3 sm:gap-5 sm:pt-6">
            <div>
              <p className="font-display text-[14.5px] font-semibold text-white">
                0 ₽ Early Access
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-400">
                Поиск, «Волна», Канбан, калькулятор КП и оформление профиля открыты без замков
              </p>
            </div>
            <div>
              <p className="font-display text-[14.5px] font-semibold text-white">
                Прямой контакт с ЛПР
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-400">
                Переход в мессенджеры и чаты в один клик прямо из карточки компании
              </p>
            </div>
            <div>
              <p className="font-display text-[14.5px] font-semibold text-white">
                Realtime-комьюнити
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-400">
                Группы, личка с голосовыми, статьи с шаблонами и реальные кейсы участников
              </p>
            </div>
          </div>
        </motion.section>

        {/* RIGHT COLUMN: Symmetrical Dark Glass Auth Card */}
        <motion.section
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.34, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
          className="vesper-glass w-full rounded-3xl p-6 sm:p-7"
        >
          {/* Segmented Mode Switch */}
          <div className="grid grid-cols-2 gap-1 rounded-[10px] border border-[#262626] bg-[#0B0B0D] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setInfoNotice(null);
              }}
              className={`rounded-[7px] py-2 text-[13px] font-medium transition-all ${
                mode === 'register'
                  ? 'bg-white text-black shadow-[0_2px_10px_rgba(255,255,255,0.12)]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Регистрация
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setInfoNotice(null);
              }}
              className={`rounded-[7px] py-2 text-[13px] font-medium transition-all ${
                mode === 'login'
                  ? 'bg-white text-black shadow-[0_2px_10px_rgba(255,255,255,0.12)]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Вход
            </button>
          </div>

          {/* Symmetrical Quick Auth Buttons: 1) Google, 2) Telegram (with transparent widget overlay on vesperx.ru) */}
          <div className="mt-4 space-y-2.5">
            {/* 1. Google OAuth Button (Supabase) */}
            <button
              type="button"
              disabled={isAnyAuthBusy}
              onClick={handleGoogleOAuth}
              className="inline-flex h-[44px] w-full items-center justify-center gap-2.5 rounded-[8px] border border-[#262626] bg-[#141414] px-4 text-[13.5px] font-medium text-white transition-all hover:border-[#3A3A3A] hover:bg-[#1C1C1E] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {oauthLoading === 'google' ? (
                <Loader2 className="h-[18px] w-[18px] shrink-0 animate-spin text-neutral-300" />
              ) : (
                <GoogleLogo className="h-[18px] w-[18px] shrink-0" />
              )}
              <span>Продолжить через Google</span>
            </button>

            {/* 2. Telegram Auth Button (Official Widget iframe stretched over pointer-events-none visual button on vesperx.ru) */}
            <div
              role={!isVesperDomain ? 'button' : undefined}
              tabIndex={!isVesperDomain ? 0 : undefined}
              onClick={!isVesperDomain ? handleTelegramFallbackClick : undefined}
              onKeyDown={
                !isVesperDomain
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleTelegramFallbackClick();
                      }
                    }
                  : undefined
              }
              className={`group relative h-[44px] w-full overflow-hidden rounded-[8px] border border-[#262626] bg-[#141414] transition-all hover:border-[#3A3A3A] hover:bg-[#1C1C1E] ${
                isAnyAuthBusy ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
              }`}
            >
              {/* Visual dark button underneath — strictly pointer-events-none so clicks pass straight to Telegram iframe */}
              <div
                aria-hidden={isVesperDomain}
                className="pointer-events-none flex h-full w-full select-none items-center justify-center gap-2.5 px-4 text-[13.5px] font-medium text-white"
              >
                {telegramLoading ? (
                  <>
                    <Loader2 className="h-[18px] w-[18px] shrink-0 animate-spin text-[#29A9EB]" />
                    <span>Входим через Telegram...</span>
                  </>
                ) : (
                  <>
                    <TelegramLogo className="h-[18px] w-[18px] shrink-0 text-[#29A9EB]" />
                    <span>Продолжить через Telegram</span>
                  </>
                )}
              </div>

              {isVesperDomain && (
                <div
                  ref={telegramContainerRef}
                  aria-label="Продолжить через Telegram"
                  className={`absolute inset-0 z-10 h-full w-full cursor-pointer overflow-hidden [&_iframe]:!absolute [&_iframe]:!inset-0 [&_iframe]:!z-10 [&_iframe]:!h-full [&_iframe]:!w-full [&_iframe]:!origin-left [&_iframe]:!scale-x-[2.5] [&_iframe]:!scale-y-[1.35] [&_iframe]:!cursor-pointer [&_iframe]:!opacity-[0.01] ${
                    isAnyAuthBusy ? 'pointer-events-none' : 'pointer-events-auto'
                  }`}
                />
              )}
            </div>
          </div>

          {/* Horizontal Divider */}
          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/[0.08]" />
            <span className="text-[11.5px] font-medium text-neutral-500">или через Email</span>
            <div className="h-px flex-1 bg-white/[0.08]" />
          </div>

          {infoNotice && (
            <div className="mb-3.5 flex items-start gap-2.5 rounded-[8px] border border-white/[0.12] bg-white/[0.05] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-neutral-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-white" />
              <span>{infoNotice}</span>
            </div>
          )}

          {error && (
            <div className="mb-3.5 flex items-start gap-2.5 rounded-[8px] border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-neutral-400">
                  Имя
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Как к вам обращаться"
                    className="h-[44px] w-full rounded-[8px] border border-[#262626] bg-[#0D0D10] pl-10 pr-3.5 text-[14px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-neutral-400">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@studio.ru"
                  className="h-[44px] w-full rounded-[8px] border border-[#262626] bg-[#0D0D10] pl-10 pr-3.5 text-[14px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="block text-[12px] font-medium text-neutral-400">
                  Пароль
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={openResetModal}
                    className="text-[12px] font-medium text-neutral-400 transition-colors hover:text-white"
                  >
                    Забыли пароль?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Минимум 6 символов"
                  className="h-[44px] w-full rounded-[8px] border border-[#262626] bg-[#0D0D10] pl-10 pr-10 text-[14px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                  className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-white/[0.06] hover:text-neutral-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isAnyAuthBusy}
              className="mt-1 inline-flex h-[44px] w-full items-center justify-center gap-2 rounded-[8px] bg-white px-4 text-[14px] font-semibold text-black shadow-[0_6px_24px_rgba(255,255,255,0.12)] transition-all hover:bg-neutral-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{mode === 'login' ? 'Входим...' : 'Создаём профиль...'}</span>
                </>
              ) : (
                <>
                  <span>{mode === 'login' ? 'Войти' : 'Создать аккаунт'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            {mode === 'register' && (
              <p className="mx-auto max-w-[348px] pt-1 text-center text-[11.5px] leading-[1.55] text-neutral-500">
                Нажимая «Создать аккаунт», вы принимаете{' '}
                <button
                  type="button"
                  onClick={() => setLegalDoc('terms')}
                  className="text-neutral-300 underline decoration-white/30 underline-offset-2 transition-colors hover:text-white hover:decoration-white/70"
                >
                  Пользовательское соглашение
                </button>{' '}
                и даёте согласие на{' '}
                <button
                  type="button"
                  onClick={() => setLegalDoc('pdn')}
                  className="text-neutral-300 underline decoration-white/30 underline-offset-2 transition-colors hover:text-white hover:decoration-white/70"
                >
                  обработку данных
                </button>{' '}
                согласно{' '}
                <button
                  type="button"
                  onClick={() => setLegalDoc('privacy')}
                  className="text-neutral-300 underline decoration-white/30 underline-offset-2 transition-colors hover:text-white hover:decoration-white/70"
                >
                  Политике конфиденциальности (152-ФЗ)
                </button>
              </p>
            )}
          </form>
        </motion.section>
      </main>

      {/* Quiet Legal Footer Strip */}
      <footer className="relative z-10 w-full border-t border-white/[0.08]">
        <div className="mx-auto flex w-full max-w-[1320px] flex-col items-start justify-between gap-3 px-4 py-4 text-[12px] text-neutral-500 sm:flex-row sm:items-center sm:px-8">
          <span className="whitespace-nowrap">© 2026 VesperX · Ralph</span>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="whitespace-nowrap transition-colors hover:text-neutral-200"
            >
              Политика конфиденциальности
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="whitespace-nowrap transition-colors hover:text-neutral-200"
            >
              Пользовательское соглашение
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('pdn')}
              className="whitespace-nowrap transition-colors hover:text-neutral-200"
            >
              Обработка данных (152-ФЗ)
            </button>
          </div>
        </div>
      </footer>

      {/* Password Recovery Modal */}
      <AnimatePresence>
        {resetOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Восстановление пароля"
            className="fixed inset-0 z-[135] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setResetOpen(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-md"
            />

            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-[420px] overflow-hidden rounded-2xl border border-[#262626] bg-[#0B0B0F]/96 p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1),0_32px_90px_rgba(0,0,0,0.92)] backdrop-blur-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-[17px] font-semibold text-white">
                    Восстановление доступа
                  </h2>
                  <p className="mt-1 text-[13px] leading-relaxed text-neutral-400">
                    Введите Email от аккаунта — отправим ссылку для сброса пароля.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setResetOpen(false)}
                  aria-label="Закрыть окно восстановления пароля"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-neutral-400 transition-colors hover:bg-white/[0.1] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {resetError && (
                <div className="mt-4 flex items-start gap-2.5 rounded-[8px] border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                  <span>{resetError}</span>
                </div>
              )}

              {resetSuccess && (
                <div className="mt-4 flex items-start gap-2.5 rounded-[8px] border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                  <span>{resetSuccess}</span>
                </div>
              )}

              <form onSubmit={handleResetPasswordSubmit} className="mt-4 space-y-3.5">
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-neutral-400">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                    <input
                      type="email"
                      required
                      autoFocus
                      autoComplete="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="name@studio.ru"
                      className="h-[44px] w-full rounded-[8px] border border-[#262626] bg-[#141414] pl-10 pr-3.5 text-[14px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setResetOpen(false)}
                    className="inline-flex h-[40px] items-center justify-center rounded-[8px] border border-[#262626] bg-[#141414] px-4 text-[13px] font-medium text-neutral-300 transition-colors hover:border-[#3A3A3A] hover:text-white"
                  >
                    Закрыть
                  </button>
                  <button
                    type="submit"
                    disabled={resetSubmitting}
                    className="inline-flex h-[40px] items-center justify-center gap-2 rounded-[8px] bg-white px-4 text-[13px] font-semibold text-black transition-all hover:bg-neutral-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {resetSubmitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Отправляем...</span>
                      </>
                    ) : (
                      <span>Отправить ссылку</span>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </div>
  );
};
