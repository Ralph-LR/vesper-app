import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  User,
} from 'lucide-react';
import { isValidUsername, normalizeUsername } from '../lib/supabase';
import {
  DiscordLogo,
  GitHubLogo,
  GoogleLogo,
  MaxLogo,
  TelegramLogo,
  VesperXLogo,
  WhatsAppLogo,
} from './BrandIcons';
import { LegalDocType, LegalModal } from './LegalModal';

type OAuthProviderOption = 'google' | 'github' | 'discord';

interface AuthViewProps {
  onSignInEmail: (email: string, password: string) => Promise<{ error?: string }>;
  onSignUpEmail: (params: {
    email: string;
    password: string;
    name: string;
    username: string;
    city: string;
    specialization: string;
  }) => Promise<{ error?: string; needsEmailConfirmation?: boolean }>;
  onSignInOAuth: (provider: OAuthProviderOption) => Promise<{ error?: string }>;
}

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
  onSignInOAuth,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [city, setCity] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [pdnAccepted, setPdnAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);
  const oauthTimeoutRef = useRef<number | null>(null);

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

  const handleUsernameChange = (raw: string) => {
    setUsername(normalizeUsername(raw));
  };

  const ensureConsent = (): boolean => {
    if (!pdnAccepted) {
      setError('Для входа и регистрации необходимо согласие на обработку персональных данных (152-ФЗ).');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);

    if (!ensureConsent()) return;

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
      const cleanUsername = normalizeUsername(username);
      if (!isValidUsername(cleanUsername)) {
        setError('Никнейм @username должен содержать от 3 до 24 латинских символов, цифр или _.');
        return;
      }
      if (city.trim().length < 2) {
        setError('Укажите ваш город.');
        return;
      }
      if (specialization.trim().length < 2) {
        setError('Укажите вашу специализацию (например: Веб-дизайнер и разработчик).');
        return;
      }

      setSubmitting(true);
      const res = await onSignUpEmail({
        email: trimmedEmail,
        password,
        name: name.trim(),
        username: cleanUsername,
        city: city.trim(),
        specialization: specialization.trim(),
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

  const handleOAuth = async (provider: OAuthProviderOption) => {
    setError(null);
    setInfoNotice(null);
    if (!ensureConsent()) return;

    clearOAuthTimer();
    setOauthLoading(provider);

    // Failsafe timer: clear spinner if browser redirect is cancelled or interrupted
    oauthTimeoutRef.current = window.setTimeout(() => {
      oauthTimeoutRef.current = null;
      setOauthLoading(null);
      setSubmitting(false);
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem('vesperx_oauth_pending');
      }
    }, 6000);

    try {
      const res = await onSignInOAuth(provider);
      if (res.error) {
        clearOAuthTimer();
        setError(res.error);
        setOauthLoading(null);
      }
    } catch {
      clearOAuthTimer();
      setError('Не удалось открыть страницу авторизации. Попробуйте ещё раз.');
      setOauthLoading(null);
    }
  };

  const handleTelegramClick = () => {
    setError(null);
    setInfoNotice(
      'Вход через Telegram станет доступен сразу после запуска на основном домене vesperx.ru'
    );
  };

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
      <header className="relative z-10 mx-auto flex w-full max-w-[1320px] items-center justify-between px-5 pt-6 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.06] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18)]">
            <VesperXLogo className="h-4 w-4" />
          </span>
          <span className="font-display text-[17px] font-bold tracking-[-0.02em] text-white">
            VesperX
          </span>
        </div>

        <div className="flex items-center gap-4 text-[12.5px] text-neutral-400">
          <span>Early Access</span>
          <span aria-hidden="true" className="text-neutral-700">
            ·
          </span>
          <span className="text-neutral-200">100% бесплатно на старте</span>
        </div>
      </header>

      {/* Main Two-Column Hero + Auth Split */}
      <main className="relative z-10 mx-auto grid w-full max-w-[1320px] flex-1 grid-cols-1 items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,460px)] lg:gap-14 lg:py-12">
        {/* LEFT COLUMN: Bold SpaceX / Linear Hero */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col items-start"
        >
          {/* Large Metallic Gleam Wordmark */}
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.16] bg-gradient-to-b from-white/[0.12] to-white/[0.02] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.28),0_16px_40px_rgba(0,0,0,0.8)]">
              <VesperXLogo className="h-6 w-6" />
            </div>
            <span className="vesperx-metallic-text font-display text-[36px] font-extrabold tracking-[0.14em] sm:text-[48px]">
              VESPERX
            </span>
          </div>

          {/* Primary Bold Headline */}
          <h1 className="mt-6 max-w-[680px] font-display text-[32px] font-bold leading-[1.12] tracking-[-0.03em] text-white sm:text-[44px] lg:text-[48px]">
            Пока другие продают парсеры по лицензии — VesperX открыт бесплатно
          </h1>

          {/* Subtitle */}
          <p className="mt-5 max-w-[600px] text-[15.5px] leading-[1.68] text-neutral-300 sm:text-[17px]">
            База локального бизнеса РФ (Яндекс Карты и 2ГИС), фильтр «Без сайта», быстрый переход в Telegram / WhatsApp / MAX, CRM-канбан и комьюнити разработчиков
          </p>

          {/* Quiet Unboxed Feature Strip */}
          <div className="mt-8 grid w-full max-w-[620px] grid-cols-1 gap-4 border-t border-white/[0.08] pt-6 sm:grid-cols-3">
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
                Быстрые мессенджеры
              </p>
              <div className="mt-1.5 flex items-center gap-2.5 text-[12.5px] text-neutral-400">
                <span className="inline-flex items-center gap-1">
                  <TelegramLogo className="h-3.5 w-3.5 text-[#29A9EB]" />
                  TG
                </span>
                <span className="inline-flex items-center gap-1">
                  <WhatsAppLogo className="h-3.5 w-3.5 text-[#25D366]" />
                  WA
                </span>
                <span className="inline-flex items-center gap-1">
                  <MaxLogo className="h-3.5 w-3.5" />
                  MAX
                </span>
              </div>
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

        {/* RIGHT COLUMN: Frosted Apple Dark Glass Auth Card */}
        <motion.section
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.34, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
          className="vesper-glass w-full rounded-3xl p-6 sm:p-7"
        >
          {/* Segmented Mode Switch */}
          <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/[0.06] bg-black/55 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`rounded-xl py-2 text-[13px] font-medium transition-all ${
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
              }}
              className={`rounded-xl py-2 text-[13px] font-medium transition-all ${
                mode === 'login'
                  ? 'bg-white text-black shadow-[0_2px_10px_rgba(255,255,255,0.12)]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Вход
            </button>
          </div>

          {/* OAuth Quick Sign-in: Google (4-color SVG), GitHub, Telegram, Discord */}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={oauthLoading !== null || submitting}
              onClick={() => handleOAuth('google')}
              className="inline-flex h-10.5 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] transition-all hover:border-white/[0.2] hover:bg-white/[0.1] active:scale-[0.98] disabled:opacity-50"
            >
              {oauthLoading === 'google' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GoogleLogo className="h-4 w-4" />
              )}
              <span>Google</span>
            </button>

            <button
              type="button"
              disabled={oauthLoading !== null || submitting}
              onClick={() => handleOAuth('github')}
              className="inline-flex h-10.5 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] transition-all hover:border-white/[0.2] hover:bg-white/[0.1] active:scale-[0.98] disabled:opacity-50"
            >
              {oauthLoading === 'github' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GitHubLogo className="h-4 w-4" />
              )}
              <span>GitHub</span>
            </button>

            <button
              type="button"
              disabled={oauthLoading !== null || submitting}
              onClick={handleTelegramClick}
              className="inline-flex h-10.5 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] transition-all hover:border-white/[0.2] hover:bg-white/[0.1] active:scale-[0.98] disabled:opacity-50"
            >
              <TelegramLogo className="h-4 w-4 text-[#29A9EB]" />
              <span>Telegram</span>
            </button>

            <button
              type="button"
              disabled={oauthLoading !== null || submitting}
              onClick={() => handleOAuth('discord')}
              className="inline-flex h-10.5 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] transition-all hover:border-white/[0.2] hover:bg-white/[0.1] active:scale-[0.98] disabled:opacity-50"
            >
              {oauthLoading === 'discord' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <DiscordLogo className="h-4 w-4 text-[#5865F2]" />
              )}
              <span>Discord</span>
            </button>
          </div>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/[0.07]" />
            <span className="text-[11.5px] text-neutral-500">или через Email</span>
            <div className="h-px flex-1 bg-white/[0.07]" />
          </div>

          {infoNotice && (
            <div className="mb-3.5 flex items-start gap-2.5 rounded-xl border border-white/[0.12] bg-white/[0.05] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-neutral-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-white" />
              <span>{infoNotice}</span>
            </div>
          )}

          {error && (
            <div className="mb-3.5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11.5px] font-medium text-neutral-400">
                      Имя
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Иван Петров"
                        className="w-full rounded-xl border border-white/[0.08] bg-black/55 py-2.5 pl-9 pr-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11.5px] font-medium text-neutral-400">
                      @username (латиницей)
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[13px] text-neutral-500">
                        @
                      </span>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => handleUsernameChange(e.target.value)}
                        placeholder="ivan_web"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        className="w-full rounded-xl border border-white/[0.08] bg-black/55 py-2.5 pl-7.5 pr-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11.5px] font-medium text-neutral-400">
                      Город
                    </label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Москва"
                        className="w-full rounded-xl border border-white/[0.08] bg-black/55 py-2.5 pl-9 pr-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11.5px] font-medium text-neutral-400">
                      Специализация
                    </label>
                    <div className="relative">
                      <Briefcase className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                      <input
                        type="text"
                        required
                        value={specialization}
                        onChange={(e) => setSpecialization(e.target.value)}
                        placeholder="Веб-разработчик"
                        className="w-full rounded-xl border border-white/[0.08] bg-black/55 py-2.5 pl-9 pr-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-neutral-400">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@studio.ru"
                  className="w-full rounded-xl border border-white/[0.08] bg-black/55 py-2.5 pl-9 pr-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-neutral-400">
                Пароль
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Минимум 6 символов"
                  className="w-full rounded-xl border border-white/[0.08] bg-black/55 py-2.5 pl-9 pr-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                />
              </div>
            </div>

            {/* 152-FZ Personal Data Consent Checkbox */}
            <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-[12px] leading-snug text-neutral-400 select-none">
              <button
                type="button"
                role="checkbox"
                aria-checked={pdnAccepted}
                onClick={() => setPdnAccepted((v) => !v)}
                className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                  pdnAccepted
                    ? 'border-white bg-white text-black'
                    : 'border-white/[0.2] bg-black/50 text-transparent'
                }`}
              >
                <Check className="h-3 w-3 stroke-[3]" />
              </button>
              <span>
                Согласен на обработку персональных данных (152-ФЗ), принимаю{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setLegalDoc('privacy');
                  }}
                  className="text-neutral-200 underline underline-offset-2 hover:text-white"
                >
                  Политику конфиденциальности
                </button>{' '}
                и{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setLegalDoc('terms');
                  }}
                  className="text-neutral-200 underline underline-offset-2 hover:text-white"
                >
                  Соглашение
                </button>
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting || oauthLoading !== null || !pdnAccepted}
              className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-[13.5px] font-semibold text-black shadow-[0_6px_24px_rgba(255,255,255,0.14)] transition-all hover:bg-neutral-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{mode === 'login' ? 'Входим...' : 'Создаём профиль...'}</span>
                </>
              ) : (
                <>
                  <span>{mode === 'login' ? 'Войти в VesperX' : 'Открыть VesperX бесплатно'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </motion.section>
      </main>

      {/* Quiet Legal Footer Strip */}
      <footer className="relative z-10 mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] px-5 py-4 text-[12px] text-neutral-500 sm:px-8">
        <span>© 2026 VesperX · Early Access</span>
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setLegalDoc('privacy')}
            className="transition-colors hover:text-neutral-200"
          >
            Политика конфиденциальности (152-ФЗ)
          </button>
          <button
            type="button"
            onClick={() => setLegalDoc('terms')}
            className="transition-colors hover:text-neutral-200"
          >
            Пользовательское соглашение
          </button>
        </div>
      </footer>

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </div>
  );
};
