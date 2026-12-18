import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import {
  checkPasswordSecurityRules,
  recordPasswordSecurityChange,
  supabase,
  validateStrongPassword,
} from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';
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

function evaluatePasswordStrength(password: string, lang: 'ru' | 'en'): StrengthInfo {
  const isEn = lang === 'en';
  if (!password) {
    return {
      level: 0,
      label: isEn ? 'Min. 8 chars, 1 letter, 1 digit' : 'От 8 символов, буква и цифра',
      color: '#737373',
    };
  }

  const check = validateStrongPassword(password, lang);
  const hasUpper = /[A-ZА-ЯЁ]/.test(password);
  const hasLower = /[a-zа-яё]/.test(password);
  const hasSpecial = /[^a-zA-Zа-яА-ЯёЁ0-9\s]/.test(password);

  if (!check.valid) {
    return { level: 1, label: isEn ? 'Weak' : 'Слабый', color: '#ef4444' };
  }

  if (password.length >= 10 && hasUpper && hasLower && hasSpecial) {
    return { level: 3, label: isEn ? 'Strong' : 'Сильный', color: '#22c55e' };
  }

  if (password.length >= 8 && (hasUpper || hasSpecial)) {
    return { level: 3, label: isEn ? 'Strong' : 'Надёжный', color: '#22c55e' };
  }

  return { level: 2, label: isEn ? 'Medium' : 'Средний', color: '#f59e0b' };
}

export const PasswordRecoveryModal: React.FC<PasswordRecoveryModalProps> = ({
  open,
  onSuccess,
}) => {
  const { language, copy } = useLanguage();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = useMemo(
    () => evaluatePasswordStrength(newPassword, language),
    [newPassword, language]
  );
  const reqs = useMemo(
    () => validateStrongPassword(newPassword, language),
    [newPassword, language]
  );
  const passwordsMismatch = confirmPassword.length > 0 && confirmPassword !== newPassword;
  const canSubmit = reqs.valid && newPassword === confirmPassword && !saving;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!reqs.valid) {
      setError(reqs.error ?? copy.recovery.subtitle);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(copy.recovery.mismatchError);
      return;
    }

    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id ?? '';

      const secCheck = await checkPasswordSecurityRules({
        userId,
        newPassword,
        enforceCooldown: false,
        lang: language,
      });
      if (secCheck.error || !secCheck.newHash) {
        setError(secCheck.error ?? copy.recovery.subtitle);
        return;
      }

      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateErr) {
        const lower = updateErr.message.toLowerCase();
        if (lower.includes('different from the old')) {
          setError(
            language === 'en'
              ? 'New password must be different from the previous one.'
              : 'Новый пароль должен отличаться от предыдущего.'
          );
        } else if (lower.includes('session')) {
          setError(
            language === 'en'
              ? 'Recovery link has expired. Request a new one on the sign-in screen.'
              : 'Ссылка восстановления устарела. Запросите новую на экране входа.'
          );
        } else {
          setError(updateErr.message);
        }
        return;
      }

      if (userId) {
        await recordPasswordSecurityChange({
          userId,
          passwordHash: secCheck.newHash,
        });
      }

      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/');
      }

      setNewPassword('');
      setConfirmPassword('');
      setShowNew(false);
      setShowConfirm(false);
      onSuccess();
    } catch {
      setError(
        language === 'en'
          ? 'Network error while updating password. Please try again.'
          : 'Ошибка сети при обновлении пароля. Попробуйте ещё раз.'
      );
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
          aria-label={copy.recovery.title}
          className="fixed inset-0 z-[190] flex items-center justify-center p-4"
        >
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
            <div className="flex items-center gap-3">
              <VesperLogo size="sm" />
              <div>
                <h2 className="font-display text-[18px] font-semibold tracking-[-0.015em] text-white">
                  {copy.recovery.title}
                </h2>
                <p className="mt-0.5 text-[12.5px] text-neutral-400">
                  {copy.recovery.subtitle}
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
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-neutral-400">
                  {copy.recovery.newPasswordLabel}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                  <input
                    type={showNew ? 'text' : 'password'}
                    required
                    autoFocus
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={copy.recovery.newPasswordPlaceholder}
                    className="h-[44px] w-full rounded-[8px] border border-[#262626] bg-[#0a0a0a] pl-10 pr-10 text-[14px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label="Toggle visibility"
                    className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-white/[0.06] hover:text-neutral-200"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {/* Requirements + 3-Segment Password Strength Bar */}
                <div className="mt-2.5 space-y-2">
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
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="text-neutral-500">{copy.recovery.strengthLabel}</span>
                    <span className="font-medium transition-colors duration-200" style={{ color: strength.color }}>
                      {strength.label}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                    <span className={`inline-flex items-center gap-1 ${reqs.hasMinLength ? 'text-emerald-400' : 'text-neutral-500'}`}>
                      <Check className="h-3 w-3" />
                      {language === 'en' ? '8+ chars' : 'От 8 символов'}
                    </span>
                    <span className={`inline-flex items-center gap-1 ${reqs.hasLetter ? 'text-emerald-400' : 'text-neutral-500'}`}>
                      <Check className="h-3 w-3" />
                      {language === 'en' ? '1 letter' : '1 буква'}
                    </span>
                    <span className={`inline-flex items-center gap-1 ${reqs.hasDigit ? 'text-emerald-400' : 'text-neutral-500'}`}>
                      <Check className="h-3 w-3" />
                      {language === 'en' ? '1 digit' : '1 цифра'}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-neutral-400">
                  {copy.recovery.confirmPasswordLabel}
                </label>
                <div className="relative">
                  <ShieldCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={copy.recovery.confirmPasswordPlaceholder}
                    className={`h-[44px] w-full rounded-[8px] border bg-[#0a0a0a] pl-10 pr-10 text-[14px] text-white placeholder:text-neutral-600 focus:outline-none ${
                      passwordsMismatch
                        ? 'border-[#ef4444]/70 focus:border-[#ef4444]'
                        : 'border-[#262626] focus:border-white/30'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label="Toggle visibility"
                    className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-white/[0.06] hover:text-neutral-200"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {passwordsMismatch && (
                  <p className="mt-1.5 text-[12px] font-medium text-[#ef4444]">
                    {copy.recovery.mismatchError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={!canSubmit}
                className="mt-1 inline-flex h-[44px] w-full items-center justify-center gap-2 rounded-[8px] bg-white px-4 text-[14px] font-semibold text-black shadow-[0_6px_24px_rgba(255,255,255,0.12)] transition-all hover:bg-neutral-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{copy.recovery.savingBtn}</span>
                  </>
                ) : (
                  <>
                    <span>{copy.recovery.saveBtn}</span>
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
