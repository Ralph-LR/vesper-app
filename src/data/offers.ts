import { Business, CaseStudy, NewsItem, OfferTone, UserProfile } from '../types';
import caseDetailingRu from '../assets/images/case_detailing_ru_1797143493299.jpg';
import caseDentalRu from '../assets/images/case_dental_ru_1797143495088.jpg';
import caseCoffeeRu from '../assets/images/case_coffee_ru_1797143505534.jpg';
import caseHousesRu from '../assets/images/case_houses_ru_1797143501192.jpg';
import caseBeautyRu from '../assets/images/case_beauty_ru_1797143499859.jpg';
import caseKitchensRu from '../assets/images/case_kitchens_ru_1797143497460.jpg';

export function generateInstantOffer(
  business: Business,
  tone: OfferTone,
  profile: UserProfile
): string {
  const sender = profile.name.trim().split(/\s+/)[0] || 'Алексей';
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

export const PLATFORM_CASES: CaseStudy[] = [
  {
    id: 'case-1',
    clientName: 'Детейлинг-центр «Апекс»',
    city: 'Москва, ЮАО',
    nicheLabel: 'Автосервис и детейлинг',
    format: 'Лендинг + калькулятор оклейки',
    duration: '12 дней',
    checkAmount: 65000,
    resultMetric: '+38 заявок в первый месяц с органики',
    liveUrl: 'https://apex-detailing-demo.ru',
    previewImage: caseDetailingRu,
    authorUsername: 'dmitry_sokolov',
    authorName: 'Дмитрий Соколов',
  },
  {
    id: 'case-2',
    clientName: 'Клиника «Белый Кит»',
    city: 'Санкт-Петербург',
    nicheLabel: 'Стоматология',
    format: 'Многостраничный сайт + запись',
    duration: '16 дней',
    checkAmount: 75000,
    resultMetric: 'Цена заявки из Директа снизилась на 34%',
    liveUrl: 'https://belykit-dent.ru',
    previewImage: caseDentalRu,
    authorUsername: 'alina_ui',
    authorName: 'Алина Кравцова',
  },
  {
    id: 'case-3',
    clientName: 'Ростерия «Волга Кофе»',
    city: 'Казань',
    nicheLabel: 'Кофейня и обжарка',
    format: 'Витрина зерна + B2B-кейтеринг',
    duration: '10 дней',
    checkAmount: 48000,
    resultMetric: '6 новых корпоративных контрактов за 3 недели',
    liveUrl: 'https://volgaroast.ru',
    previewImage: caseCoffeeRu,
    authorUsername: 'max_dev',
    authorName: 'Максим Орлов',
  },
  {
    id: 'case-4',
    clientName: 'Артель «УралСтрой»',
    city: 'Екатеринбург',
    nicheLabel: 'Загородное строительство',
    format: 'Каталог проектов + ипотечный калькулятор',
    duration: '18 дней',
    checkAmount: 72000,
    resultMetric: 'Конверсия рекламы выросла с 1.4% до 4.2%',
    liveUrl: 'https://uralstroy-doma.ru',
    previewImage: caseHousesRu,
    authorUsername: 'egor_studio',
    authorName: 'Егор Власов',
  },
  {
    id: 'case-5',
    clientName: 'Студия «Кедр Эстетика»',
    city: 'Сочи',
    nicheLabel: 'Бьюти и уход',
    format: 'Имиджевый сайт + подарочные сертификаты',
    duration: '9 дней',
    checkAmount: 45000,
    resultMetric: '410 000 ₽ продаж сертификатов за первый месяц',
    liveUrl: 'https://kedr-sochi.ru',
    previewImage: caseBeautyRu,
    authorUsername: 'sofia_brand',
    authorName: 'София Белова',
  },
  {
    id: 'case-6',
    clientName: 'Мастерская «Сканди Кухни»',
    city: 'Красногорск',
    nicheLabel: 'Мебель на заказ',
    format: 'Каталог кухонь + квиз замера',
    duration: '14 дней',
    checkAmount: 62000,
    resultMetric: '19 выездов замерщика за 2 недели',
    liveUrl: 'https://skandi-kuhni-mo.ru',
    previewImage: caseKitchensRu,
    authorUsername: 'artem_code',
    authorName: 'Артём Никитин',
  },
];

export const VESPER_NEWS: NewsItem[] = [
  {
    id: 'news-5',
    dateLabel: 'Сегодня',
    tag: 'Платформа',
    title: 'Vesper 2.5: поддержка мессенджера MAX, визуальные кейсы и PWA-установка',
    description:
      'Теперь можно проверять доступность бизнеса в MAX, отправлять скриншоты в «Поддержку» и установить Vesper как нативное приложение на ПК или телефон.',
  },
  {
    id: 'news-1',
    dateLabel: 'Вчера',
    tag: 'База',
    title: 'Обновлена база свежих компаний в Сочи, Самаре, Тюмени и Нижнем Новгороде',
    description:
      'В каталоге 24 проверенных локальных бизнеса из 12 городов РФ — все функции «Волны» и ИИ-ассистента полностью открыты.',
  },
  {
    id: 'news-2',
    dateLabel: '11 декабря',
    tag: 'Платформа',
    title: 'ИИ-ассистент сделки получил усиление оффера через Gemini',
    description:
      'Переключайте тональность «Короткий / Экспертный / Мягкий» и дорабатывайте текст под конкретный бизнес с плавной анимацией.',
  },
  {
    id: 'news-3',
    dateLabel: '9 декабря',
    tag: 'Скрипты',
    title: 'Новые ответы на частые возражения клиентов в разделе «Скрипты»',
    description:
      'Добавлены готовые спокойные ответы на «дорого», «у нас есть соцсети» и «сейчас не до сайта».',
  },
];
