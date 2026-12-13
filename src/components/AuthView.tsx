import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  User,
} from 'lucide-react';
import { isValidUsername, normalizeUsername } from '../lib/supabase';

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
  onSignInOAuth: (provider: 'google' | 'github') => Promise<{ error?: string }>;
}

const GoogleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.45c-.24 1.26-.96 2.33-2.04 3.04l3.3 2.56c1.92-1.77 3.03-4.38 3.03-7.48 0-.72-.06-1.42-.19-2.09H12z"
    />
    <path
      fill="#34A853"
      d="M12 22c2.75 0 5.05-.91 6.73-2.46l-3.3-2.56c-.91.61-2.08.98-3.43.98-2.64 0-4.88-1.78-5.68-4.18H2.92v2.64C4.59 19.73 8.03 22 12 22z"
    />
    <path
      fill="#4A90E2"
      d="M6.32 13.78a6.03 6.03 0 0 1 0-3.56V7.58H2.92a10.01 10.01 0 0 0 0 8.84l3.4-2.64z"
    />
    <path
      fill="#FBBC05"
      d="M12 6.04c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.04 2.99 14.74 2 12 2 8.03 2 4.59 4.27 2.92 7.58l3.4 2.64c.8-2.4 3.04-4.18 5.68-4.18z"
    />
  </svg>
);

const GitHubIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.475 2 2 6.588 2 12.253c0 4.53 2.863 8.374 6.837 9.73.5.095.688-.221.688-.492 0-.242-.01-.886-.014-1.74-2.782.619-3.369-1.374-3.369-1.374-.455-1.184-1.11-1.499-1.11-1.499-.908-.636.069-.623.069-.623 1.004.072 1.532 1.057 1.532 1.057.892 1.566 2.341 1.114 2.91.852.091-.662.35-1.114.636-1.37-2.22-.259-4.555-1.138-4.555-5.066 0-1.119.39-2.034 1.03-2.751-.103-.259-.446-1.304.098-2.718 0 0 .84-.276 2.75 1.051A9.38 9.38 0 0 1 12 6.95c.85.004 1.705.118 2.504.346 1.909-1.327 2.748-1.051 2.748-1.051.545 1.414.202 2.459.1 2.718.64.717 1.028 1.632 1.028 2.751 0 3.938-2.339 4.804-4.566 5.058.359.317.678.943.678 1.901 0 1.373-.012 2.48-.012 2.818 0 .274.184.593.694.492C19.14 20.624 22 16.78 22 12.253 22 6.588 17.523 2 12 2Z"
    />
  </svg>
);

export const AuthView: React.FC<AuthViewProps> = ({
  onSignInEmail,
  onSignUpEmail,
  onSignInOAuth,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [city, setCity] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<'google' | 'github' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

  const handleUsernameChange = (raw: string) => {
    setUsername(normalizeUsername(raw));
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
          'Аккаунт создан. Проверьте почту, перейдите по ссылке подтверждения и войдите в Vesper.'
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

  const handleOAuth = async (provider: 'google' | 'github') => {
    setError(null);
    setInfoNotice(null);
    setOauthLoading(provider);
    const res = await onSignInOAuth(provider);
    if (res.error) {
      setError(res.error);
      setOauthLoading(null);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050507] px-4 py-12 text-[#F5F5F7]">
      {/* Multi-layered Apple Pro Display / macOS Dark Ambient Light */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="absolute left-1/2 top-[-160px] h-[540px] w-[1040px] -translate-x-1/2 rounded-full blur-[130px]"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(255,255,255,0.08) 0%, rgba(226,232,240,0.025) 45%, transparent 72%)',
          }}
        />
        <div
          className="absolute -left-32 bottom-[-120px] h-[460px] w-[460px] rounded-full blur-[140px]"
          style={{
            background:
              'radial-gradient(circle, rgba(220,230,245,0.045) 0%, transparent 72%)',
          }}
        />
        <div
          className="absolute -right-24 top-[35%] h-[460px] w-[460px] rounded-full blur-[150px]"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,0.04) 0%, transparent 74%)',
          }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[440px]"
      >
        {/* Minimal Brand Header */}
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.1] bg-white/[0.05] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),0_12px_32px_rgba(0,0,0,0.6)]">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M4.5 6.5L12 19L19.5 6.5"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h1 className="mt-4 font-display text-[26px] font-bold tracking-[-0.03em] text-white">
            Vesper
          </h1>
          <p className="mt-1.5 text-[13.5px] text-neutral-400">
            Рабочая платформа поиска клиентов, сделок и комьюнити
          </p>
        </div>

        {/* Frosted Apple Dark Glass Card */}
        <div className="vesper-glass rounded-3xl p-6 sm:p-7">
          {/* Segmented Mode Switch */}
          <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/[0.06] bg-black/45 p-1">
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
          </div>

          {/* OAuth Providers */}
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={oauthLoading !== null || submitting}
              onClick={() => handleOAuth('google')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] transition-all hover:border-white/[0.16] hover:bg-white/[0.08] active:scale-[0.98] disabled:opacity-50"
            >
              {oauthLoading === 'google' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GoogleIcon />
              )}
              <span>Google</span>
            </button>
            <button
              type="button"
              disabled={oauthLoading !== null || submitting}
              onClick={() => handleOAuth('github')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] transition-all hover:border-white/[0.16] hover:bg-white/[0.08] active:scale-[0.98] disabled:opacity-50"
            >
              {oauthLoading === 'github' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GitHubIcon />
              )}
              <span>GitHub</span>
            </button>
          </div>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/[0.07]" />
            <span className="text-[11.5px] uppercase tracking-[0.06em] text-neutral-500">
              или через Email
            </span>
            <div className="h-px flex-1 bg-white/[0.07]" />
          </div>

          {infoNotice && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-white/[0.12] bg-white/[0.05] px-3.5 py-3 text-[12.5px] leading-relaxed text-neutral-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-white" />
              <span>{infoNotice}</span>
            </div>
          )}

          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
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
                        className="w-full rounded-xl border border-white/[0.08] bg-black/50 py-2.5 pl-9 pr-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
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
                        className="w-full rounded-xl border border-white/[0.08] bg-black/50 py-2.5 pl-7.5 pr-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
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
                        className="w-full rounded-xl border border-white/[0.08] bg-black/50 py-2.5 pl-9 pr-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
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
                        className="w-full rounded-xl border border-white/[0.08] bg-black/50 py-2.5 pl-9 pr-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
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
                  className="w-full rounded-xl border border-white/[0.08] bg-black/50 py-2.5 pl-9 pr-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11.5px] font-medium text-neutral-400">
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
                  className="w-full rounded-xl border border-white/[0.08] bg-black/50 py-2.5 pl-9 pr-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || oauthLoading !== null}
              className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-[13.5px] font-semibold text-black shadow-[0_6px_24px_rgba(255,255,255,0.14)] transition-all hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{mode === 'login' ? 'Входим...' : 'Создаём профиль...'}</span>
                </>
              ) : (
                <>
                  <span>{mode === 'login' ? 'Войти в Vesper' : 'Создать аккаунт'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-[12px] text-neutral-500">
          Все данные профиля, чатов, статей и кейсов синхронизируются в облаке.
        </p>
      </motion.div>
    </div>
  );
};
