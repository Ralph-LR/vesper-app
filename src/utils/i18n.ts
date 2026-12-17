export type AppLanguage = 'ru' | 'en';

export interface UiCopy {
  nav: {
    search: string;
    scripts: string;
    documents: string;
    chats: string;
    deals: string;
    dealsShort: string;
    admin: string;
    levelShort: string;
    sectionsTitle: string;
    citiesTitle: string;
    contactTitle: string;
    contactDesc: string;
    brandDesc: string;
    privacy: string;
    pdn: string;
    terms: string;
  };
  profileTabs: {
    deals: string;
    favorites: string;
    portfolio: string;
    analytics: string;
    calculator: string;
    card: string;
    settings: string;
    admin: string;
  };
  settings: {
    blockProfileTitle: string;
    blockProfileDesc: string;
    blockWorkTitle: string;
    blockWorkDesc: string;
    blockSecurityTitle: string;
    blockSecurityDesc: string;
    defaultCityLabel: string;
    defaultNicheLabel: string;
    languageLabel: string;
    saveWorkBtn: string;
    newPasswordLabel: string;
    confirmPasswordLabel: string;
    updatePasswordBtn: string;
    signOutBtn: string;
  };
}

const RU_COPY: UiCopy = {
  nav: {
    search: 'Поиск',
    scripts: 'Скрипты',
    documents: 'Документы',
    chats: 'Чаты',
    deals: 'Мои сделки',
    dealsShort: 'Сделки',
    admin: 'Админ',
    levelShort: 'Ур.',
    sectionsTitle: 'Разделы',
    citiesTitle: 'Города в базе',
    contactTitle: 'Связь и комьюнити',
    contactDesc: 'Вопросы по платформе, добавлению городов или партнёрству — пишите напрямую.',
    brandDesc:
      'Открытая платформа поиска локального бизнеса РФ — Яндекс Карты и 2ГИС, CRM-канбан и комьюнити разработчиков и дизайнеров.',
    privacy: 'Политика конфиденциальности (152-ФЗ)',
    pdn: 'Обработка ПДн (152-ФЗ)',
    terms: 'Пользовательское соглашение',
  },
  profileTabs: {
    deals: 'Сделки',
    favorites: 'Избранное',
    portfolio: 'Портфолио',
    analytics: 'Аналитика',
    calculator: 'Калькулятор цены',
    card: 'Визитка',
    settings: 'Настройки',
    admin: 'Админ-панель',
  },
  settings: {
    blockProfileTitle: '1. Профиль и визитка',
    blockProfileDesc:
      'Загрузите фото или GIF для аватара и баннера — данные сразу синхронизируются в облаке и визитке.',
    blockWorkTitle: '2. Параметры работы',
    blockWorkDesc:
      'Город и ниша по умолчанию автоматически применяются при открытии «Поиска».',
    blockSecurityTitle: '3. Безопасность',
    blockSecurityDesc:
      'Обновите пароль для входа по почте или завершите текущую сессию на этом устройстве.',
    defaultCityLabel: 'Город по умолчанию в Поиске',
    defaultNicheLabel: 'Ниша по умолчанию в Поиске',
    languageLabel: 'Язык интерфейса',
    saveWorkBtn: 'Сохранить параметры работы',
    newPasswordLabel: 'Новый пароль',
    confirmPasswordLabel: 'Повторите новый пароль',
    updatePasswordBtn: 'Обновить пароль',
    signOutBtn: 'Выйти из аккаунта',
  },
};

const EN_COPY: UiCopy = {
  nav: {
    search: 'Search',
    scripts: 'Scripts',
    documents: 'Documents',
    chats: 'Chats',
    deals: 'My Deals',
    dealsShort: 'Deals',
    admin: 'Admin',
    levelShort: 'Lv.',
    sectionsTitle: 'Sections',
    citiesTitle: 'Cities in database',
    contactTitle: 'Contact & Community',
    contactDesc: 'Questions about the platform, adding cities, or partnerships — message directly.',
    brandDesc:
      'Local business discovery workspace — Maps & 2GIS leads, deal CRM Kanban, and a community of web designers and developers.',
    privacy: 'Privacy Policy',
    pdn: 'Data Processing Policy',
    terms: 'Terms of Service',
  },
  profileTabs: {
    deals: 'Deals',
    favorites: 'Favorites',
    portfolio: 'Portfolio',
    analytics: 'Analytics',
    calculator: 'Price Calculator',
    card: 'Business Card',
    settings: 'Settings',
    admin: 'Admin Panel',
  },
  settings: {
    blockProfileTitle: '1. Profile & Business Card',
    blockProfileDesc:
      'Upload an avatar and banner (photo or GIF) — changes sync across devices and your public card.',
    blockWorkTitle: '2. Workspace Preferences',
    blockWorkDesc:
      'Default city and niche are automatically applied whenever you open the Search workspace.',
    blockSecurityTitle: '3. Security',
    blockSecurityDesc:
      'Change your account password or sign out from the current session.',
    defaultCityLabel: 'Default Search City',
    defaultNicheLabel: 'Default Search Niche',
    languageLabel: 'Interface Language',
    saveWorkBtn: 'Save preferences',
    newPasswordLabel: 'New password',
    confirmPasswordLabel: 'Confirm new password',
    updatePasswordBtn: 'Update password',
    signOutBtn: 'Sign out of account',
  },
};

export function getUiCopy(lang?: AppLanguage | string): UiCopy {
  return lang === 'en' ? EN_COPY : RU_COPY;
}
