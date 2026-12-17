import { Business, UserProfile } from '../types';

export type OfferAgentStyle =
  | 'short_question'
  | 'lost_leads'
  | 'card_audit'
  | 'competitor_gap'
  | 'mobile_trust'
  | 'quick_concept';

export interface OfferAgentStyleOption {
  id: OfferAgentStyle;
  label: string;
  hint: string;
}

export const OFFER_AGENT_STYLES: OfferAgentStyleOption[] = [
  { id: 'short_question', label: 'Короткий вопрос', hint: 'Быстрый старт диалога без длинного текста' },
  { id: 'lost_leads', label: 'Потеря заявок', hint: 'Почему часть клиентов уходит к конкурентам' },
  { id: 'card_audit', label: 'Аудит карточки', hint: 'Плюсы на картах и главная точка роста' },
  { id: 'competitor_gap', label: 'Отрыв от конкурентов', hint: 'Как обойти соседние компании в поиске' },
  { id: 'mobile_trust', label: 'Трафик с телефона', hint: 'Удобный прайс и запись со смартфона' },
  { id: 'quick_concept', label: 'Быстрый концепт', hint: 'Бесплатный макет 1-го экрана без ТЗ' },
];

export const CATALOG_CITIES = [
  'Все города',
  'Москва',
  'Санкт-Петербург',
  'Екатеринбург',
  'Казань',
  'Новосибирск',
  'Краснодар',
  'Нижний Новгород',
  'Самара',
] as const;

export type CatalogCityFilter = (typeof CATALOG_CITIES)[number];

export type NicheFilterId =
  | 'all'
  | 'auto'
  | 'repair'
  | 'medical'
  | 'beauty'
  | 'food'
  | 'b2b';

export interface NicheFilterOption {
  id: NicheFilterId;
  label: string;
  pattern?: RegExp;
}

export const CATALOG_NICHES: NicheFilterOption[] = [
  { id: 'all', label: 'Все ниши' },
  {
    id: 'auto',
    label: 'Авто и детейлинг',
    pattern:
      /(авто|детейлинг|сто\b|шиномонтаж|мойк|кузов|тюнинг|запчаст|мото|каршеринг|эвакуатор|auto|car|detailing)/i,
  },
  {
    id: 'repair',
    label: 'Ремонт и стройка',
    pattern:
      /(ремонт|строй|строител|отделк|окна|двери|кровл|сантех|электр|мебел|кухн|интерьер|фундамент|фасад|монтаж|кондиционер|вентиляц|клининг|бурен|ландшафт|design|build|repair)/i,
  },
  {
    id: 'medical',
    label: 'Медицина и клиники',
    pattern:
      /(стоматолог|медицин|клиник|медцентр|врач|здоров|ветеринар|ветклиник|лаборатор|анализ|остеопат|психолог|реабилитац|аптек|dental|clinic|med)/i,
  },
  {
    id: 'beauty',
    label: 'Бьюти и салоны',
    pattern:
      /(бьюти|салон|барбер|парикмах|маникюр|ногт|брови|ресниц|косметолог|эпиляц|массаж|спа\b|spa|beauty|barber|hair|визаж|студия красот)/i,
  },
  {
    id: 'food',
    label: 'Кафе и доставка',
    pattern:
      /(кафе|кофе|кофейн|ресторан|доставк|пицц|суши|ролл|пекарн|кондитер|бургер|бар\b|шашлык|гастро|общепит|еда|столов|кулинар|cafe|food|coffee|bakery)/i,
  },
  {
    id: 'b2b',
    label: 'Услуги для бизнеса',
    pattern:
      /(бизнес|юрист|юридич|адвокат|бухгалтер|аудит|консалтинг|налог|маркетинг|реклам|типограф|логистик|грузоперевоз|склад|охрана|сертификац|b2b|it|аутсорс|кадр|hr|печать|перевод|недвижим)/i,
  },
];

export function matchesCityFilter(business: Business, selectedCity: string): boolean {
  if (!selectedCity || selectedCity === 'Все города') return true;
  const target = selectedCity.toLowerCase().trim();
  const city = business.city.toLowerCase().trim();
  if (city === target || city.includes(target)) return true;
  if (target === 'санкт-петербург' && (city.includes('спб') || city.includes('питер'))) {
    return true;
  }
  if (target === 'екатеринбург' && city === 'екб') return true;
  if (target === 'нижний новгород' && (city.includes('н. новгород') || city === 'нн')) {
    return true;
  }
  return false;
}

export function matchesNicheFilter(business: Business, nicheId: NicheFilterId): boolean {
  if (nicheId === 'all') return true;
  const option = CATALOG_NICHES.find((item) => item.id === nicheId);
  if (!option?.pattern) return true;
  const haystack = `${business.niche} ${business.nicheLabel} ${business.name} ${business.keywords.join(' ')}`;
  return option.pattern.test(haystack);
}

function pluralizeReviews(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} отзыв`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} отзыва`;
  return `${count} отзывов`;
}

function formatSourcesPhrase(sources: ('yandex' | '2gis')[]): string {
  const hasYandex = sources.includes('yandex');
  const has2gis = sources.includes('2gis');
  if (hasYandex && has2gis) return 'Яндекс Картах и 2ГИС';
  if (has2gis) return '2ГИС';
  return 'Яндекс Картах';
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function pick<T>(items: readonly T[], index: number): T {
  return items[((index % items.length) + items.length) % items.length];
}

function buildRatingFact(business: Business, variant: number): string {
  const sourceLabel = formatSourcesPhrase(business.sources);
  const hasRating = business.rating >= 4.2;
  const hasReviews = business.reviewCount >= 10;

  if (hasRating && hasReviews) {
    const ratingStr = business.rating.toFixed(1);
    const reviewsStr = pluralizeReviews(business.reviewCount);
    return pick(
      [
        `рейтинг ${ratingStr} и ${reviewsStr} на ${sourceLabel}`,
        `отличная репутация на ${sourceLabel} (${ratingStr}, ${reviewsStr})`,
        `${reviewsStr} с оценкой ${ratingStr} на ${sourceLabel}`,
        `высокий рейтинг ${ratingStr} на ${sourceLabel} при ${reviewsStr}`,
      ],
      variant
    );
  }

  if (hasRating) {
    return pick(
      [
        `рейтинг ${business.rating.toFixed(1)} на ${sourceLabel}`,
        `сильная оценка ${business.rating.toFixed(1)} на ${sourceLabel}`,
      ],
      variant
    );
  }

  return pick(
    [
      `активная карточка на ${sourceLabel}`,
      `заметное присутствие на ${sourceLabel}`,
    ],
    variant
  );
}

function buildSiteFact(business: Business, variant: number): string {
  if (business.status === 'no_site') {
    return pick(
      [
        'сейчас в карточке нет ссылки на свой сайт',
        'при этом собственного сайта пока нет',
        'но отдельного сайта с услугами и прайсом у вас не указано',
        'однако перехода на свой сайт в профиле сейчас нет',
      ],
      variant
    );
  }
  if (business.status === 'broken_site') {
    return pick(
      [
        'ссылка на сайт в карточке сейчас открывается с ошибкой',
        'текущий сайт из карточки работает нестабильно',
        'при переходе из карточки на сайт страница не загружается корректно',
      ],
      variant
    );
  }
  if (business.status === 'weak_site') {
    return pick(
      [
        'текущий сайт выглядит устаревшим и неудобен с телефона',
        'сейчас сайт не до конца раскрывает уровень компании на мобильных',
        'у сайта есть заметные точки роста по скорости и подаче услуг',
      ],
      variant
    );
  }
  return pick(
    [
      'можно усилить конверсию трафика с карт в прямые обращения',
      'есть потенциал забирать больше заявок прямо из поиска и карт',
    ],
    variant
  );
}

export function generateUniqueOffer(
  business: Business,
  style: OfferAgentStyle,
  profile: UserProfile,
  variantIndex: number
): string {
  const baseSeed = hashSeed(`${business.id}:${style}`);
  const s1 = baseSeed + variantIndex * 3;
  const s2 = baseSeed + variantIndex * 5 + 1;
  const s3 = baseSeed + variantIndex * 7 + 2;
  const s4 = baseSeed + variantIndex * 11 + 3;

  const firstName = profile.name.trim().split(/\s+/)[0] || '';
  const signature = firstName ? `${firstName}` : '';
  const nicheLower = business.nicheLabel.toLowerCase();
  const sourceLabel = formatSourcesPhrase(business.sources);
  const ratingFact = buildRatingFact(business, s2);
  const siteFact = buildSiteFact(business, s3);

  const greetings = [
    `Добрый день!`,
    `Здравствуйте!`,
    `Приветствую!`,
    `Добрый день, команда «${business.name}»!`,
    `Здравствуйте, подскажите, пожалуйста.`,
  ] as const;

  const greeting = pick(greetings, s1);

  if (style === 'short_question') {
    const intros = [
      `Изучал компании в нише «${nicheLower}» (${business.city}) и обратил внимание на «${business.name}».`,
      `Просматривал «${business.name}» в ${business.city} на ${sourceLabel} — у вас ${ratingFact}, но ${siteFact}.`,
      `Смотрел «${business.name}» в ${business.city}: ${ratingFact}, при этом ${siteFact}.`,
      `Увидел вашу карточку «${business.name}» (${business.city}, ${nicheLower}) — ${siteFact}.`,
    ] as const;

    const questions = [
      `Подскажите, вы планируете в ближайшее время запускать сайт под заявки с поиска и карт, или пока хватает только агрегаторов?`,
      `Скажите, с кем у вас можно коротко обсудить запуск лаконичного сайта под прямые заявки в мессенджеры?`,
      `Актуально ли сейчас собрать аккуратный сайт с прайсом и быстрой записью, чтобы клиенты из ${business.city} сразу оставляли заявку?`,
      `Подскажите, кто у вас отвечает за маркетинг — есть короткая идея, как конвертировать просмотры карточки в прямые обращения.`,
    ] as const;

    const signOff = signature ? `\n\n${signature}` : '';
    return `${greeting}\n\n${pick(intros, s2)} ${pick(questions, s4)}${signOff}`;
  }

  if (style === 'lost_leads') {
    const openings = [
      `Посмотрел карточку «${business.name}» в ${business.city} (${nicheLower}) — у вас ${ratingFact}, и ${siteFact}.`,
      `Обратил внимание на «${business.name}» (${business.city}): на ${sourceLabel} у вас ${ratingFact}, однако ${siteFact}.`,
      `Разбирал локальный спрос по направлению «${nicheLower}» в ${business.city} и увидел «${business.name}». У вас ${ratingFact}, но ${siteFact}.`,
      `Заметил «${business.name}» в ${business.city}: отличная база доверия (${ratingFact}), при этом ${siteFact}.`,
    ] as const;

    const painAngles = [
      `Обычно в этой нише часть клиентов хочет перед звонком посмотреть цены, примеры работ и условия — без сайта они просто переходят к соседней карточке конкурентов.`,
      `Когда человек ищет «${nicheLower}» в ${business.city} с телефона, ему проще оставить заявку на понятной странице с услугами, чем дозваниваться. Без сайта часть тёплого спроса уходит мимо.`,
      `На практике до 30–40% клиентов из поиска и карт проверяют сайт перед обращением. Когда его нет, горячий трафик с вашим же высоким рейтингом утекает к конкурентам с готовым прайсом.`,
      `Даже при сильном рейтинге клиенты часто не готовы звонить сразу — им нужен быстрый просмотр услуг, сроков и кнопка в Telegram/WhatsApp в один клик.`,
    ] as const;

    const ctas = [
      `Могу за 1 день бесплатно набросать концепт первого экрана и структуру сайта именно под «${business.name}». Отправить, как посмотрите?`,
      `Если актуально, пришлю 2–3 живых примера и короткий расчёт, как быстро запустить сайт под заявки без лишней воды. Удобно здесь?`,
      `Готов собрать короткий план запуска (структура + приём заявок в мессенджер) под «${business.name}» — скинуть сюда?`,
      `Могу показать, как на похожих проектах в нише «${nicheLower}» закрывают этот пробел за неделю. Прислать короткое предложение?`,
    ] as const;

    const signOff = signature ? `\n\nС уважением, ${signature}` : '';
    return `${greeting}\n\n${pick(openings, s2)}\n\n${pick(painAngles, s3)}\n\n${pick(ctas, s4)}${signOff}`;
  }

  if (style === 'competitor_gap') {
    const gapIntros = [
      `Сравнивал топ-компании в категории «${nicheLower}» по ${business.city} — «${business.name}» выделяется за счёт того, что у вас ${ratingFact}.`,
      `Анализировал выдачу ${sourceLabel} по запросу «${nicheLower}» в ${business.city} и отметил «${business.name}» (${ratingFact}).`,
      `Смотрел лидеров ниши «${nicheLower}» в ${business.city}: по оценкам клиентов вы впереди (${ratingFact}), но ${siteFact}.`,
    ] as const;

    const gapBodies = [
      `При этом соседние компании с рейтингом ниже забирают часть клиентов из Яндекс Поиска только за счёт того, что у них открывается свой сайт с прайсом и формой записи.`,
      `У вас уже есть главный актив — доверие живых клиентов, а собственный сайт позволит конвертировать его в прямые заявки без комиссии агрегаторов и звонков в нерабочее время.`,
      `Запустив аккуратную страницу с услугами, кейсами и ценами, вы сразу закроете разрыв в поиске и начнёте забирать горячий спрос, который сейчас уходит конкурентам.`,
    ] as const;

    const gapCtas = [
      `Подскажите, интересно посмотреть, как может выглядеть точка входа для «${business.name}», чтобы обойти конкурентов ещё и в поиске?`,
      `Могу подготовить короткое сравнение с 2–3 сайтами конкурентов в ${business.city} и показать, как сделать сильнее. Скинуть сюда?`,
      `Если тема развития прямых заявок сейчас актуальна — отправлю пример структуры и ориентир по срокам запуска за 7–10 дней.`,
    ] as const;

    const signOff = signature ? `\n\n${signature}` : '';
    return `${greeting}\n\n${pick(gapIntros, s2)}\n\n${pick(gapBodies, s3)}\n\n${pick(gapCtas, s4)}${signOff}`;
  }

  if (style === 'mobile_trust') {
    const mobIntros = [
      `Открывал карточку «${business.name}» (${business.city}) со смартфона — видно, что у компании ${ratingFact}.`,
      `Проверял, как новый клиент с телефона находит «${business.name}» в ${business.city} (${nicheLower}): ${ratingFact}, при этом ${siteFact}.`,
      `Смотрел мобильный путь клиента в нише «${nicheLower}» по ${business.city} на примере «${business.name}».`,
    ] as const;

    const mobBodies = [
      `Сейчас около 75% людей открывают карточки на ходу: просматривают 2–3 варианта, ищут кнопку «Узнать цену» или «Записаться в Telegram», и выбирают того, у кого быстрее и понятнее мобильная страница.`,
      `Когда нет удобной мобильной посадки, клиент с телефона не понимает диапазон цен и откладывает обращение на «потом», которое часто не наступает.`,
      `Компактный сайт, заточенный под смартфон (крупный прайс, фото работ и переход в мессенджер в 1 тап), удваивает долю обращений без роста рекламного бюджета.`,
    ] as const;

    const mobCtas = [
      `Могу показать, как такой мобильный формат работает на похожей компании и сколько заявок он даёт. Прислать ссылку и пару тезисов?`,
      `Если актуально усилить приём заявок с телефонов — напишите, подготовлю короткий набросок под «${business.name}».`,
      `Готов собрать структуру мобильной страницы под ваши основные услуги за пару часов. Посмотрите, если отправлю сюда?`,
    ] as const;

    const signOff = signature ? `\n\n${signature}` : '';
    return `${greeting}\n\n${pick(mobIntros, s2)}\n\n${pick(mobBodies, s3)}\n\n${pick(mobCtas, s4)}${signOff}`;
  }

  if (style === 'quick_concept') {
    const conceptIntros = [
      `Я веб-дизайнер и разработчик, делаю быстрые сайты под услуги в категории «${nicheLower}». Изучил «${business.name}» в ${business.city}: у вас ${ratingFact}, но ${siteFact}.`,
      `Занимаюсь запуском сайтов для локального бизнеса. Обратил внимание на «${business.name}» (${business.city}) — ${ratingFact}, при этом ${siteFact}.`,
      `Специализируюсь на упаковке компаний с высоким рейтингом на картах. Увидел «${business.name}» в ${business.city}: ${ratingFact}, однако ${siteFact}.`,
    ] as const;

    const conceptPitches = [
      `Чтобы вы не тратили время на долгие созвоны и ТЗ, я обычно сразу собираю первый экран с вашим названием, рейтингом, ключевыми услугами и кнопкой записи — вы оцениваете живой макет и уже потом решаете, запускать ли проект целиком.`,
      `Вместо общих презентаций могу бесплатно сделать 1–2 экрана интерактивного концепта именно под «${business.name}» на основе ваших реальных отзывов и преимуществ с ${sourceLabel}.`,
      `Без брифов на 10 страниц: возьму факты из вашей карточки, упакую оффер и прайс в аккуратный прототип за 24 часа, чтобы можно было сразу посмотреть на телефоне.`,
    ] as const;

    const conceptCtas = [
      `Сделать для «${business.name}» бесплатный демо-экран и прислать ссылку сюда? Ни к чему не обязывает.`,
      `Если формат «сначала смотрю макет — потом обсуждаем запуск» подходит, дайте знать, и я соберу черновик первого экрана.`,
      `Актуально получить такой концепт в ближайшие сутки? Отправлю ссылкой, откроется прямо в Telegram или браузере.`,
    ] as const;

    const signOff = signature ? `\n\n${signature}` : '';
    return `${greeting}\n\n${pick(conceptIntros, s2)}\n\n${pick(conceptPitches, s3)}\n\n${pick(conceptCtas, s4)}${signOff}`;
  }

  // style === 'card_audit'
  const auditIntros = [
    `Просмотрел вашу карточку «${business.name}» на ${sourceLabel} (${business.city}, ${nicheLower}).`,
    `Сделал быстрый разбор карточки «${business.name}» в ${business.city} на ${sourceLabel}.`,
    `Изучил, как «${business.name}» представлена в поиске по ${business.city} — у вас ${ratingFact}.`,
    `Посмотрел профиль «${business.name}» (${business.city}) глазами нового клиента на ${sourceLabel}.`,
  ] as const;

  const auditBullets = [
    `Что уже работает в плюс: ${ratingFact}.\nЧто сейчас тормозит заявки: ${siteFact}, и клиенту сложнее быстро сравнить услуги и оставить обращение без звонка.`,
    `Сильная сторона — ${ratingFact}. Главная точка роста — ${siteFact}, из-за чего нет удобной посадочной страницы для прайса, кейсов и онлайн-записи.`,
    `Доверие к компании уже есть (${ratingFact}), но ${siteFact} — это снижает конверсию из просмотров карточки в реальные обращения.`,
    `По репутации всё отлично (${ratingFact}), а вот путь клиента обрывается: ${siteFact}, поэтому часть посетителей с карт не доходит до контакта.`,
  ] as const;

  const auditCtas = [
    `Собрал 3 конкретных пункта, что можно улучшить в связке «карта + сайт», чтобы поднять количество заявок из ${business.city}. Прислать короткий разбор?`,
    `Могу скинуть мини-аудит на 5 строк с прототипом первого экрана под «${business.name}» — без созвонов и навязывания. Отправить?`,
    `Если интересно, отправлю короткий список правок и пример структуры сайта под вашу нишу — посмотрите в удобное время.`,
    `Готов записать 2-минутный разбор или скинуть текстом, как докрутить поток обращений с ${sourceLabel}. Удобно посмотреть здесь?`,
  ] as const;

  const signOff = signature ? `\n\n${signature}` : '';
  return `${greeting}\n\n${pick(auditIntros, s2)}\n\n${pick(auditBullets, s3)}\n\n${pick(auditCtas, s4)}${signOff}`;
}

export function generateAllSixOffers(
  business: Business,
  profile: UserProfile,
  variantIndex: number
): { id: OfferAgentStyle; label: string; hint: string; text: string }[] {
  return OFFER_AGENT_STYLES.map((opt) => ({
    id: opt.id,
    label: opt.label,
    hint: opt.hint,
    text: generateUniqueOffer(business, opt.id, profile, variantIndex),
  }));
}

export function formatVerifiedDate(raw?: string): string {
  if (!raw) return 'Проверено в базе';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return 'Проверено в базе';
  const formatted = parsed.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: parsed.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
  return `Проверено в базе · ${formatted.replace(/\.$/, '')}`;
}
