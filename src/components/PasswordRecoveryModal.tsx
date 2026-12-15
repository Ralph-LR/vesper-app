import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { VesperLogo } from './VesperLogo';

interface PasswordRecoveryModalProps {
  open: boolean;
  onSuccess: () => void;
}

type PasswordStrengthLevel = 0 | 1 | 2 | 3;

interface StrengthInfo {
  level: PasswordStrengthLevel;
  label: string;
  color: string;
}

function evaluatePasswordStrength(password: string): StrengthInfo {
  if (!password) {
    return { level: 0, label: 'Минимум 6 символов', color: '#737373' };
  }

  const hasLower = /[a-zа-яё]/.test(password);
  const hasUpper = /[A-ZА-ЯЁ]/.test(password);
  const hasLetters = hasLower || hasUpper;
  const hasDigits = /\d/.test(password);
  const hasSpecial = /[^a-zA-Zа-яА-ЯёЁ0-9\s]/.test(password);

  // Weak: shorter than 6 chars OR only letters OR only digits
  if (
    password.length < 6 ||
    (hasLetters && !hasDigits && !hasSpecial) ||
    (hasDigits && !hasLetters && !hasSpecial)
  ) {
    return { level: 1, label: 'Слабый', color: '#ef4444' };
  }

  // Strong: >= 8 chars, both upper and lower case letters, plus digits or special characters
  if (password.length >= 8 && hasUpper && hasLower && (hasDigits || hasSpecial)) {
    return { level: 3, label: 'Сильный', color: '#22c55e' };
  }

  // Medium: >= 6 chars with letters and digits/symbols
  return { level: 2, label: 'Средний', color: '#f59e0b' };
}

export const PasswordRecoveryModal: React.FC<PasswordRecoveryModalProps> = ({
  open,
  onSuccess,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);
  const passwordsMismatch = confirmPassword.length > 0 && confirmPassword !== newPassword;
  const canSubmit = newPassword.length >= 6 && newPassword === confirmPassword && !saving;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError('Пароль должен содержать минимум 6 символов.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Пароли не совпадают.');
      return;
    }

    setSaving(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateErr) {
        const lower = updateErr.message.toLowerCase();
        if (lower.includes('different from the old')) {
          setError('Новый пароль должен отличаться от предыдущего.');
        } else if (lower.includes('session')) {
          setError('Ссылка восстановления устарела. Запросите новую на экране входа.');
        } else {
          setError(updateErr.message || 'Не удалось обновить пароль. Попробуйте ещё раз.');
        }
        return;
      }

      if (typeof window !== 'undefined') {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`
        );
      }

      setNewPassword('');
      setConfirmPassword('');
      setShowNew(false);
      setShowConfirm(false);
      onSuccess();
    } catch {
      setError('Ошибка сети при обновлении пароля. Попробуйте ещё раз.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Установка нового пароля"
          className="fixed inset-0 z-[190] flex items-center justify-center p-4"
        >
          {/* Dark backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#0a0a0a]/88 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-[440px] overflow-hidden rounded-2xl border border-[#262626] bg-[#141414] p-6 shadow-[0_32px_90px_rgba(0,0,0,0.92)] sm:p-7"
          >
            {/* Header */}
            <div className="flex items-center gap-3">
              <VesperLogo size="sm" />
              <div>
                <h2 className="font-display text-[18px] font-semibold tracking-[-0.015em] text-white">
                  Установка нового пароля
                </h2>
                <p className="mt-0.5 text-[12.5px] text-neutral-400">
                  Придумайте надёжный пароль для входа в VesperX
                </p>
              </div>
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2.5 rounded-[8px] border border-[#ef4444]/35 bg-[#ef4444]/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#ef4444]" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {/* Field 1: New Password + 3-segment Strength Meter */}
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-neutral-400">
                  Новый пароль
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                  <input
                    type={showNew ? 'text' : 'password'}
                    required
                    autoFocus
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Минимум 6 символов"
                    className="h-[44px] w-full rounded-[8px] border border-[#262626] bg-[#0a0a0a] pl-10 pr-10 text-[14px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? 'Скрыть пароль' : 'Показать пароль'}
                    className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-white/[0.06] hover:text-neutral-200"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {/* 3-Segment Password Strength Bar */}
                <div className="mt-2.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1, 2, 3].map((segment) => {
                      const active = strength.level >= segment;
                      return (
                        <div
                          key={segment}
                          className="h-1.5 rounded-full transition-colors duration-200"
                          style={{
                            backgroundColor: active ? strength.color : '#262626',
                          }}
                        />
                      );
                    })}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11.5px]">
                    <span className="text-neutral-500">Надёжность пароля</span>
                    <span
                      className="font-medium transition-colors duration-200"
                      style={{ color: strength.color }}
                    >
                      {strength.label}
                    </span>
                  </div>
                </div>
              </div>

              {/* Field 2: Repeat Password + Real-time Match Validation */}
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-neutral-400">
                  Повторите пароль
                </label>
                <div className="relative">
                  <ShieldCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Введите пароль ещё раз"
                    className={`h-[44px] w-full rounded-[8px] border bg-[#0a0a0a] pl-10 pr-10 text-[14px] text-white placeholder:text-neutral-600 focus:outline-none ${
                      passwordsMismatch
                        ? 'border-[#ef4444]/70 focus:border-[#ef4444]'
                        : 'border-[#262626] focus:border-white/30'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Скрыть пароль' : 'Показать пароль'}
                    className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-white/[0.06] hover:text-neutral-200"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {passwordsMismatch && (
                  <p className="mt-1.5 text-[12px] font-medium text-[#ef4444]">
                    Пароли не совпадают
                  </p>
                )}
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={!canSubmit}
                className="mt-1 inline-flex h-[44px] w-full items-center justify-center gap-2 rounded-[8px] bg-white px-4 text-[14px] font-semibold text-black shadow-[0_6px_24px_rgba(255,255,255,0.12)] transition-all hover:bg-neutral-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Сохраняем...</span>
                  </>
                ) : (
                  <>
                    <span>Сохранить новый пароль</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
