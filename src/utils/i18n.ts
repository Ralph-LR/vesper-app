import { DealStage, SiteStatus } from '../types';
import type { NicheFilterId, OfferAgentStyle } from '../data/offerGenerator';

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
    cookieSettings: string;
    telegramWrite: string;
    goHomeTitle: string;
  };
  cookie: {
    ariaLabel: string;
    message: string;
    privacyLink: string;
    acceptBtn: string;
  };
  topbar: {
    notificationsTitle: string;
    notificationsBtnAria: string;
    markAllRead: string;
    tabEvents: string;
    tabReleases: string;
    openDealsLink: string;
    ideaBugBtn: string;
    ticketTitle: string;
    ticketSubtitle: string;
    ticketTypeLabel: string;
    ticketCatBug: string;
    ticketCatIdea: string;
    ticketCatQuestion: string;
    ticketSubjectLabel: string;
    ticketSubjectPlaceholder: string;
    ticketDetailsLabel: string;
    ticketDetailsPlaceholder: string;
    ticketCancel: string;
    ticketSending: string;
    ticketSubmit: string;
    ticketSentToast: string;
    eventOverdue: string;
    eventToday: string;
    eventAttention: string;
    eventDbLabel: string;
    eventDbTitle: string;
    eventDbDescWithCount: string;
    eventDbDescFallback: string;
    eventStartLabel: string;
    eventStartTitle: string;
    eventStartDesc: string;
    todayLabel: string;
    actualLabel: string;
    startLabel: string;
  };
  search: {
    searchPlaceholder: string;
    clearSearchAria: string;
    filtersBtn: string;
    addLeadBtn: string;
    resetBtn: string;
    resetPopoverBtn: string;
    allCitiesLabel: string;
    foundLeadsSuffix: string;
    siteStatusHeading: string;
    onlyNoSite: string;
    onlyBrokenSite: string;
    channelsHeading: string;
    onlyTelegram: string;
    onlyWhatsapp: string;
    onlyMobile: string;
    ratingHeading: string;
    ratingAny: string;
    reviews50Plus: string;
    openOnMap: string;
    yandexMaps: string;
    twoGis: string;
    reportSiteBtn: string;
    reportSitePlaceholder: string;
    reportSiteSubmit: string;
    reportSiteCancel: string;
    whyNeedsSiteTitle: string;
    whyNeedsSiteSubtitle: string;
    offerGeneratorTitle: string;
    offerGeneratorSubtitle: string;
    allSixVariantsBtn: string;
    hideSixVariantsBtn: string;
    regenerateBtn: string;
    copyOfferBtn: string;
    copiedLabel: string;
    copyAllBtn: string;
    addToDealsBtn: string;
    inDealsBtn: string;
    updateOfferInDealsBtn: string;
    writeTelegram: string;
    writeWhatsapp: string;
    callBtn: string;
    revealContactBtn: string;
    copyPhoneBtn: string;
    quotaRemaining: string;
    quotaUnlimited: string;
    emptyTitle: string;
    emptyDesc: string;
    refreshBtn: string;
    refreshingBtn: string;
    prevPage: string;
    nextPage: string;
    showingRange: string;
    ofWord: string;
    companiesWord: string;
    reviewsWord: string;
    noReviews: string;
    inWorkCount: string;
    addLeadModalTitle: string;
    addLeadModalDesc: string;
    addLeadName: string;
    addLeadCity: string;
    addLeadNiche: string;
    addLeadSphere: string;
    addLeadPhone: string;
    addLeadTelegram: string;
    addLeadWhatsapp: string;
    addLeadMapUrl: string;
    addLeadSubmit: string;
    addLeadCancel: string;
  };
  scripts: {
    title: string;
    subtitle: string;
    addCustomBtn: string;
    tabAll: string;
    tabOutreach: string;
    tabObjection: string;
    tabMine: string;
    livePreviewTitle: string;
    livePreviewSample: string;
    modeTags: string;
    modePreview: string;
    copyBtn: string;
    copiedBtn: string;
    useInSearchBtn: string;
    deleteBtn: string;
    emptyMineTitle: string;
    emptyMineDesc: string;
    modalTitle: string;
    modalNameLabel: string;
    modalCategoryLabel: string;
    modalBodyLabel: string;
    modalSaveBtn: string;
    modalCancelBtn: string;
  };
  documents: {
    title: string;
    subtitle: string;
    filterAll: string;
    filterContracts: string;
    filterBriefs: string;
    filterProposals: string;
    openBtn: string;
    copyBtn: string;
    copiedBtn: string;
    downloadBtn: string;
    variablesTitle: string;
    variablesDesc: string;
    clearVarsBtn: string;
    closeBtn: string;
  };
  chats: {
    sidebarTitle: string;
    createGroupBtn: string;
    searchPlaceholder: string;
    searchUsersHeading: string;
    generalChatTitle: string;
    generalChatSubtitle: string;
    dmSectionTitle: string;
    groupsSectionTitle: string;
    liveBadge: string;
    membersBtn: string;
    membersTitle: string;
    dmSubtitle: string;
    groupMembersCount: string;
    emptyFeedTitle: string;
    emptyFeedDesc: string;
    attachScreenshotBtn: string;
    attachProjectBtn: string;
    groupAvatarLabel: string;
    groupAvatarHint: string;
    groupAvatarUploadBtn: string;
    groupAvatarRemoveBtn: string;
    projectFormTitle: string;
    projectUrlPlaceholder: string;
    projectTitlePlaceholder: string;
    projectAddBtn: string;
    composerPlaceholderGeneral: string;
    composerPlaceholderDm: string;
    composerPlaceholderGroup: string;
    sendBtn: string;
    backToList: string;
    groupModalTitle: string;
    groupModalSubtitle: string;
    groupNameLabel: string;
    groupNamePlaceholder: string;
    groupMembersLabel: string;
    groupCreateSubmit: string;
    groupCancel: string;
    todayLabel: string;
    yesterdayLabel: string;
    nicheLabel: string;
    cityLabel: string;
    writeTelegram: string;
    noTelegram: string;
    portfolioBtn: string;
    writeDmFromCard: string;
  };
  profileTabs: {
    deals: string;
    favorites: string;
    portfolio: string;
    analytics: string;
    calculator: string;
    card: string;
    billing: string;
    settings: string;
    admin: string;
  };
  profile: {
    newDealBtn: string;
    kanbanMode: string;
    listMode: string;
    emptyDealsTitle: string;
    emptyDealsDesc: string;
    emptyFavoritesTitle: string;
    emptyFavoritesDesc: string;
    exportCsvBtn: string;
    addPortfolioBtn: string;
    emptyPortfolioTitle: string;
    emptyPortfolioDesc: string;
    completeDealBtn: string;
    removeDealTitle: string;
    dealAmountLabel: string;
    dealReminderLabel: string;
  };
  analytics: {
    conversionTitle: string;
    avgCheckTitle: string;
    pipelineTitle: string;
    monthlyGoalTitle: string;
    donePercent: string;
    fromWord: string;
    goalInputLabel: string;
    applyGoalBtn: string;
    funnelTitle: string;
    totalLabel: string;
  };
  calculator: {
    title: string;
    subtitle: string;
    modeStart: string;
    modeExperienced: string;
    clientLabel: string;
    clientPlaceholder: string;
    projectTypeStep: string;
    basePriceLabel: string;
    addonsStep: string;
    summaryLabel: string;
    summaryHeading: string;
    totalPriceLabel: string;
    timelineLabel: string;
    prepayLabel: string;
    copyQuoteBtn: string;
    copiedQuoteBtn: string;
  };
  card: {
    previewDesc: string;
    openCardBtn: string;
    copyLinkBtn: string;
    copiedLinkBtn: string;
  };
  settings: {
    blockProfileTitle: string;
    blockProfileDesc: string;
    blockWorkTitle: string;
    blockWorkDesc: string;
    blockSecurityTitle: string;
    blockSecurityDesc: string;
    avatarUploadBtn: string;
    bannerUploadBtn: string;
    nameLabel: string;
    usernameLabel: string;
    cityLabel: string;
    roleLabel: string;
    telegramLabel: string;
    portfolioLabel: string;
    bioLabel: string;
    saveProfileBtn: string;
    savingProfileBtn: string;
    savedProfileBtn: string;
    defaultCityLabel: string;
    defaultNicheLabel: string;
    languageLabel: string;
    saveWorkBtn: string;
    savingWorkBtn: string;
    savedWorkBtn: string;
    currentPasswordLabel: string;
    currentPasswordPlaceholder: string;
    newPasswordLabel: string;
    newPasswordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    passwordRulesHint: string;
    passwordCooldownNotice: string;
    updatePasswordBtn: string;
    updatingPasswordBtn: string;
    updatedPasswordBtn: string;
    resetViaEmailTitle: string;
    resetViaEmailDesc: string;
    sendResetLinkBtn: string;
    sendingResetLinkBtn: string;
    resetLinkSentBtn: string;
    signOutBtn: string;
    previewHeading: string;
  };
  admin: {
    title: string;
    subtitle: string;
    tabCompanies: string;
    tabAutoFlow: string;
    tabReports: string;
    tabTickets: string;
    tabCases: string;
    tabMembers: string;
  };
  auth: {
    heroHeadline: string;
    heroSubtitle: string;
    featFreeTitle: string;
    featFreeDesc: string;
    featDirectTitle: string;
    featDirectDesc: string;
    featCommunityTitle: string;
    featCommunityDesc: string;
    tabRegister: string;
    tabLogin: string;
    continueGoogle: string;
    continueTelegram: string;
    orEmail: string;
    nameLabel: string;
    namePlaceholder: string;
    emailLabel: string;
    passwordLabel: string;
    forgotPassword: string;
    submitLogin: string;
    submitRegister: string;
    resetTitle: string;
    resetDesc: string;
    resetSendBtn: string;
    resetCloseBtn: string;
  };
  recovery: {
    title: string;
    subtitle: string;
    newPasswordLabel: string;
    newPasswordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    strengthLabel: string;
    mismatchError: string;
    saveBtn: string;
    savingBtn: string;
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
    cookieSettings: 'Настройки cookie',
    telegramWrite: 'Написать в Telegram',
    goHomeTitle: 'Вернуться на главный экран «Поиск»',
  },
  cookie: {
    ariaLabel: 'Уведомление об использовании файлов cookie',
    message: 'Мы используем файлы cookie для работы сервиса.',
    privacyLink: 'Политика конфиденциальности',
    acceptBtn: 'Принять',
  },
  topbar: {
    notificationsTitle: 'Центр уведомлений',
    notificationsBtnAria: 'Центр уведомлений и релизов',
    markAllRead: 'Отметить все прочитанными',
    tabEvents: 'События и сделки',
    tabReleases: 'Обновления платформы',
    openDealsLink: 'Открыть раздел «Мои сделки»',
    ideaBugBtn: 'Предложить идею или сообщить о баге',
    ticketTitle: 'Идея или сообщение о баге',
    ticketSubtitle: 'Заявка сразу попадёт в раздел обращений команды VesperX.',
    ticketTypeLabel: 'Тип обращения',
    ticketCatBug: 'Баг / ошибка',
    ticketCatIdea: 'Идея',
    ticketCatQuestion: 'Вопрос',
    ticketSubjectLabel: 'Тема *',
    ticketSubjectPlaceholder: 'Например: не открывается ссылка на карту у компании',
    ticketDetailsLabel: 'Подробности *',
    ticketDetailsPlaceholder: 'Опишите, что произошло или какую функцию хотите видеть...',
    ticketCancel: 'Отмена',
    ticketSending: 'Отправляем...',
    ticketSubmit: 'Отправить заявку',
    ticketSentToast: 'Обращение отправлено команде VesperX',
    eventOverdue: 'Просроченное напоминание',
    eventToday: 'Напоминание на сегодня',
    eventAttention: 'Сделка требует внимания',
    eventDbLabel: 'База компаний',
    eventDbTitle: 'База компаний в облаке актуальна',
    eventDbDescWithCount: 'В базе платформы сейчас {count} компаний. Включите фильтр «Только без сайта», чтобы сразу видеть горячие лиды.',
    eventDbDescFallback: 'Откройте каталог «Поиск» и используйте фильтр «Только без сайта» для быстрого отбора клиентов.',
    eventStartLabel: 'Быстрый старт',
    eventStartTitle: 'Добро пожаловать в VesperX — выберите нишу в каталоге',
    eventStartDesc: 'Подберите город и сферу бизнеса, соберите первое сообщение в генераторе офферов и добавьте клиента в «Мои сделки».',
    todayLabel: 'Сегодня',
    actualLabel: 'Актуально',
    startLabel: 'Старт',
  },
  search: {
    searchPlaceholder: 'Поиск по названию, адресу или нише...',
    clearSearchAria: 'Очистить поиск',
    filtersBtn: 'Фильтры',
    addLeadBtn: 'Добавить лид',
    resetBtn: 'Сбросить',
    resetPopoverBtn: 'Сбросить фильтры',
    allCitiesLabel: 'Все города',
    foundLeadsSuffix: 'лидов',
    siteStatusHeading: 'Наличие сайта',
    onlyNoSite: 'Только без сайта',
    onlyBrokenSite: 'Сломанный сайт',
    channelsHeading: 'Каналы связи',
    onlyTelegram: 'Есть Telegram',
    onlyWhatsapp: 'Есть WhatsApp',
    onlyMobile: 'Есть мобильный (+7 9...)',
    ratingHeading: 'Рейтинг и отзывы',
    ratingAny: 'Любой',
    reviews50Plus: 'От 50 отзывов',
    openOnMap: 'Открыть на карте',
    yandexMaps: 'Яндекс Карты',
    twoGis: '2ГИС',
    reportSiteBtn: 'Сообщить о сайте (+3 открытия)',
    reportSitePlaceholder: 'https://example.ru',
    reportSiteSubmit: 'Отправить',
    reportSiteCancel: 'Отмена',
    whyNeedsSiteTitle: 'Почему компании нужен сайт',
    whyNeedsSiteSubtitle: 'Аналитика карточки и аргумент для диалога',
    offerGeneratorTitle: 'Генератор первых сообщений',
    offerGeneratorSubtitle: '6 живых вариантов под разные ситуации — можно редактировать перед отправкой',
    allSixVariantsBtn: 'Все 6 вариантов',
    hideSixVariantsBtn: 'Скрыть варианты',
    regenerateBtn: 'Другой вариант',
    copyOfferBtn: 'Скопировать текст',
    copiedLabel: 'Скопировано',
    copyAllBtn: 'Копировать',
    addToDealsBtn: 'В мои сделки',
    inDealsBtn: 'В сделках',
    updateOfferInDealsBtn: 'Обновить оффер в сделке',
    writeTelegram: 'Написать в Telegram',
    writeWhatsapp: 'Написать в WhatsApp',
    callBtn: 'Позвонить',
    revealContactBtn: 'Показать контакт',
    copyPhoneBtn: 'Копировать номер',
    quotaRemaining: 'Осталось открытий сегодня',
    quotaUnlimited: 'Безлимит открытий',
    emptyTitle: 'Компании по фильтрам не найдены',
    emptyDesc: 'Попробуйте сбросить фильтры или выбрать другой город и нишу.',
    refreshBtn: 'Обновить',
    refreshingBtn: 'Обновляем...',
    prevPage: 'Назад',
    nextPage: 'Вперёд',
    showingRange: 'Показаны',
    ofWord: 'из',
    companiesWord: 'компаний',
    reviewsWord: 'отзывов',
    noReviews: 'Нет отзывов',
    inWorkCount: 'в работе',
    addLeadModalTitle: 'Добавить компанию в базу',
    addLeadModalDesc: 'Добавьте локальный бизнес без сайта и получите бонусные открытия контактов.',
    addLeadName: 'Название компании *',
    addLeadCity: 'Город *',
    addLeadNiche: 'Ниша',
    addLeadSphere: 'Уточнение сферы',
    addLeadPhone: 'Телефон',
    addLeadTelegram: 'Telegram (@username или телефон)',
    addLeadWhatsapp: 'WhatsApp',
    addLeadMapUrl: 'Ссылка на Яндекс Карты или 2ГИС',
    addLeadSubmit: 'Добавить компанию',
    addLeadCancel: 'Отмена',
  },
  scripts: {
    title: 'Скрипты и возражения',
    subtitle: 'Короткие живые сообщения для Telegram и WhatsApp с автоподстановкой данных компании.',
    addCustomBtn: 'Добавить свой скрипт',
    tabAll: 'Все',
    tabOutreach: 'Первое сообщение',
    tabObjection: 'Возражения',
    tabMine: 'Мои скрипты',
    livePreviewTitle: 'Живой предпросмотр переменных',
    livePreviewSample: 'Автосервис «Апекс» · Москва · ★ 4.9 · 142 отзыва',
    modeTags: 'С тегами [Компания]',
    modePreview: 'Живой пример',
    copyBtn: 'Скопировать',
    copiedBtn: 'Скопировано',
    useInSearchBtn: 'Использовать в Поиске',
    deleteBtn: 'Удалить',
    emptyMineTitle: 'Пока нет своих скриптов',
    emptyMineDesc: 'Сохраните любой шаблон из библиотеки или создайте свой — он сразу появится в Поиске.',
    modalTitle: 'Новый личный скрипт',
    modalNameLabel: 'Название скрипта *',
    modalCategoryLabel: 'Раздел',
    modalBodyLabel: 'Текст сообщения *',
    modalSaveBtn: 'Сохранить скрипт',
    modalCancelBtn: 'Отмена',
  },
  documents: {
    title: 'Документы и шаблоны для сделок',
    subtitle: 'Готовые договоры, экспресс-брифы и структуры КП — заполните переменные и скачайте за минуту.',
    filterAll: 'Все',
    filterContracts: 'Договоры',
    filterBriefs: 'Брифы',
    filterProposals: 'Коммерческие предложения',
    openBtn: 'Открыть и заполнить',
    copyBtn: 'Копировать текст',
    copiedBtn: 'Скопировано',
    downloadBtn: 'Скачать .txt',
    variablesTitle: 'Подстановка данных',
    variablesDesc: 'Заполните поля ниже — они сразу подставятся в документ.',
    clearVarsBtn: 'Очистить поля',
    closeBtn: 'Закрыть',
  },
  chats: {
    sidebarTitle: 'Чаты',
    createGroupBtn: '+ Создать группу',
    searchPlaceholder: 'Поиск по @username или имени...',
    searchUsersHeading: 'Найти участника для личного чата',
    generalChatTitle: 'Общий чат комьюнити',
    generalChatSubtitle: 'Делитесь скриншотами, ссылками на проекты и опытом · клик по участнику открывает профиль',
    dmSectionTitle: 'Личные сообщения',
    groupsSectionTitle: 'Групповые чаты',
    liveBadge: 'Live',
    membersBtn: 'Участники',
    membersTitle: 'Участники',
    dmSubtitle: 'Личная переписка в VesperX',
    groupMembersCount: 'участников',
    emptyFeedTitle: 'Начните диалог',
    emptyFeedDesc: 'Напишите первое сообщение, прикрепите скриншот или поделитесь ссылкой на свой проект.',
    attachScreenshotBtn: 'Файл',
    attachProjectBtn: 'Проект',
    groupAvatarLabel: 'Аватар группы',
    groupAvatarHint: 'Можно загрузить фото или вставить через Ctrl + V',
    groupAvatarUploadBtn: 'Загрузить фото',
    groupAvatarRemoveBtn: 'Убрать',
    projectFormTitle: 'Прикрепить ссылку на проект',
    projectUrlPlaceholder: 'https://my-project.ru',
    projectTitlePlaceholder: 'Название (необязательно)',
    projectAddBtn: 'Добавить',
    composerPlaceholderGeneral: 'Написать в общий чат...',
    composerPlaceholderDm: 'Написать личное сообщение...',
    composerPlaceholderGroup: 'Написать в группу...',
    sendBtn: 'Отправить',
    backToList: 'К списку чатов',
    groupModalTitle: 'Создать групповой чат',
    groupModalSubtitle: 'Выберите участников из комьюнити и задайте название комнаты.',
    groupNameLabel: 'Название группы *',
    groupNamePlaceholder: 'Например: Дизайн и разработка сайтов',
    groupMembersLabel: 'Участники',
    groupCreateSubmit: 'Создать группу',
    groupCancel: 'Отмена',
    todayLabel: 'Сегодня',
    yesterdayLabel: 'Вчера',
    nicheLabel: 'Ниша',
    cityLabel: 'Город',
    writeTelegram: 'Написать в Telegram',
    noTelegram: 'Telegram не указан в профиле',
    portfolioBtn: 'Портфолио',
    writeDmFromCard: 'Написать в чате VesperX',
  },
  profileTabs: {
    deals: 'Сделки',
    favorites: 'Избранное',
    portfolio: 'Портфолио',
    analytics: 'Аналитика',
    calculator: 'Калькулятор цены',
    card: 'Визитка',
    billing: 'Тарифы',
    settings: 'Настройки',
    admin: 'Админ-панель',
  },
  profile: {
    newDealBtn: 'Новая сделка',
    kanbanMode: 'Канбан',
    listMode: 'Список',
    emptyDealsTitle: 'Пока нет активных сделок',
    emptyDealsDesc: 'Добавьте компанию из «Поиска» или создайте сделку вручную.',
    emptyFavoritesTitle: 'В избранном пока пусто',
    emptyFavoritesDesc: 'Сохраняйте перспективные компании сердечком в разделе «Поиск».',
    exportCsvBtn: 'Экспорт CSV',
    addPortfolioBtn: 'Добавить проект',
    emptyPortfolioTitle: 'Портфолио пока пустое',
    emptyPortfolioDesc: 'Завершите первую сделку или добавьте выполненный сайт, чтобы он появился в вашей визитке.',
    completeDealBtn: 'Подтвердить запуск',
    removeDealTitle: 'Удалить сделку',
    dealAmountLabel: 'Чек',
    dealReminderLabel: 'Напомнить',
  },
  analytics: {
    conversionTitle: 'Конверсия в закрытую сделку',
    avgCheckTitle: 'Средний чек',
    pipelineTitle: 'Потенциал активных сделок',
    monthlyGoalTitle: 'Цель на месяц',
    donePercent: 'выполнено',
    fromWord: 'из',
    goalInputLabel: 'Цель:',
    applyGoalBtn: 'Задать',
    funnelTitle: 'Распределение сделок по этапам',
    totalLabel: 'Всего',
  },
  calculator: {
    title: 'Калькулятор цены',
    subtitle: 'Редактируйте базовый чек под свой опыт — числа сохраняются автоматически.',
    modeStart: 'Старт',
    modeExperienced: 'Опытный',
    clientLabel: 'Клиент (необязательно — подставится в заголовок сметы)',
    clientPlaceholder: 'Например, название компании клиента',
    projectTypeStep: '1. Тип проекта',
    basePriceLabel: 'Базовая цена за',
    addonsStep: '2. Дополнительные модули',
    summaryLabel: 'Расчёт стоимости',
    summaryHeading: 'Расчёт проекта',
    totalPriceLabel: 'Итоговая стоимость',
    timelineLabel: 'Срок реализации',
    prepayLabel: 'Оплата 50 / 50',
    copyQuoteBtn: 'Скопировать расчёт для клиента',
    copiedQuoteBtn: 'Смета скопирована',
  },
  card: {
    previewDesc: 'Превью вашей публичной страницы-визитки для отправки клиентам в Telegram.',
    openCardBtn: 'Открыть визитку',
    copyLinkBtn: 'Скопировать ссылку на визитку',
    copiedLinkBtn: 'Ссылка скопирована',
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
      'Смена пароля защищена проверкой текущего пароля, историей из 5 последних паролей и интервалом 24 часа.',
    avatarUploadBtn: 'Загрузить аватар',
    bannerUploadBtn: 'Загрузить баннер',
    nameLabel: 'Имя и фамилия',
    usernameLabel: 'Никнейм (@username)',
    cityLabel: 'Город',
    roleLabel: 'Специализация',
    telegramLabel: 'Telegram (ссылка или @ник)',
    portfolioLabel: 'Ссылка на портфолио',
    bioLabel: 'О себе (отображается в карточке и визитке)',
    saveProfileBtn: 'Сохранить профиль и визитку',
    savingProfileBtn: 'Сохраняем...',
    savedProfileBtn: 'Сохранено в облаке',
    defaultCityLabel: 'Город по умолчанию в Поиске',
    defaultNicheLabel: 'Ниша по умолчанию в Поиске',
    languageLabel: 'Язык интерфейса',
    saveWorkBtn: 'Сохранить параметры работы',
    savingWorkBtn: 'Сохраняем...',
    savedWorkBtn: 'Параметры сохранены',
    currentPasswordLabel: 'Текущий пароль',
    currentPasswordPlaceholder: 'Введите текущий пароль',
    newPasswordLabel: 'Новый пароль',
    newPasswordPlaceholder: 'Мин. 8 символов, 1 буква и 1 цифра',
    confirmPasswordLabel: 'Повторите новый пароль',
    confirmPasswordPlaceholder: 'Повторите новый пароль',
    passwordRulesHint: 'Минимум 8 символов, хотя бы 1 буква и 1 цифра. Не должен повторять последние 5 паролей. Повторная смена возможна раз в 24 часа.',
    passwordCooldownNotice: 'Следующая смена пароля будет доступна через',
    updatePasswordBtn: 'Обновить пароль',
    updatingPasswordBtn: 'Обновляем...',
    updatedPasswordBtn: 'Пароль обновлён',
    resetViaEmailTitle: 'Подтверждение через email',
    resetViaEmailDesc: 'Отправим на вашу почту ссылку для безопасной смены пароля.',
    sendResetLinkBtn: 'Отправить ссылку на email',
    sendingResetLinkBtn: 'Отправляем...',
    resetLinkSentBtn: 'Ссылка отправлена',
    signOutBtn: 'Выйти из аккаунта',
    previewHeading: 'Как ваш профиль видят другие',
  },
  admin: {
    title: 'Админ-панель VesperX',
    subtitle: 'Управление базой компаний, автопотоком, жалобами на сайты, обращениями и правами участников.',
    tabCompanies: 'Компании',
    tabAutoFlow: 'Автопоток 24/7',
    tabReports: 'Жалобы на сайты',
    tabTickets: 'Обращения',
    tabCases: 'Витрина кейсов',
    tabMembers: 'Участники',
  },
  auth: {
    heroHeadline: 'Пока другие продают парсеры по лицензии — VesperX открыт бесплатно',
    heroSubtitle:
      'База локального бизнеса РФ (Яндекс Карты и 2ГИС), фильтр «Без сайта», быстрый переход в Telegram / WhatsApp / MAX, CRM-канбан и комьюнити разработчиков',
    featFreeTitle: '0 ₽ Early Access',
    featFreeDesc: 'Поиск лидов, CRM-канбан, калькулятор цены и оформление профиля открыты без замков',
    featDirectTitle: 'Прямой контакт с ЛПР',
    featDirectDesc: 'Переход в мессенджеры и чаты в один клик прямо из карточки компании',
    featCommunityTitle: 'Realtime-комьюнити',
    featCommunityDesc: 'Общий чат комьюнити, личные сообщения, документы с шаблонами и реальные кейсы участников',
    tabRegister: 'Регистрация',
    tabLogin: 'Вход',
    continueGoogle: 'Продолжить через Google',
    continueTelegram: 'Продолжить через Telegram',
    orEmail: 'или через Email',
    nameLabel: 'Имя',
    namePlaceholder: 'Как к вам обращаться',
    emailLabel: 'Email',
    passwordLabel: 'Пароль',
    forgotPassword: 'Забыли пароль?',
    submitLogin: 'Войти',
    submitRegister: 'Создать аккаунт',
    resetTitle: 'Восстановление доступа',
    resetDesc: 'Введите Email от аккаунта — отправим ссылку для сброса пароля.',
    resetSendBtn: 'Отправить ссылку',
    resetCloseBtn: 'Закрыть',
  },
  recovery: {
    title: 'Установка нового пароля',
    subtitle: 'Минимум 8 символов, хотя бы 1 буква и 1 цифра',
    newPasswordLabel: 'Новый пароль',
    newPasswordPlaceholder: 'Мин. 8 символов, 1 буква и 1 цифра',
    confirmPasswordLabel: 'Повторите пароль',
    confirmPasswordPlaceholder: 'Введите пароль ещё раз',
    strengthLabel: 'Надёжность пароля',
    mismatchError: 'Пароли не совпадают',
    saveBtn: 'Сохранить новый пароль',
    savingBtn: 'Сохраняем...',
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
    cookieSettings: 'Cookie settings',
    telegramWrite: 'Message on Telegram',
    goHomeTitle: 'Return to Search home screen',
  },
  cookie: {
    ariaLabel: 'Cookie usage notice',
    message: 'We use cookies to keep the service working reliably.',
    privacyLink: 'Privacy Policy',
    acceptBtn: 'Accept',
  },
  topbar: {
    notificationsTitle: 'Notifications',
    notificationsBtnAria: 'Notifications & releases center',
    markAllRead: 'Mark all as read',
    tabEvents: 'Events & deals',
    tabReleases: 'Platform updates',
    openDealsLink: 'Open «My Deals»',
    ideaBugBtn: 'Suggest an idea or report a bug',
    ticketTitle: 'Idea or bug report',
    ticketSubtitle: 'Your request goes directly to the VesperX team inbox.',
    ticketTypeLabel: 'Request type',
    ticketCatBug: 'Bug / issue',
    ticketCatIdea: 'Idea',
    ticketCatQuestion: 'Question',
    ticketSubjectLabel: 'Subject *',
    ticketSubjectPlaceholder: 'For example: company map link does not open',
    ticketDetailsLabel: 'Details *',
    ticketDetailsPlaceholder: 'Describe what happened or what feature you want to see...',
    ticketCancel: 'Cancel',
    ticketSending: 'Sending...',
    ticketSubmit: 'Send request',
    ticketSentToast: 'Request sent to the VesperX team',
    eventOverdue: 'Overdue reminder',
    eventToday: 'Reminder for today',
    eventAttention: 'Deal needs attention',
    eventDbLabel: 'Companies database',
    eventDbTitle: 'Cloud company directory is up to date',
    eventDbDescWithCount: 'There are currently {count} companies in the directory. Enable «No website only» to spot hot leads immediately.',
    eventDbDescFallback: 'Open the Search catalog and enable «No website only» to filter qualified leads.',
    eventStartLabel: 'Quick start',
    eventStartTitle: 'Welcome to VesperX — choose a niche in Search',
    eventStartDesc: 'Pick a city and niche, tailor your outreach pitch in the offer generator, and add the client to My Deals.',
    todayLabel: 'Today',
    actualLabel: 'Live',
    startLabel: 'Start',
  },
  search: {
    searchPlaceholder: 'Search by company name, address, or niche...',
    clearSearchAria: 'Clear search',
    filtersBtn: 'Filters',
    addLeadBtn: 'Add lead',
    resetBtn: 'Reset',
    resetPopoverBtn: 'Reset filters',
    allCitiesLabel: 'All cities',
    foundLeadsSuffix: 'leads',
    siteStatusHeading: 'Website status',
    onlyNoSite: 'No website only',
    onlyBrokenSite: 'Broken website',
    channelsHeading: 'Contact channels',
    onlyTelegram: 'Has Telegram',
    onlyWhatsapp: 'Has WhatsApp',
    onlyMobile: 'Has mobile (+7 9...)',
    ratingHeading: 'Rating & reviews',
    ratingAny: 'Any',
    reviews50Plus: '50+ reviews',
    openOnMap: 'Open on map',
    yandexMaps: 'Yandex Maps',
    twoGis: '2GIS',
    reportSiteBtn: 'Report website (+3 reveals)',
    reportSitePlaceholder: 'https://example.com',
    reportSiteSubmit: 'Submit',
    reportSiteCancel: 'Cancel',
    whyNeedsSiteTitle: 'Why this business needs a website',
    whyNeedsSiteSubtitle: 'Card insight & outreach talking point',
    offerGeneratorTitle: 'First message generator',
    offerGeneratorSubtitle: '6 tailored outreach styles — edit freely before sending',
    allSixVariantsBtn: 'All 6 styles',
    hideSixVariantsBtn: 'Hide styles',
    regenerateBtn: 'Another draft',
    copyOfferBtn: 'Copy message',
    copiedLabel: 'Copied',
    copyAllBtn: 'Copy',
    addToDealsBtn: 'Add to deals',
    inDealsBtn: 'In deals',
    updateOfferInDealsBtn: 'Update deal pitch',
    writeTelegram: 'Message on Telegram',
    writeWhatsapp: 'Message on WhatsApp',
    callBtn: 'Call',
    revealContactBtn: 'Reveal contact',
    copyPhoneBtn: 'Copy phone',
    quotaRemaining: 'Reveals left today',
    quotaUnlimited: 'Unlimited reveals',
    emptyTitle: 'No companies match your filters',
    emptyDesc: 'Try clearing filters or selecting a different city and niche.',
    refreshBtn: 'Refresh',
    refreshingBtn: 'Refreshing...',
    prevPage: 'Previous',
    nextPage: 'Next',
    showingRange: 'Showing',
    ofWord: 'of',
    companiesWord: 'companies',
    reviewsWord: 'reviews',
    noReviews: 'No reviews',
    inWorkCount: 'in progress',
    addLeadModalTitle: 'Add company to directory',
    addLeadModalDesc: 'Submit a local business without a website to earn bonus contact reveals.',
    addLeadName: 'Company name *',
    addLeadCity: 'City *',
    addLeadNiche: 'Niche',
    addLeadSphere: 'Specific category',
    addLeadPhone: 'Phone',
    addLeadTelegram: 'Telegram (@username or phone)',
    addLeadWhatsapp: 'WhatsApp',
    addLeadMapUrl: 'Yandex Maps or 2GIS link',
    addLeadSubmit: 'Submit company',
    addLeadCancel: 'Cancel',
  },
  scripts: {
    title: 'Scripts & Objection Handling',
    subtitle: 'Concise, natural outreach templates for Telegram & WhatsApp with automatic company variables.',
    addCustomBtn: 'Add custom script',
    tabAll: 'All',
    tabOutreach: 'First message',
    tabObjection: 'Objections',
    tabMine: 'My scripts',
    livePreviewTitle: 'Live variable preview',
    livePreviewSample: 'Apex Auto Service · Moscow · ★ 4.9 · 142 reviews',
    modeTags: 'Variable tags [Company]',
    modePreview: 'Live preview',
    copyBtn: 'Copy',
    copiedBtn: 'Copied',
    useInSearchBtn: 'Use in Search',
    deleteBtn: 'Delete',
    emptyMineTitle: 'No personal scripts yet',
    emptyMineDesc: 'Save any template from the library or write your own — it will appear in Search immediately.',
    modalTitle: 'New personal script',
    modalNameLabel: 'Script title *',
    modalCategoryLabel: 'Category',
    modalBodyLabel: 'Message text *',
    modalSaveBtn: 'Save script',
    modalCancelBtn: 'Cancel',
  },
  documents: {
    title: 'Deal Documents & Templates',
    subtitle: 'Ready-to-use contracts, quick client briefs, and proposal outlines — fill placeholders and download in seconds.',
    filterAll: 'All',
    filterContracts: 'Contracts',
    filterBriefs: 'Briefs',
    filterProposals: 'Proposals',
    openBtn: 'Open & fill',
    copyBtn: 'Copy text',
    copiedBtn: 'Copied',
    downloadBtn: 'Download .txt',
    variablesTitle: 'Fill variables',
    variablesDesc: 'Fill in the fields below to substitute them across the document.',
    clearVarsBtn: 'Clear fields',
    closeBtn: 'Close',
  },
  chats: {
    sidebarTitle: 'Chats',
    createGroupBtn: '+ Create group',
    searchPlaceholder: 'Search @username or name...',
    searchUsersHeading: 'Start a direct message',
    generalChatTitle: 'Community General Chat',
    generalChatSubtitle: 'Share screenshots, live project links, and feedback · click any member to view their profile',
    dmSectionTitle: 'Direct Messages',
    groupsSectionTitle: 'Group Chats',
    liveBadge: 'Live',
    membersBtn: 'Members',
    membersTitle: 'Members',
    dmSubtitle: 'Direct conversation in VesperX',
    groupMembersCount: 'members',
    emptyFeedTitle: 'Start the conversation',
    emptyFeedDesc: 'Send the first message, attach a screenshot, or share a project link.',
    attachScreenshotBtn: 'File',
    attachProjectBtn: 'Project',
    groupAvatarLabel: 'Group avatar',
    groupAvatarHint: 'Upload a photo or paste with Ctrl + V',
    groupAvatarUploadBtn: 'Upload photo',
    groupAvatarRemoveBtn: 'Remove',
    projectFormTitle: 'Attach project link',
    projectUrlPlaceholder: 'https://my-project.com',
    projectTitlePlaceholder: 'Title (optional)',
    projectAddBtn: 'Attach',
    composerPlaceholderGeneral: 'Message community chat...',
    composerPlaceholderDm: 'Write a direct message...',
    composerPlaceholderGroup: 'Message group...',
    sendBtn: 'Send',
    backToList: 'All chats',
    groupModalTitle: 'Create group chat',
    groupModalSubtitle: 'Pick community members and name your chat room.',
    groupNameLabel: 'Group name *',
    groupNamePlaceholder: 'e.g. Web Design & Dev Crew',
    groupMembersLabel: 'Participants',
    groupCreateSubmit: 'Create group',
    groupCancel: 'Cancel',
    todayLabel: 'Today',
    yesterdayLabel: 'Yesterday',
    nicheLabel: 'Niche',
    cityLabel: 'City',
    writeTelegram: 'Message on Telegram',
    noTelegram: 'No Telegram handle in profile',
    portfolioBtn: 'Portfolio',
    writeDmFromCard: 'Message in VesperX',
  },
  profileTabs: {
    deals: 'Deals',
    favorites: 'Favorites',
    portfolio: 'Portfolio',
    analytics: 'Analytics',
    calculator: 'Price Calculator',
    card: 'Business Card',
    billing: 'Billing & Plans',
    settings: 'Settings',
    admin: 'Admin Panel',
  },
  profile: {
    newDealBtn: 'New deal',
    kanbanMode: 'Kanban',
    listMode: 'List',
    emptyDealsTitle: 'No active deals yet',
    emptyDealsDesc: 'Add a company from Search or create a deal manually.',
    emptyFavoritesTitle: 'Favorites list is empty',
    emptyFavoritesDesc: 'Bookmark promising businesses with the heart icon in Search.',
    exportCsvBtn: 'Export CSV',
    addPortfolioBtn: 'Add project',
    emptyPortfolioTitle: 'Portfolio is empty',
    emptyPortfolioDesc: 'Complete your first deal or add a launched website to showcase it on your card.',
    completeDealBtn: 'Verify launch',
    removeDealTitle: 'Remove deal',
    dealAmountLabel: 'Amount',
    dealReminderLabel: 'Reminder',
  },
  analytics: {
    conversionTitle: 'Closed-deal conversion',
    avgCheckTitle: 'Average deal size',
    pipelineTitle: 'Active pipeline value',
    monthlyGoalTitle: 'Monthly goal',
    donePercent: 'completed',
    fromWord: 'of',
    goalInputLabel: 'Goal:',
    applyGoalBtn: 'Set',
    funnelTitle: 'Deals by stage',
    totalLabel: 'Total',
  },
  calculator: {
    title: 'Price Calculator',
    subtitle: 'Adjust the base estimate for your experience level — settings auto-save locally.',
    modeStart: 'Starter',
    modeExperienced: 'Pro',
    clientLabel: 'Client (optional — inserted into quote heading)',
    clientPlaceholder: 'e.g. Client company name',
    projectTypeStep: '1. Project format',
    basePriceLabel: 'Base price for',
    addonsStep: '2. Optional add-ons',
    summaryLabel: 'Quote breakdown',
    summaryHeading: 'Project estimate',
    totalPriceLabel: 'Total price',
    timelineLabel: 'Estimated delivery',
    prepayLabel: '50 / 50 milestone',
    copyQuoteBtn: 'Copy estimate for client',
    copiedQuoteBtn: 'Estimate copied',
  },
  card: {
    previewDesc: 'Preview of your public business card ready to share with clients in Telegram.',
    openCardBtn: 'Open card',
    copyLinkBtn: 'Copy card link',
    copiedLinkBtn: 'Link copied',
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
      'Password updates require your current password, cannot reuse the last 5 passwords, and have a 24-hour cooldown.',
    avatarUploadBtn: 'Upload avatar',
    bannerUploadBtn: 'Upload banner',
    nameLabel: 'Full name',
    usernameLabel: 'Username (@handle)',
    cityLabel: 'City',
    roleLabel: 'Specialization',
    telegramLabel: 'Telegram (link or @handle)',
    portfolioLabel: 'Portfolio URL',
    bioLabel: 'About (shown on card & profile)',
    saveProfileBtn: 'Save profile & card',
    savingProfileBtn: 'Saving...',
    savedProfileBtn: 'Saved to cloud',
    defaultCityLabel: 'Default Search City',
    defaultNicheLabel: 'Default Search Niche',
    languageLabel: 'Interface Language',
    saveWorkBtn: 'Save preferences',
    savingWorkBtn: 'Saving...',
    savedWorkBtn: 'Preferences saved',
    currentPasswordLabel: 'Current password',
    currentPasswordPlaceholder: 'Enter current password',
    newPasswordLabel: 'New password',
    newPasswordPlaceholder: 'Min. 8 chars, 1 letter & 1 digit',
    confirmPasswordLabel: 'Confirm new password',
    confirmPasswordPlaceholder: 'Repeat new password',
    passwordRulesHint: 'Minimum 8 characters, at least 1 letter and 1 digit. Cannot match any of your last 5 passwords. Available once every 24 hours.',
    passwordCooldownNotice: 'Next password change available in',
    updatePasswordBtn: 'Update password',
    updatingPasswordBtn: 'Updating...',
    updatedPasswordBtn: 'Password updated',
    resetViaEmailTitle: 'Email confirmation',
    resetViaEmailDesc: 'We will send a secure password-change link to your email.',
    sendResetLinkBtn: 'Send link to email',
    sendingResetLinkBtn: 'Sending...',
    resetLinkSentBtn: 'Link sent',
    signOutBtn: 'Sign out of account',
    previewHeading: 'How others see your profile',
  },
  admin: {
    title: 'VesperX Admin Panel',
    subtitle: 'Manage companies database, AutoFlow 24/7, website reports, support tickets, and member roles.',
    tabCompanies: 'Companies',
    tabAutoFlow: 'AutoFlow 24/7',
    tabReports: 'Site Reports',
    tabTickets: 'Support Tickets',
    tabCases: 'Showcase',
    tabMembers: 'Members',
  },
  auth: {
    heroHeadline: 'While others sell paid lead scrapers — VesperX is open for free',
    heroSubtitle:
      'Local business directory (Yandex Maps & 2GIS), «No website» filter, one-click Telegram / WhatsApp / MAX outreach, CRM Kanban, and a builders community',
    featFreeTitle: '0 ₽ Early Access',
    featFreeDesc: 'Lead discovery, CRM Kanban, price calculator, and public card unlocked without paywalls',
    featDirectTitle: 'Direct owner contact',
    featDirectDesc: 'Open messengers and direct chats in one click straight from each company card',
    featCommunityTitle: 'Realtime community',
    featCommunityDesc: 'General & direct chats, deal document templates, and verified member showcases',
    tabRegister: 'Sign up',
    tabLogin: 'Sign in',
    continueGoogle: 'Continue with Google',
    continueTelegram: 'Continue with Telegram',
    orEmail: 'or via Email',
    nameLabel: 'Name',
    namePlaceholder: 'Your display name',
    emailLabel: 'Email',
    passwordLabel: 'Password',
    forgotPassword: 'Forgot password?',
    submitLogin: 'Sign in',
    submitRegister: 'Create account',
    resetTitle: 'Reset password',
    resetDesc: 'Enter your account email and we will send you a password reset link.',
    resetSendBtn: 'Send reset link',
    resetCloseBtn: 'Close',
  },
  recovery: {
    title: 'Set a new password',
    subtitle: 'At least 8 characters, including 1 letter and 1 digit',
    newPasswordLabel: 'New password',
    newPasswordPlaceholder: 'Min. 8 chars, 1 letter & 1 digit',
    confirmPasswordLabel: 'Repeat password',
    confirmPasswordPlaceholder: 'Enter password again',
    strengthLabel: 'Password strength',
    mismatchError: 'Passwords do not match',
    saveBtn: 'Save new password',
    savingBtn: 'Saving...',
  },
};

const NICHE_LABELS_EN: Record<NicheFilterId, string> = {
  all: 'All niches',
  auto: 'Auto & Detailing',
  repair: 'Repair & Construction',
  medical: 'Medical & Clinics',
  beauty: 'Beauty & Salons',
  food: 'Cafes & Delivery',
  b2b: 'B2B Services',
};

const NICHE_LABELS_RU: Record<NicheFilterId, string> = {
  all: 'Все ниши',
  auto: 'Авто и детейлинг',
  repair: 'Ремонт и стройка',
  medical: 'Медицина и клиники',
  beauty: 'Бьюти и салоны',
  food: 'Кафе и доставка',
  b2b: 'Услуги для бизнеса',
};

const CITY_LABELS_EN: Record<string, string> = {
  'Все города': 'All cities',
  'Все 8 городов': 'All 8 cities',
  Москва: 'Moscow',
  'Санкт-Петербург': 'Saint Petersburg',
  Екатеринбург: 'Yekaterinburg',
  Казань: 'Kazan',
  Новосибирск: 'Novosibirsk',
  Краснодар: 'Krasnodar',
  'Нижний Новгород': 'Nizhny Novgorod',
  Самара: 'Samara',
};

const STATUS_LABELS_EN: Record<SiteStatus, string> = {
  no_site: 'No website',
  broken_site: 'Broken site',
  weak_site: 'Weak site',
  running_ads: 'Running ads',
  has_site: 'Has website',
};

const STATUS_LABELS_RU: Record<SiteStatus, string> = {
  no_site: 'Нет сайта',
  broken_site: 'Сайт не работает',
  weak_site: 'Слабый сайт',
  running_ads: 'Льёт трафик',
  has_site: 'Есть сайт',
};

const DEAL_STAGE_EN: Record<DealStage, string> = {
  new: 'New',
  contacted: 'Contacted',
  negotiation: 'Negotiation',
  in_progress: 'In progress',
  completed: 'Completed',
};

const DEAL_STAGE_RU: Record<DealStage, string> = {
  new: 'Новые',
  contacted: 'Написал',
  negotiation: 'Переговоры',
  in_progress: 'В работе',
  completed: 'Сдано',
};

const OFFER_STYLE_EN: Record<OfferAgentStyle, { label: string; hint: string }> = {
  short_question: {
    label: 'Quick question',
    hint: 'Short conversation starter without a wall of text',
  },
  lost_leads: {
    label: 'Missed leads',
    hint: 'Why potential buyers leave for competitors',
  },
  card_audit: {
    label: 'Card audit',
    hint: 'Strengths on Maps and key conversion gap',
  },
  competitor_gap: {
    label: 'Outrank rivals',
    hint: 'How to beat nearby listings in local search',
  },
  mobile_trust: {
    label: 'Mobile traffic',
    hint: 'Clear pricing and instant booking on phones',
  },
  quick_concept: {
    label: 'Quick concept',
    hint: 'Free hero-screen mockup with zero brief needed',
  },
};

export function getUiCopy(lang?: AppLanguage | string): UiCopy {
  return lang === 'en' ? EN_COPY : RU_COPY;
}

export function getNicheLabel(nicheId: NicheFilterId, lang?: AppLanguage): string {
  if (lang === 'en') {
    return NICHE_LABELS_EN[nicheId] ?? NICHE_LABELS_EN.all;
  }
  return NICHE_LABELS_RU[nicheId] ?? NICHE_LABELS_RU.all;
}

export function getCityLabel(city: string, lang?: AppLanguage): string {
  if (lang === 'en') {
    return CITY_LABELS_EN[city] ?? city;
  }
  return city;
}

export function getSiteStatusLabel(status: SiteStatus, lang?: AppLanguage): string {
  return lang === 'en' ? STATUS_LABELS_EN[status] : STATUS_LABELS_RU[status];
}

export function getDealStageLabel(stage: DealStage, lang?: AppLanguage): string {
  return lang === 'en' ? DEAL_STAGE_EN[stage] : DEAL_STAGE_RU[stage];
}

export function getOfferStyleCopy(
  styleId: OfferAgentStyle,
  fallbackLabel: string,
  fallbackHint: string,
  lang?: AppLanguage
): { label: string; hint: string } {
  if (lang === 'en') {
    return OFFER_STYLE_EN[styleId] ?? { label: fallbackLabel, hint: fallbackHint };
  }
  return { label: fallbackLabel, hint: fallbackHint };
}
