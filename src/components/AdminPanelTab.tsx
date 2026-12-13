import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Briefcase,
  Building2,
  Code2,
  Crown,
  Loader2,
  Plus,
  Search,
  Send,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { AccountRole, Business, PlatformUser, SiteStatus } from '../types';
import { STATUS_META } from '../data/businesses';

interface AdminPanelTabProps {
  platformUsers: PlatformUser[];
  businesses: Business[];
  activeDealsCount: number;
  onAdminUpdateUser: (
    targetUserId: string,
    patch: {
      accountRole?: AccountRole;
      badges?: string[];
      isVerified?: boolean;
      isPro?: boolean;
      customBadge?: string;
    }
  ) => Promise<{ error?: string }>;
  onAdminCreateCompany: (params: {
    name: string;
    city: string;
    category: string;
    phone: string;
    telegram: string;
    websiteStatus: SiteStatus;
  }) => Promise<{ company?: Business; error?: string }>;
  onAdminDeleteCompany: (companyId: string) => Promise<{ error?: string }>;
  onNotify: (message: string) => void;
}

const ADMIN_ROLE_OPTIONS: { value: AccountRole; label: string }[] = [
  { value: 'member', label: 'Участник' },
  { value: 'moderator', label: 'Модератор' },
  { value: 'admin', label: 'Админ' },
];

const CUSTOM_BADGE_OPTIONS = [
  { value: '', label: 'Без бейджа' },
  { value: 'Основатель', label: 'Основатель' },
  { value: 'Разработчик', label: 'Разработчик' },
];

const WEBSITE_STATUS_OPTIONS: { value: SiteStatus; label: string }[] = [
  { value: 'no_site', label: 'Без сайта' },
  { value: 'weak_site', label: 'Слабый сайт' },
  { value: 'broken_site', label: 'Сломанный сайт' },
  { value: 'running_ads', label: 'Запускают рекламу' },
];

export const AdminPanelTab: React.FC<AdminPanelTabProps> = ({
  platformUsers,
  businesses,
  activeDealsCount,
  onAdminUpdateUser,
  onAdminCreateCompany,
  onAdminDeleteCompany,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'members' | 'companies'>('members');

  // Members state
  const [userQuery, setUserQuery] = useState('');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Companies state
  const [companyQuery, setCompanyQuery] = useState('');
  const [newName, setNewName] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newTelegram, setNewTelegram] = useState('');
  const [newWebsiteStatus, setNewWebsiteStatus] = useState<SiteStatus>('no_site');
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [companyFormError, setCompanyFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingCompanyId, setDeletingCompanyId] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase().replace(/^@/, '');
    if (!q) return platformUsers;
    return platformUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q)
    );
  }, [platformUsers, userQuery]);

  const filteredCompanies = useMemo(() => {
    const q = companyQuery.trim().toLowerCase();
    const list = !q
      ? businesses
      : businesses.filter(
          (b) =>
            b.name.toLowerCase().includes(q) ||
            b.city.toLowerCase().includes(q) ||
            b.nicheLabel.toLowerCase().includes(q)
        );
    return list.slice(0, 40);
  }, [businesses, companyQuery]);

  const handleUpdateUser = async (
    targetUserId: string,
    patch: {
      accountRole?: AccountRole;
      isVerified?: boolean;
      isPro?: boolean;
      customBadge?: string;
    }
  ) => {
    setBusyUserId(targetUserId);
    const res = await onAdminUpdateUser(targetUserId, patch);
    setBusyUserId(null);
    if (res.error) {
      onNotify(res.error);
      return;
    }
    onNotify('Сохранено');
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setCompanyFormError(null);
    if (!newName.trim()) {
      setCompanyFormError('Укажите название компании.');
      return;
    }
    if (!newCity.trim()) {
      setCompanyFormError('Укажите город.');
      return;
    }
    if (!newCategory.trim()) {
      setCompanyFormError('Укажите нишу (категорию).');
      return;
    }

    setCreatingCompany(true);
    const res = await onAdminCreateCompany({
      name: newName,
      city: newCity,
      category: newCategory,
      phone: newPhone,
      telegram: newTelegram,
      websiteStatus: newWebsiteStatus,
    });
    setCreatingCompany(false);

    if (res.error) {
      setCompanyFormError(res.error);
      onNotify(res.error);
      return;
    }

    setNewName('');
    setNewCity('');
    setNewCategory('');
    setNewPhone('');
    setNewTelegram('');
    setNewWebsiteStatus('no_site');
    onNotify('Сохранено');
  };

  const handleDeleteCompany = async (companyId: string) => {
    setDeletingCompanyId(companyId);
    const res = await onAdminDeleteCompany(companyId);
    setDeletingCompanyId(null);
    setConfirmDeleteId(null);
    if (res.error) {
      onNotify(res.error);
      return;
    }
    onNotify('Сохранено');
  };

  return (
    <div className="space-y-5">
      {/* Top 3 Compact Real-Data Stats Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="vesper-glass flex items-center justify-between rounded-2xl px-5 py-4">
          <div>
            <p className="text-[12px] text-neutral-400">Всего пользователей</p>
            <p className="mt-1 font-mono text-[24px] font-bold tabular-nums text-white">
              {platformUsers.length}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-neutral-300">
            <Users className="h-4.5 w-4.5" />
          </div>
        </div>

        <div className="vesper-glass flex items-center justify-between rounded-2xl px-5 py-4">
          <div>
            <p className="text-[12px] text-neutral-400">Компаний в базе</p>
            <p className="mt-1 font-mono text-[24px] font-bold tabular-nums text-white">
              {businesses.length}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-neutral-300">
            <Building2 className="h-4.5 w-4.5" />
          </div>
        </div>

        <div className="vesper-glass flex items-center justify-between rounded-2xl px-5 py-4">
          <div>
            <p className="text-[12px] text-neutral-400">Активных сделок</p>
            <p className="mt-1 font-mono text-[24px] font-bold tabular-nums text-white">
              {activeDealsCount}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-neutral-300">
            <Briefcase className="h-4.5 w-4.5" />
          </div>
        </div>
      </div>

      {/* Header + Sub-Tab Switcher */}
      <div className="vesper-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 sm:p-5">
        <div>
          <div className="inline-flex items-center gap-2">
            <Shield className="h-4.5 w-4.5 text-white" />
            <h2 className="font-display text-[17px] font-bold text-white">
              Админ-панель VesperX
            </h2>
          </div>
          <p className="mt-0.5 text-[12.5px] text-neutral-400">
            Прямое управление участниками и базой компаний в Supabase.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.1] bg-black/55 p-1">
          <button
            type="button"
            onClick={() => setSubTab('members')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              subTab === 'members'
                ? 'bg-white text-black'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Участники
            <span
              className={`font-mono text-[11px] tabular-nums ${
                subTab === 'members' ? 'text-neutral-700' : 'text-neutral-500'
              }`}
            >
              {platformUsers.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('companies')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              subTab === 'companies'
                ? 'bg-white text-black'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            База компаний
            <span
              className={`font-mono text-[11px] tabular-nums ${
                subTab === 'companies' ? 'text-neutral-700' : 'text-neutral-500'
              }`}
            >
              {businesses.length}
            </span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: УЧАСТНИКИ */}
      {subTab === 'members' && (
        <div className="space-y-3.5">
          {/* Search Input */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              type="text"
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder="Поиск участника по имени или @username..."
              className="h-11 w-full rounded-2xl border border-white/[0.1] bg-black/55 pl-10 pr-4 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
            />
          </div>

          {filteredUsers.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-10 text-center text-[13.5px] text-neutral-400">
              Участники по вашему запросу не найдены.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredUsers.map((user) => {
                const isUserVerified = Boolean(
                  user.isVerified ?? user.badges?.includes('verified')
                );
                const isBusy = busyUserId === user.id;
                const currentRole = user.accountRole ?? 'member';

                return (
                  <div
                    key={user.id}
                    className="vesper-glass rounded-2xl p-4 sm:p-5"
                  >
                    <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.12] bg-neutral-900 font-display text-[13px] font-bold text-white">
                          {user.avatarUrl ? (
                            <img
                              src={user.avatarUrl}
                              alt={user.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            user.name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-display text-[15px] font-semibold text-white">
                              {user.name}
                            </p>
                            {isUserVerified && (
                              <span title="Верифицирован" className="inline-flex text-sky-400">
                                <BadgeCheck className="h-4 w-4" />
                              </span>
                            )}
                            {user.isPro && (
                              <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-black">
                                PRO
                              </span>
                            )}
                            {user.customBadge && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/[0.08] px-1.5 py-0.5 text-[10.5px] font-medium text-neutral-100">
                                {user.customBadge === 'Основатель' ? (
                                  <Crown className="h-2.5 w-2.5" />
                                ) : (
                                  <Code2 className="h-2.5 w-2.5" />
                                )}
                                {user.customBadge}
                              </span>
                            )}
                            <span className="font-mono text-[12px] text-neutral-400">
                              @{user.username}
                            </span>
                            {isBusy && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-400" />
                            )}
                          </div>
                          <p className="truncate text-[12px] text-neutral-500">
                            {user.city} · {user.role} · Ур. {user.level}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* Toggle Verified */}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleUpdateUser(user.id, {
                              isVerified: !isUserVerified,
                            })
                          }
                          className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-[12px] font-medium transition-all active:scale-[0.98] disabled:opacity-50 ${
                            isUserVerified
                              ? 'border-sky-400/35 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                              : 'border-white/[0.12] bg-white/[0.04] text-neutral-300 hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <BadgeCheck className="h-3.5 w-3.5" />
                          {isUserVerified ? 'Верифицирован' : 'Верифицировать'}
                        </button>

                        {/* Role Selector */}
                        <select
                          disabled={isBusy}
                          value={
                            currentRole === 'curator' ? 'moderator' : currentRole
                          }
                          onChange={(e) =>
                            void handleUpdateUser(user.id, {
                              accountRole: e.target.value as AccountRole,
                            })
                          }
                          aria-label={`Роль пользователя ${user.username}`}
                          className="h-9 rounded-xl border border-white/[0.12] bg-[#0B0B0F] px-2.5 text-[12px] text-white focus:border-white/30 focus:outline-none disabled:opacity-50"
                        >
                          {ADMIN_ROLE_OPTIONS.map((opt) => (
                            <option
                              key={opt.value}
                              value={opt.value}
                              className="bg-[#0B0B0F]"
                            >
                              Роль: {opt.label}
                            </option>
                          ))}
                        </select>

                        {/* Custom Badge Selector */}
                        <select
                          disabled={isBusy}
                          value={user.customBadge ?? ''}
                          onChange={(e) =>
                            void handleUpdateUser(user.id, {
                              customBadge: e.target.value,
                            })
                          }
                          aria-label={`Бейдж пользователя ${user.username}`}
                          className="h-9 rounded-xl border border-white/[0.12] bg-[#0B0B0F] px-2.5 text-[12px] text-white focus:border-white/30 focus:outline-none disabled:opacity-50"
                        >
                          {CUSTOM_BADGE_OPTIONS.map((opt) => (
                            <option
                              key={opt.value || 'none'}
                              value={opt.value}
                              className="bg-[#0B0B0F]"
                            >
                              Бейдж: {opt.label}
                            </option>
                          ))}
                        </select>

                        {/* Toggle Vesper Pro */}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleUpdateUser(user.id, {
                              isPro: !user.isPro,
                            })
                          }
                          className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[12px] font-semibold transition-all active:scale-[0.98] disabled:opacity-50 ${
                            user.isPro
                              ? 'border border-white/25 bg-white/[0.14] text-white hover:bg-white/[0.22]'
                              : 'bg-white text-black hover:bg-neutral-200'
                          }`}
                        >
                          <Crown className="h-3.5 w-3.5" />
                          {user.isPro ? 'Снять Pro' : 'Выдать Pro'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: БАЗА КОМПАНИЙ */}
      {subTab === 'companies' && (
        <div className="space-y-5">
          {/* Quick-Add Company Form */}
          <form
            onSubmit={handleCreateCompany}
            className="vesper-glass rounded-2xl p-5 space-y-4"
          >
            <div>
              <h3 className="font-display text-[15.5px] font-semibold text-white">
                Быстро добавить компанию
              </h3>
              <p className="mt-0.5 text-[12.5px] text-neutral-400">
                Запись сразу попадёт в таблицу <span className="font-mono text-neutral-300">companies</span> в Supabase и появится в поиске и «Волне».
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="text-[11.5px] text-neutral-400">Название *</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Например: Стоматология ДентаПро"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Город *</label>
                <input
                  type="text"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="Москва"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Ниша *</label>
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="Стоматология, Барбершоп..."
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Телефон</label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="+7 (999) 123-45-67"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Telegram</label>
                <input
                  type="text"
                  value={newTelegram}
                  onChange={(e) => setNewTelegram(e.target.value)}
                  placeholder="@company_tg"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Статус сайта</label>
                <select
                  value={newWebsiteStatus}
                  onChange={(e) => setNewWebsiteStatus(e.target.value as SiteStatus)}
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] px-3 text-[13px] text-white focus:border-white/30 focus:outline-none"
                >
                  {WEBSITE_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#0B0B0F]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {companyFormError && (
              <p className="text-[12.5px] text-rose-400">{companyFormError}</p>
            )}

            <button
              type="submit"
              disabled={creatingCompany}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50"
            >
              {creatingCompany ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Добавляем...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Добавить в базу
                </>
              )}
            </button>
          </form>

          {/* Latest Companies List + Search + Delete */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-medium text-neutral-300">
                Последние компании в базе ({businesses.length})
              </p>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                <input
                  type="text"
                  value={companyQuery}
                  onChange={(e) => setCompanyQuery(e.target.value)}
                  placeholder="Фильтр по названию, городу..."
                  className="h-9 w-full rounded-xl border border-white/[0.1] bg-black/55 pl-8.5 pr-3 text-[12.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                />
              </div>
            </div>

            {filteredCompanies.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-10 text-center text-[13px] text-neutral-400">
                Компаний в базе пока нет.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredCompanies.map((company) => {
                  const statusMeta = STATUS_META[company.status];
                  const isConfirming = confirmDeleteId === company.id;
                  const isDeleting = deletingCompanyId === company.id;

                  return (
                    <div
                      key={company.id}
                      className="vesper-glass flex flex-col justify-between gap-3 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-display text-[14.5px] font-semibold text-white">
                            {company.name}
                          </p>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium ${statusMeta.textClass}`}
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: statusMeta.dotColor }}
                            />
                            {statusMeta.label}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-neutral-400">
                          <span>{company.city}</span>
                          <span className="text-neutral-600">·</span>
                          <span>{company.nicheLabel}</span>
                          {company.phone && (
                            <>
                              <span className="text-neutral-600">·</span>
                              <span className="font-mono text-neutral-300">
                                {company.phone}
                              </span>
                            </>
                          )}
                          {company.telegramHandle && (
                            <>
                              <span className="text-neutral-600">·</span>
                              <span className="inline-flex items-center gap-1 font-mono text-sky-300">
                                <Send className="h-3 w-3" />@{company.telegramHandle}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {isConfirming ? (
                          <>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleDeleteCompany(company.id)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-rose-500/90 px-3 text-[12px] font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                            >
                              {isDeleting ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                'Удалить'
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-8 rounded-lg border border-white/[0.1] px-2.5 text-[12px] text-neutral-400 hover:text-white"
                            >
                              Отмена
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(company.id)}
                            aria-label={`Удалить ${company.name}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 text-[12px] text-neutral-400 transition-colors hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Удалить</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
