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

export function fillScriptTemplate(
  body: string,
  business: Business,
  profile: UserProfile
): string {
  const sender = profile.name.trim().split(/\s+/)[0] || profile.username || 'разработчик';
  const location = business.district ? `${business.city} (${business.district})` : business.city;
  return body
    .replace(/\[Компания\]/gi, business.name)
    .replace(/\[Город\]/gi, location)
    .replace(/\[4\.9\]/gi, business.rating.toFixed(1))
    .replace(/\[Рейтинг\]/gi, business.rating.toFixed(1))
    .replace(/\[200\+\]/gi, `${business.reviewCount}`)
    .replace(/\[Отзывы\]/gi, `${business.reviewCount}`)
    .replace(/\[Ниша\]/gi, business.nicheLabel)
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

  return `Здравствуйте! Наткнулся на «${business.name}» в ${location} — сразу зацепили живые отзывы (${business.reviewCount} оценок и рейтинг ${business.rating.toFixed(1)}). Чувствуется, что вы сильно вкладываетесь в качество сервиса.\n\nЯ ${sender}, ${role}.${portfolioLine} У меня появилась пара аккуратных идей, как через ${business.recommendedFormat.toLowerCase()} привести к вам ещё больше клиентов из поиска без лишней нагрузки на администратора. Если не против, поделюсь коротким тезисом прямо здесь — без звонков и навязывания.`;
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
    title: 'Первый заход: нет сайта, сильные Карты',
    trigger: 'Для компаний с рейтингом 4.8+ и 100+ отзывов',
    body: 'Здравствуйте! Видел «[Компания]» в [Город] — сильный рейтинг [4.9] и [200+] отзывов, но своего сайта пока нет. Часть клиентов, которые ищут услугу в Яндексе вечером, уходят к конкурентам с готовым прайсом. Могу за пару дней собрать бесплатный прототип первого экрана под ваш бизнес, чтобы вы увидели подачу вживую. Подскажите, куда отправить превью?',
  },
  {
    id: 'outreach-ads',
    category: 'outreach',
    title: 'Первый заход: льют рекламу в Директ',
    trigger: 'Когда бизнес уже тратит бюджет на клики',
    body: 'Добрый день! Увидел рекламу «[Компания]» в поиске по [Город] и зашёл с телефона на сайт. Вы привлекаете тёплый трафик, но на первом экране сложно быстро рассчитать цену и оставить заявку — из-за этого часть кликов сгорает. Могу записать короткий 2-минутный разбор с 3 конкретными правками, которые поднимут конверсию. Отправить сюда?',
  },
  {
    id: 'outreach-broken',
    category: 'outreach',
    title: 'Первый заход: сайт не открывается или сломан SSL',
    trigger: 'Самый быстрый отклик от владельца',
    body: 'Здравствуйте! Зашёл на карточку «[Компания]» на Яндекс Картах, перешёл по ссылке на сайт — а на телефоне сейчас выдаёт ошибку безопасности. Решил предупредить, потому что вы теряете часть клиентов прямо на входе. Я веб-разработчик: могу оперативно перенести и обновить сайт на чистой современной базе за 7–10 дней. Актуально обсудить?',
  },
  {
    id: 'obj-expensive',
    category: 'objection',
    title: '«Дорого, нам предлагали за 25 тысяч»',
    trigger: 'Возражение по цене',
    body: 'Понимаю вас — шаблон за 25 тысяч действительно можно собрать за вечер. Разница в том, что дешёвый сайт просто «висит для галочки», а наша задача — чтобы он окупался заявками с поиска и рекламы. При вашем среднем чеке достаточно 2–3 новых клиентов с сайта, чтобы он полностью вернул вложения. Если важно стартовать мягче, можем начать с одного сильного лендинга под самую маржинальную услугу.',
  },
  {
    id: 'obj-socials',
    category: 'objection',
    title: '«У нас есть Telegram / VK / Карты, сайт не нужен»',
    trigger: 'Возражение про соцсети',
    body: 'Соцсети и Карты отлично работают на тёплую аудиторию, и их точно нужно сохранять. Сайт закрывает другую задачу — забирает тех, кто ищет услугу прямо сейчас в Яндексе и сравнивает 3–4 компании по прайсу и примерам работ. Плюс сайт становится удобной точкой, куда можно вести рекламу и закрывать человека сразу в ваш Telegram, WhatsApp или MAX.',
  },
  {
    id: 'obj-think',
    category: 'objection',
    title: '«Спасибо, мы подумаем»',
    trigger: 'Вежливый уход в паузу',
    body: 'Конечно, решение должно быть взвешенным. Чтобы было проще ориентироваться, подскажите: сейчас сомнение больше по срокам, бюджету или пока просто не в приоритете? Могу прислать короткую структуру будущего сайта на 1 страницу — посмотрите в удобное время, и без давления вернёмся к вопросу через неделю.',
  },
  {
    id: 'obj-busy',
    category: 'objection',
    title: '«Сейчас завал, не до сайта и текстов»',
    trigger: 'Возражение про нехватку времени',
    body: 'От вас почти не потребуется времени — я сам соберу фактуру из ваших отзывов, Карт и прайса, проведу одно 20-минутное интервью голосом и подготовлю тексты с прототипом. Вы просто посмотрите готовый вариант с телефона и дадите правки. Так сайт запустится параллельно вашей основной работе.',
  },
];

export const VESPER_NEWS: NewsItem[] = [
  {
    id: 'news-vesperx-open',
    dateLabel: 'Early Access',
    tag: 'VesperX',
    title: 'VesperX открыт на 100% бесплатно для всех участников',
    description:
      'Поиск по базе РФ с фильтром «Без сайта», CRM-канбан с датами напоминаний, групповые чаты и загрузка GIF-аватаров и баннеров доступны без ограничений.',
  },
  {
    id: 'news-scripts-community',
    dateLabel: 'Сообщество',
    tag: 'Скрипты',
    title: 'Раздел скриптов от участников и автоподстановка данных',
    description:
      'Публикуйте свои рабочие связки со скриншотами переписок и мгновенно подставляйте название компании и город прямо в карточке поиска.',
  },
];

