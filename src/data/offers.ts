import { AccountRole, Business, NewsItem, OfferTone, UserProfile } from '../types';

export interface ProfileBadgeMeta {
  id: string;
  label: string;
  description: string;
  accent: string;
}

export const PROFILE_BADGES: ProfileBadgeMeta[] = [
  {
    id: 'early_access',
    label: 'Early Access',
    description: 'Ранний участник открытого доступа VesperX',
    accent: 'bg-white/[0.08] text-white border-white/[0.2]',
  },
  {
    id: 'first_deal',
    label: 'Первая сделка',
    description: 'Закрыл первый проект через платформу',
    accent: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  },
  {
    id: 'verified',
    label: 'Верифицирован',
    description: 'Подтверждённый специалист сообщества',
    accent: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  },
  {
    id: 'top_dev',
    label: 'Топ-разработчик',
    description: 'Высокий уровень сдачи проектов и кейсов',
    accent: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  },
  {
    id: 'ui_designer',
    label: 'Дизайнер',
    description: 'Сильная экспертиза в UI/UX и веб-дизайне',
    accent: 'bg-white/[0.1] text-neutral-100 border-white/[0.24]',
  },
  {
    id: 'partner',
    label: 'Партнёр VesperX',
    description: 'Официальный партнёр и амбассадор VesperX',
    accent: 'bg-white text-black border-white',
  },
];

export const ACCOUNT_ROLE_LABELS: Record<AccountRole, string> = {
  member: 'Участник',
  moderator: 'Модератор',
  curator: 'Куратор',
  admin: 'Админ',
};

export const SCRIPT_VARIABLES = [
  '[Компания]',
  '[Город]',
  '[Ниша]',
  '[Рейтинг]',
  '[Отзывы]',
] as const;

export const PREVIEW_EXAMPLE_VALUES = {
  company: 'Автосервис «Апекс»',
  city: 'Москва',
  niche: 'Автосервис',
  rating: '4.9',
  reviews: '142',
} as const;

export function fillScriptPreview(body: string): string {
  return body
    .replace(/\[Компания\]/gi, PREVIEW_EXAMPLE_VALUES.company)
    .replace(/\[Город\]/gi, PREVIEW_EXAMPLE_VALUES.city)
    .replace(/\[Ниша\]/gi, PREVIEW_EXAMPLE_VALUES.niche)
    .replace(/\[Рейтинг\]/gi, PREVIEW_EXAMPLE_VALUES.rating)
    .replace(/\[4\.9\]/gi, PREVIEW_EXAMPLE_VALUES.rating)
    .replace(/\[Отзывы\]/gi, PREVIEW_EXAMPLE_VALUES.reviews)
    .replace(/\[200\+\]/gi, PREVIEW_EXAMPLE_VALUES.reviews);
}

export function fillScriptTemplate(
  body: string,
  business: Business,
  profile: UserProfile
): string {
  const sender = profile.name.trim().split(/\s+/)[0] || profile.username || 'разработчик';
  const ratingStr = business.rating > 0 ? business.rating.toFixed(1) : '5.0';
  return body
    .replace(/\[Компания\]/gi, business.name)
    .replace(/\[Город\]/gi, business.city)
    .replace(/\[Ниша\]/gi, business.nicheLabel)
    .replace(/\[Рейтинг\]/gi, ratingStr)
    .replace(/\[4\.9\]/gi, ratingStr)
    .replace(/\[Отзывы\]/gi, `${business.reviewCount}`)
    .replace(/\[200\+\]/gi, `${business.reviewCount}`)
    .replace(/\[Имя\]/gi, sender);
}

export function generateInstantOffer(
  business: Business,
  tone: OfferTone,
  profile: UserProfile
): string {
  const sender = profile.name.trim().split(/\s+/)[0] || profile.username || 'Меня зовут';
  const role = profile.senderRole.trim() || 'веб-дизайнер и разработчик';
  const portfolio = profile.portfolioUrl.trim();
  const location = business.district ? `${business.city} (${business.district})` : business.city;
  const portfolioLine = portfolio ? ` Примеры моих работ: ${portfolio}.` : '';

  if (tone === 'short') {
    if (business.status === 'no_site') {
      return `Добрый день! Видел «${business.name}» в ${business.city} — отличный рейтинг ${business.rating.toFixed(1)} и ${business.reviewCount} отзывов, но нет своего сайта. Я ${sender}, делаю ${business.recommendedFormat.toLowerCase()}. Могу бесплатно набросать концепт первого экрана под вас — подскажите, куда лучше отправить?`;
    }
    if (business.status === 'running_ads') {
      return `Здравствуйте! Увидел рекламу «${business.name}» в ${business.city} и посмотрел сайт (${business.currentUrl}). Вы платите за трафик, но на мобильном теряется часть заявок. Я ${sender}, ${role} — могу прислать короткий разбор 3 точек роста конверсии. Актуально?`;
    }
    return `Добрый день! Пишу по «${business.name}» (${business.city}). Сильные отзывы (${business.rating.toFixed(1)} ★), но текущий сайт сейчас проигрывает уровню сервиса. Я ${sender}, специализируюсь на ${business.recommendedFormat.toLowerCase()}. Подскажите, планируете обновление в ближайший месяц?`;
  }

  if (tone === 'expert') {
    if (business.status === 'no_site') {
      return `Здравствуйте! Изучил карточку «${business.name}» в ${location}: ${business.reviewCount} отзывов и рейтинг ${business.rating.toFixed(1)} — очень сильное доверие, но из-за отсутствия сайта часть горячего спроса в Яндексе уходит к конкурентам с прайсом и записью.\n\nМеня зовут ${sender}, я ${role}.${portfolioLine} Для «${business.name}» оптимально сработает ${business.recommendedFormat.toLowerCase()} — могу за 48 часов показать интерактивный прототип первого экрана и ориентир по срокам. Кому лучше направить?`;
    }
    if (business.status === 'running_ads') {
      return `Добрый день! Проанализировал связку рекламы и сайта «${business.name}» (${business.currentUrl}) в ${business.city}. Трафик из Директа целевой, но посадочная страница замедляет путь до заявки и завышает цену лида.\n\nЯ ${sender}, ${role}.${portfolioLine} Могу записать 2-минутный разбор, как пересобрать первый экран и форму под «${business.name}», чтобы получать больше обращений с того же рекламного бюджета. Отправить сюда?`;
    }
    return `Здравствуйте! Посмотрел «${business.name}» в ${location} — отличная репутация (${business.rating.toFixed(1)} ★, ${business.reviewCount} отзывов), но сайт ${business.currentUrl ? `(${business.currentUrl}) ` : ''}сейчас не дотягивает до реального уровня компании и тормозит конверсию со смартфонов.\n\nЯ ${sender}, ${role}.${portfolioLine} Могу предложить формат «${business.recommendedFormat}» с быстрой записью в WhatsApp и Telegram. Если актуально обсудить обновление, скину пару релевантных кейсов.`;
  }

  return `Здравствуйте! Изучил профиль «${business.name}» в ${location} — сразу обращают на себя внимание живые отзывы (${business.reviewCount} оценок и рейтинг ${business.rating.toFixed(1)}). Чувствуется, что вы сильно вкладываетесь в качество сервиса.\n\nЯ ${sender}, ${role}.${portfolioLine} У меня появилась пара аккуратных идей, как через ${business.recommendedFormat.toLowerCase()} привести к вам ещё больше клиентов из поиска без лишней нагрузки на администратора. Если не против, поделюсь коротким тезисом прямо здесь — без звонков и навязывания.`;
}

export interface LibraryScript {
  id: string;
  category: 'outreach' | 'objection';
  title: string;
  trigger: string;
  body: string;
}

export const LIBRARY_SCRIPTS: LibraryScript[] = [
  {
    id: 'outreach-no-site',
    category: 'outreach',
    title: 'Короткий вопрос (без сайта, высокий рейтинг)',
    trigger: 'Без сайта · высокий рейтинг на картах',
    body: 'Добрый день! Нашёл [Компания] в [Город] на картах — у вас отличный рейтинг [Рейтинг] и [Отзывы] отзывов, но сайта нет. Подскажите, вы сейчас принимаете заявки только через карты и телефон, или планируете запускать сайт?',
  },
  {
    id: 'outreach-price',
    category: 'outreach',
    title: 'Заход через упаковку прайса',
    trigger: 'Без сайта · услуги с прайсом',
    body: 'Здравствуйте! Смотрел карточку [Компания] ([Ниша], [Город]). Видно, что клиенты вас хвалят, но без своего сайта людям сложнее сразу посмотреть цены и примеры работ. Актуально обсудить запуск простого сайта под приём заявок?',
  },
  {
    id: 'outreach-broken',
    category: 'outreach',
    title: 'Сломан сайт / ошибка SSL',
    trigger: 'Сайт не открывается с телефона',
    body: 'Добрый день! Зашёл в карточку [Компания] в [Город] — ссылка на сайт сейчас выдаёт ошибку безопасности и не открывается с телефона. Могу помочь быстро перезапустить сайт на современной базе за 5–7 дней, подсказать детали?',
  },
  {
    id: 'obj-socials',
    category: 'objection',
    title: 'У нас есть карты и соцсети, сайт не нужен',
    trigger: 'Возражение про карты и соцсети',
    body: 'Соцсети и карты отлично работают на тёплых клиентов, их точно нужно оставлять. Сайт закрывает другую задачу — забирает людей из поиска Яндекса, которые сравнивают цены и услуги, и сразу переводит их к вам в Telegram или WhatsApp.',
  },
  {
    id: 'obj-expensive',
    category: 'objection',
    title: 'Дорого, нам предлагали за 25 тысяч',
    trigger: 'Возражение по цене',
    body: 'Понимаю, простой шаблон действительно стоит дешевле, но он обычно висит без заявок. Здесь задача в другом — сделать структуру, которая при вашем среднем чеке окупится с первых 2–3 клиентов из поиска.',
  },
  {
    id: 'obj-busy',
    category: 'objection',
    title: 'Сейчас завал, не до текстов и сайта',
    trigger: 'Возражение про нехватку времени',
    body: 'От вас почти не потребуется времени — я сам возьму информацию из ваших отзывов, прайса и карточек на картах и соберу структуру. Вам останется только посмотреть готовый вариант с телефона и дать правки.',
  },
];

export const VESPER_NEWS: NewsItem[] = [
  {
    id: 'release-v1-4',
    version: 'v1.4',
    dateLabel: '15 дек 2026',
    tag: 'Платформа',
    title: 'Чат комьюнити, облачное портфолио и визитка VesperX ID',
    description:
      'Обновлён общий чат участников с быстрым просмотром профилей, загружены облачные кейсы на главную витрину и расширены настройки рабочего пространства.',
  },
  {
    id: 'release-v1-3',
    version: 'v1.3',
    dateLabel: '10 дек 2026',
    tag: 'VesperX',
    title: 'Раздел «Документы и шаблоны для сделок»',
    description:
      'Появились готовые шаблоны договора для самозанятых и ИП, экспресс-брифа в мессенджер, структуры КП и чек-листа перед сдачей сайта с выгрузкой в .txt.',
  },
  {
    id: 'release-v1-2',
    version: 'v1.2',
    dateLabel: '4 дек 2026',
    tag: 'База',
    title: 'Обновление базы и Оффер-агента',
    description:
      'Переработан каталог компаний в двухколоночном формате Split View и добавлены новые стили генерации первых сообщений под разный характер бизнеса.',
  },
  {
    id: 'release-v1-1',
    version: 'v1.1',
    dateLabel: '28 ноя 2026',
    tag: 'Скрипты',
    title: 'Скрипты и возражения с живым предпросмотром',
    description:
      'Добавлена мгновенная подстановка переменных [Компания], [Город] и [Рейтинг], сохранение личных скриптов и быстрый перенос в карточку поиска.',
  },
];


