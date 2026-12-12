import { Business, SiteStatus } from '../types';

export const STATUS_META: Record<
  SiteStatus,
  {
    label: string;
    textClass: string;
    dotColor: string;
    priorityBoost: number;
  }
> = {
  no_site: {
    label: 'Нет сайта',
    textClass: 'text-amber-300',
    dotColor: '#FBBF24',
    priorityBoost: 42,
  },
  running_ads: {
    label: 'Льёт трафик',
    textClass: 'text-emerald-300',
    dotColor: '#34D399',
    priorityBoost: 38,
  },
  broken_site: {
    label: 'Сайт не работает',
    textClass: 'text-rose-300',
    dotColor: '#FB7185',
    priorityBoost: 34,
  },
  weak_site: {
    label: 'Слабый сайт',
    textClass: 'text-sky-300',
    dotColor: '#38BDF8',
    priorityBoost: 24,
  },
};

export const SEARCH_HINTS = [
  'автосервис Москва',
  'кофейня Сочи',
  'кому сделать лендинг в Екатеринбурге',
  'Казань',
];

export const BUSINESSES: Business[] = [
  // 1. Москва — Автосервис / Детейлинг
  {
    id: 'msk-kuzov-lab',
    name: 'Kuzov Lab Детейлинг',
    monogram: 'KL',
    niche: 'auto',
    nicheLabel: 'Автосервис и детейлинг',
    keywords: ['автосервис', 'детейлинг', 'авто', 'машины', 'оклейка', 'лендинг', 'москва', 'даниловский'],
    city: 'Москва',
    district: 'Даниловский',
    address: 'ул. Автозаводская, 23А, корп. 2',
    rating: 4.9,
    reviewCount: 248,
    status: 'no_site',
    taskSummary: '248 отзывов и рейтинг 4.9 без сайта — нужен лендинг с калькулятором оклейки и записью.',
    growthBreakdown:
      'Владельцы премиальных авто из поиска Яндекса видят конкурентов с прайсом и онлайн-расчётом, а Kuzov Lab теряет вечерние заявки. Запуск быстрого лендинга с фото «до/после» и расчётом по классу авто окупится с первых 2–3 оклеек.',
    recommendedFormat: 'Лендинг + калькулятор оклейки',
    estimatedCheck: '140 000 – 190 000 ₽',
    estimatedCheckNumber: 165000,
    phone: '+7 (495) 842-19-40',
    whatsappPhone: '74958421940',
    telegramHandle: 'kuzovlab_msk',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Москва%20Автозаводская%2023А',
    auroraColors: ['#2563EB', '#38BDF8'],
  },
  // 2. Москва — Медицина
  {
    id: 'msk-nord-dent',
    name: 'Клиника NordDent',
    monogram: 'ND',
    niche: 'medicine',
    nicheLabel: 'Стоматология',
    keywords: ['медицина', 'стоматология', 'клиника', 'виниры', 'директ', 'москва', 'пресненский'],
    city: 'Москва',
    district: 'Пресненский',
    address: 'Шмитовский проезд, 16, стр. 2',
    rating: 4.9,
    reviewCount: 194,
    status: 'running_ads',
    currentUrl: 'norddent-clinic.ru',
    adChannel: 'Яндекс Директ (Поиск + РСЯ)',
    taskSummary: 'Крутят Директ на имплантацию, но ведут трафик на старый сайт без мобильной записи.',
    growthBreakdown:
      'Клиника уже оплачивает дорогие клики в центре Москвы, но мобильная форма записи съезжает и не показывает врачей с кейсами. Редизайн посадочных страниц под имплантацию и виниры сразу снизит стоимость первичной консультации.',
    recommendedFormat: 'Многостраничный сайт клиники',
    estimatedCheck: '220 000 – 310 000 ₽',
    estimatedCheckNumber: 260000,
    phone: '+7 (495) 617-33-85',
    whatsappPhone: '74956173385',
    telegramHandle: 'norddent_presnya',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Москва%20Шмитовский%20проезд%2016',
    auroraColors: ['#0EA5E9', '#2DD4BF'],
  },
  // 3. Москва — Бьюти
  {
    id: 'msk-sol-shelk',
    name: 'Студия ухода «Соль и Шёлк»',
    monogram: 'СШ',
    niche: 'beauty',
    nicheLabel: 'Бьюти и уход',
    keywords: ['бьюти', 'салон', 'массаж', 'красота', 'лендинг', 'москва', 'раменки'],
    city: 'Москва',
    district: 'Раменки',
    address: 'ул. Раменки, 17, корп. 1',
    rating: 5.0,
    reviewCount: 318,
    status: 'no_site',
    taskSummary: 'Рейтинг 5.0 и 318 отзывов, но запись только через сухую ссылку без витрины услуг и сертификатов.',
    growthBreakdown:
      'У студии идеальная репутация в Раменках, но нет сайта для продажи подарочных сертификатов и знакомства с интерьером. Визуальный сайт-витрина с онлайн-оплатой сертификатов откроет дополнительную выручку уже в первый месяц.',
    recommendedFormat: 'Имиджевый сайт салона + сертификаты',
    estimatedCheck: '110 000 – 160 000 ₽',
    estimatedCheckNumber: 135000,
    phone: '+7 (916) 402-88-19',
    whatsappPhone: '79164028819',
    telegramHandle: 'sol_shelk_beauty',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Москва%20Раменки%2017',
    auroraColors: ['#A855F7', '#EC4899'],
  },
  // 4. Москва — Спорт
  {
    id: 'msk-padel-zapad',
    name: 'Клуб Padel & Tennis Запад',
    monogram: 'PZ',
    niche: 'sport',
    nicheLabel: 'Спортклуб',
    keywords: ['спорт', 'падел', 'теннис', 'клуб', 'москва', 'кунцево'],
    city: 'Москва',
    district: 'Кунцево',
    address: 'ул. Молодогвардейская, 57, стр. 4',
    rating: 4.8,
    reviewCount: 152,
    status: 'broken_site',
    currentUrl: 'padel-zapad.ru',
    taskSummary: 'Основной домен отдаёт ошибку SSL на iPhone — срочно нужен быстрый сайт с бронью кортов.',
    growthBreakdown:
      'Игроки, переходящие с Яндекс Карт, видят предупреждение о небезопасном соединении и закрывают вкладку. Новый быстрый сайт с расписанием кортов и страницей корпоративных турниров вернёт прямой поток броней.',
    recommendedFormat: 'Сайт клуба + бронирование кортов',
    estimatedCheck: '130 000 – 185 000 ₽',
    estimatedCheckNumber: 155000,
    phone: '+7 (495) 989-41-20',
    whatsappPhone: '74959894120',
    telegramHandle: 'padel_zapad',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Москва%20Молодогвардейская%2057',
    auroraColors: ['#10B981', '#38BDF8'],
  },
  // 5. Москва — Ремонт
  {
    id: 'msk-kontur-remont',
    name: 'Артель Ремонта «Контур»',
    monogram: 'АК',
    niche: 'construction',
    nicheLabel: 'Ремонт и интерьеры',
    keywords: ['ремонт', 'стройка', 'квартиры', 'дизайн', 'лендинг', 'москва', 'алексеевский'],
    city: 'Москва',
    district: 'Алексеевский',
    address: 'проспект Мира, 102, корп. 1',
    rating: 4.9,
    reviewCount: 109,
    status: 'weak_site',
    currentUrl: 'artel-kontur.tilda.ws',
    taskSummary: 'Ремонт бизнес-класса, но сайт на бесплатном поддомене без смет и портфолио по ЖК.',
    growthBreakdown:
      'При чеке ремонта от 2 млн ₽ бесплатный домен .tilda.ws снижает доверие заказчиков. Переезд на собственный домен с кейсами по новостройкам и расчётом сметы за 1 минуту выделит бригаду среди конкурентов.',
    recommendedFormat: 'Корпоративный сайт + квиз сметы',
    estimatedCheck: '150 000 – 220 000 ₽',
    estimatedCheckNumber: 180000,
    phone: '+7 (926) 510-77-12',
    whatsappPhone: '79265107712',
    telegramHandle: 'kontur_remont_msk',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Москва%20проспект%20Мира%20102',
    auroraColors: ['#D97706', '#38BDF8'],
  },
  // 6. Химки — Автосервис
  {
    id: 'khimki-vag-profi',
    name: 'Техцентр VAG-Профи Химки',
    monogram: 'VP',
    niche: 'auto',
    nicheLabel: 'Автосервис',
    keywords: ['автосервис', 'авто', 'химки', 'подмосковье', 'ремонт авто', 'директ'],
    city: 'Химки',
    address: 'Ленинградское шоссе, вл. 29Г',
    rating: 4.8,
    reviewCount: 274,
    status: 'running_ads',
    currentUrl: 'vag-profi-khimki.ru',
    adChannel: 'Яндекс Директ + Карты Приоритет',
    taskSummary: 'Платят за рекламу по Audi и VW, но на сайте нет подбора ТО по модели и записи по VIN.',
    growthBreakdown:
      'У сервиса мощный поток обращений по Ленинградскому направлению, но сайт — сплошное полотно текста. Калькулятор ТО по марке и кнопка отправки VIN в WhatsApp удвоят конверсию с текущей рекламы.',
    recommendedFormat: 'Сервисный сайт с подбором ТО',
    estimatedCheck: '130 000 – 190 000 ₽',
    estimatedCheckNumber: 160000,
    phone: '+7 (495) 514-83-20',
    whatsappPhone: '74955148320',
    telegramHandle: 'vagprofi_khimki',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Химки%20Ленинградское%20шоссе%2029Г',
    auroraColors: ['#2563EB', '#06B6D4'],
  },
  // 7. Химки — Медицина
  {
    id: 'khimki-opora-spine',
    name: 'Центр кинезитерапии «Атлант»',
    monogram: 'АТ',
    niche: 'medicine',
    nicheLabel: 'Медицина и реабилитация',
    keywords: ['медицина', 'клиника', 'остеопатия', 'химки', 'лендинг'],
    city: 'Химки',
    address: 'ул. Молодёжная, 50',
    rating: 4.9,
    reviewCount: 164,
    status: 'no_site',
    taskSummary: '164 отзыва в Химках, но нет сайта — пациенты не видят программы реабилитации и врачей.',
    growthBreakdown:
      'Клиенты ищут решение конкретных проблем со спиной и суставами, но на Картах видят только телефон. Понятный лендинг с разбором симптомов, дипломами специалистов и онлайн-записью быстро загрузит утренние смены.',
    recommendedFormat: 'Сайт клиники с разбором симптомов',
    estimatedCheck: '100 000 – 145 000 ₽',
    estimatedCheckNumber: 120000,
    phone: '+7 (915) 390-22-74',
    whatsappPhone: '79153902274',
    telegramHandle: 'atlant_khimki',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Химки%20Молодёжная%2050',
    auroraColors: ['#0EA5E9', '#3B82F6'],
  },
  // 8. Красногорск — Кухни и мебель
  {
    id: 'krasnogorsk-bereza',
    name: 'Мастерская кухонь «Берёза и Камень»',
    monogram: 'БК',
    niche: 'retail',
    nicheLabel: 'Мебель на заказ',
    keywords: ['мебель', 'кухни', 'красногорск', 'шоурум', 'лендинг', 'подмосковье'],
    city: 'Красногорск',
    address: 'Ильинское шоссе, 1А, шоурум 14',
    rating: 4.9,
    reviewCount: 126,
    status: 'no_site',
    taskSummary: 'Своё производство кухонь в Красногорске без каталога проектов и квиза расчёта в сети.',
    growthBreakdown:
      'Новосёлы ЖК Красногорска и Павшинской Поймы сравнивают мебельные студии онлайн до визита в шоурум. Каталог реализованных кухонь и быстрый расчёт по планировке принесут тёплые заявки на выезд замерщика.',
    recommendedFormat: 'Каталог проектов + расчёт кухни',
    estimatedCheck: '150 000 – 210 000 ₽',
    estimatedCheckNumber: 175000,
    phone: '+7 (925) 680-14-55',
    whatsappPhone: '79256801455',
    telegramHandle: 'bereza_kamen_mo',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Красногорск%20Ильинское%20шоссе%201А',
    auroraColors: ['#F59E0B', '#EA580C'],
  },
  // 9. Санкт-Петербург — Строительство домов
  {
    id: 'spb-ladoga-dom',
    name: 'Строительная компания «Ладога Дом»',
    monogram: 'ЛД',
    niche: 'construction',
    nicheLabel: 'Загородное строительство',
    keywords: ['стройка', 'дома', 'коттеджи', 'санкт-петербург', 'спб', 'питер', 'директ'],
    city: 'Санкт-Петербург',
    district: 'Петроградский',
    address: 'Большой проспект П.С., 84, офис 210',
    rating: 4.8,
    reviewCount: 147,
    status: 'running_ads',
    currentUrl: 'ladoga-dom-spb.ru',
    adChannel: 'Яндекс Директ (Каркасные дома)',
    taskSummary: 'Льют бюджет на дома в Ленобласти, но каталог на сайте без фильтров площади и ипотеки.',
    growthBreakdown:
      'При клике по 300–500 ₽ пользователь тратит 4 минуты, чтобы найти планировку и платёж по семейной ипотеке. Обновлённый каталог с ипотечным калькулятором на каждой карточке дома окупит редизайн за один договор.',
    recommendedFormat: 'Каталог домов + ипотечный калькулятор',
    estimatedCheck: '220 000 – 320 000 ₽',
    estimatedCheckNumber: 270000,
    phone: '+7 (812) 602-44-18',
    whatsappPhone: '78126024418',
    telegramHandle: 'ladogadom_spb',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Санкт-Петербург%20Большой%20проспект%20ПС%2084',
    auroraColors: ['#F59E0B', '#38BDF8'],
  },
  // 10. Санкт-Петербург — Ресторан / Бистро
  {
    id: 'spb-mayak-bistro',
    name: 'Бистро «Маяк на Рубинштейна»',
    monogram: 'МР',
    niche: 'food',
    nicheLabel: 'Ресторан и винотека',
    keywords: ['еда', 'ресторан', 'бистро', 'кофейня', 'санкт-петербург', 'спб', 'питер'],
    city: 'Санкт-Петербург',
    district: 'Центральный',
    address: 'ул. Рубинштейна, 28',
    rating: 4.9,
    reviewCount: 432,
    status: 'broken_site',
    currentUrl: 'mayak-bistro.spb.ru',
    taskSummary: '432 отзыва в центре Петербурга, но сайт лежит с ошибкой 502 — гости не видят меню и бронь.',
    growthBreakdown:
      'Ежедневно десятки туристов и жителей переходят по ссылке с Карт и упираются в белый экран ошибки. Лёгкий атмосферный сайт с мобильным меню, бронью столика и страницей камерных ужинов сразу вернёт прямой трафик.',
    recommendedFormat: 'Сайт бистро + онлайн-бронь стола',
    estimatedCheck: '115 000 – 165 000 ₽',
    estimatedCheckNumber: 140000,
    phone: '+7 (812) 945-18-90',
    whatsappPhone: '78129451890',
    telegramHandle: 'mayak_rubinshteina',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Санкт-Петербург%20Рубинштейна%2028',
    auroraColors: ['#FB7185', '#F59E0B'],
  },
  // 11. Казань — Кофейня и пекарня
  {
    id: 'kzn-tubetey-brew',
    name: 'Кофейня и пекарня «Тюбетей Брю»',
    monogram: 'ТБ',
    niche: 'food',
    nicheLabel: 'Кофейня и пекарня',
    keywords: ['кофейня', 'кофе', 'еда', 'пекарня', 'казань', 'лендинг'],
    city: 'Казань',
    district: 'Вахитовский',
    address: 'ул. Профсоюзная, 23/12',
    rating: 4.9,
    reviewCount: 304,
    status: 'no_site',
    taskSummary: '304 отзыва в центре Казани без сайта — можно запустить предзаказ тортов и офисный кейтеринг.',
    growthBreakdown:
      'Вокруг Профсоюзной и Кремлёвской десятки офисов ищут кофе-брейки и наборы выпечки через поиск. Компактный сайт-витрина с предзаказом наборов и доставкой по Казани создаст стабильный B2B-канал выручки.',
    recommendedFormat: 'Витрина кофейни + заказ кейтеринга',
    estimatedCheck: '90 000 – 140 000 ₽',
    estimatedCheckNumber: 115000,
    phone: '+7 (843) 258-90-14',
    whatsappPhone: '78432589014',
    telegramHandle: 'tubetey_brew_kzn',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Казань%20Профсоюзная%2023',
    auroraColors: ['#F59E0B', '#10B981'],
  },
  // 12. Казань — Тюнинг и авто
  {
    id: 'kzn-idel-auto',
    name: 'Центр тюнинга «Идель Авто»',
    monogram: 'ИА',
    niche: 'auto',
    nicheLabel: 'Автосервис и тюнинг',
    keywords: ['автосервис', 'тюнинг', 'детейлинг', 'авто', 'казань', 'лендинг'],
    city: 'Казань',
    district: 'Ново-Савиновский',
    address: 'проспект Ямашева, 37Б',
    rating: 4.8,
    reviewCount: 168,
    status: 'weak_site',
    currentUrl: 'idel-auto-kzn.ru',
    taskSummary: 'Делают оклейку и шумоизоляцию Li Auto и Geely, но сайт устарел и без страниц под марки.',
    growthBreakdown:
      'Спрос на дооснащение и русификацию китайских авто в Казани растёт каждый месяц. Отдельные посадочные страницы под популярные модели с пакетным калькулятором быстро займут органику и увеличат средний чек.',
    recommendedFormat: 'Сайт с пакетами по маркам авто',
    estimatedCheck: '115 000 – 165 000 ₽',
    estimatedCheckNumber: 140000,
    phone: '+7 (987) 290-45-31',
    whatsappPhone: '79872904531',
    telegramHandle: 'idel_auto_kzn',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Казань%20Ямашева%2037Б',
    auroraColors: ['#3B82F6', '#6366F1'],
  },
  // 13. Екатеринбург — Спорт / Пилатес
  {
    id: 'ekb-linia-pilates',
    name: 'Студия реформер-пилатеса «Линия»',
    monogram: 'ЛН',
    niche: 'sport',
    nicheLabel: 'Фитнес и пилатес',
    keywords: ['спорт', 'пилатес', 'фитнес', 'студия', 'екатеринбург', 'екб', 'лендинг'],
    city: 'Екатеринбург',
    district: 'Ленинский',
    address: 'ул. Хохрякова, 48',
    rating: 5.0,
    reviewCount: 186,
    status: 'no_site',
    taskSummary: 'Рейтинг 5.0 в центре Екатеринбурга без сайта — нужен лендинг с расписанием и абонементами.',
    growthBreakdown:
      'Новые клиенты хотят увидеть зал, реформеры, профили тренеров и цену пробной тренировки до звонка. Воздушный лендинг с покупкой абонемента в 2 клика разгрузит администратора и поднимет конверсию в первый визит.',
    recommendedFormat: 'Лендинг студии + продажа абонементов',
    estimatedCheck: '105 000 – 155 000 ₽',
    estimatedCheckNumber: 130000,
    phone: '+7 (343) 382-71-09',
    whatsappPhone: '73433827109',
    telegramHandle: 'linia_pilates_ekb',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Екатеринбург%20Хохрякова%2048',
    auroraColors: ['#10B981', '#2DD4BF'],
  },
  // 14. Екатеринбург — Шоурум света
  {
    id: 'ekb-ural-forma',
    name: 'Шоурум света «Урал Форма»',
    monogram: 'УФ',
    niche: 'retail',
    nicheLabel: 'Интерьер и свет',
    keywords: ['магазин', 'шоурум', 'свет', 'интерьер', 'дизайн', 'екатеринбург', 'екб', 'лендинг', 'директ'],
    city: 'Екатеринбург',
    district: 'Центр',
    address: 'ул. Малышева, 51, 2 этаж',
    rating: 4.8,
    reviewCount: 102,
    status: 'running_ads',
    currentUrl: 'ural-forma-light.ru',
    adChannel: 'Яндекс Директ (Дизайнерский свет)',
    taskSummary: 'Закупают рекламу в Директе, но каталог тормозит и нет раздела для дизайнеров интерьера.',
    growthBreakdown:
      'Посетители из рекламы уходят из-за медленного фильтра и перегруженной корзины на 12 полей. Быстрый каталог с наличием в шоуруме и отдельным лендингом комплектации для дизайнеров резко повысит отдачу бюджета.',
    recommendedFormat: 'Быстрый каталог + лендинг для дизайнеров',
    estimatedCheck: '185 000 – 260 000 ₽',
    estimatedCheckNumber: 220000,
    phone: '+7 (343) 207-19-84',
    whatsappPhone: '73432071984',
    telegramHandle: 'uralforma_ekb',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Екатеринбург%20Малышева%2051',
    auroraColors: ['#EC4899', '#38BDF8'],
  },
  // 15. Новосибирск — Косметология
  {
    id: 'nsk-kedr-kozha',
    name: 'Клиника эстетики «Кедр и Кожа»',
    monogram: 'КК',
    niche: 'beauty',
    nicheLabel: 'Косметология',
    keywords: ['бьюти', 'косметология', 'клиника', 'новосибирск', 'нск', 'лендинг'],
    city: 'Новосибирск',
    district: 'Центральный',
    address: 'Красный проспект, 77Б, корп. 1',
    rating: 4.9,
    reviewCount: 259,
    status: 'broken_site',
    currentUrl: 'kedr-kozhansk.ru',
    taskSummary: '259 отзывов и медлицензия, но сайт ломается на смартфонах из-за битого редиректа.',
    growthBreakdown:
      '80% пациентов клиники переходят с 2ГИС и Яндекс Карт со смартфона и попадают на пустую страницу. Современный сайт с каталогом оригинальных аппаратов, лицензией и записью по задачам кожи сразу вернёт поток первичных визитов.',
    recommendedFormat: 'Сайт клиники эстетики + прайс',
    estimatedCheck: '145 000 – 210 000 ₽',
    estimatedCheckNumber: 175000,
    phone: '+7 (383) 312-88-40',
    whatsappPhone: '73833128840',
    telegramHandle: 'kedr_kozha_nsk',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Новосибирск%20Красный%20проспект%2077Б',
    auroraColors: ['#8B5CF6', '#38BDF8'],
  },
  // 16. Новосибирск — Автосервис
  {
    id: 'nsk-sibir-hybrid',
    name: 'Сервис гибридов «Сибирь Электро»',
    monogram: 'СЭ',
    niche: 'auto',
    nicheLabel: 'Автосервис',
    keywords: ['автосервис', 'авто', 'гибрид', 'электромобили', 'новосибирск', 'нск', 'лендинг'],
    city: 'Новосибирск',
    district: 'Заельцовский',
    address: 'ул. Дуси Ковальчук, 250',
    rating: 4.9,
    reviewCount: 141,
    status: 'no_site',
    taskSummary: 'Узкий профильный сервис по гибридам и электрокарам без сайта — высокий чек диагностики.',
    growthBreakdown:
      'Владельцы Toyota Hybrid, Zeekr и Voyah в Новосибирске ищут профильный сервис с гарантией на батареи именно через поиск. Чёткий лендинг с прайсом на диагностику и записью в Telegram закроет нишу без высокой конкуренции.',
    recommendedFormat: 'Лендинг сервиса гибридов',
    estimatedCheck: '95 000 – 145 000 ₽',
    estimatedCheckNumber: 120000,
    phone: '+7 (383) 299-41-12',
    whatsappPhone: '73832994112',
    telegramHandle: 'sibir_electro_nsk',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Новосибирск%20Дуси%20Ковальчук%20250',
    auroraColors: ['#0EA5E9', '#10B981'],
  },
  // 17. Краснодар — Недвижимость / Девелопер
  {
    id: 'krd-yug-cottage',
    name: 'Девелопер «Юг-Коттедж»',
    monogram: 'ЮК',
    niche: 'realestate',
    nicheLabel: 'Загородная недвижимость',
    keywords: ['недвижимость', 'коттеджи', 'дома', 'краснодар', 'лендинг', 'директ'],
    city: 'Краснодар',
    district: 'Прикубанский',
    address: 'ул. Красная, 176, лит. 5/1',
    rating: 4.8,
    reviewCount: 138,
    status: 'weak_site',
    currentUrl: 'yug-cottage-krd.ru',
    taskSummary: 'Строят дома с террасами, но на сайте нет интерактивного генплана и видео-обзоров для иногородних.',
    growthBreakdown:
      'Значительная часть покупателей переезжает в Краснодар из других регионов и выбирает посёлок удалённо. Промо-сайт с понятным статусом участков и кнопкой «Записаться на онлайн-показ» ускорит цикл сделки.',
    recommendedFormat: 'Промо-сайт посёлка + генплан',
    estimatedCheck: '190 000 – 280 000 ₽',
    estimatedCheckNumber: 230000,
    phone: '+7 (861) 217-54-30',
    whatsappPhone: '78612175430',
    telegramHandle: 'yugcottage_krd',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Краснодар%20Красная%20176',
    auroraColors: ['#14B8A6', '#10B981'],
  },
  // 18. Сочи — Кофейня и ростерия
  {
    id: 'sochi-more-coffee',
    name: 'Кофейня и ростерия «Море Зерна»',
    monogram: 'МЗ',
    niche: 'food',
    nicheLabel: 'Кофейня и обжарка',
    keywords: ['кофейня', 'кофе', 'еда', 'завтраки', 'сочи', 'адлер', 'лендинг'],
    city: 'Сочи',
    district: 'Центральный',
    address: 'ул. Навагинская, 11, корп. 2',
    rating: 4.9,
    reviewCount: 376,
    status: 'no_site',
    taskSummary: '376 отзывов на Навагинской без сайта — упускают онлайн-продажи зерна и опт для отелей Сочи.',
    growthBreakdown:
      'Туристы и локальные бутик-отели постоянно спрашивают доставку свежеобжаренного зерна, но заказать его онлайн невозможно. Компактный сайт с витриной сортов и разделом B2B-поставок для ресторанов Сочи даст регулярные заказы.',
    recommendedFormat: 'Сайт кофейни + магазин зерна и B2B',
    estimatedCheck: '110 000 – 160 000 ₽',
    estimatedCheckNumber: 135000,
    phone: '+7 (918) 405-72-19',
    whatsappPhone: '79184057219',
    telegramHandle: 'more_zerna_sochi',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Сочи%20Навагинская%2011',
    auroraColors: ['#F59E0B', '#38BDF8'],
  },
  // 19. Сочи — Прокат яхт и катеров
  {
    id: 'sochi-marina-wave',
    name: 'Яхт-чартер «Сочи Бриз»',
    monogram: 'СБ',
    niche: 'sport',
    nicheLabel: 'Прокат яхт и отдых',
    keywords: ['яхты', 'прокат', 'отдых', 'туризм', 'сочи', 'директ', 'лендинг'],
    city: 'Сочи',
    district: 'Морпорт',
    address: 'ул. Войкова, 1, причал 4',
    rating: 4.9,
    reviewCount: 215,
    status: 'running_ads',
    currentUrl: 'sochi-briz-yacht.ru',
    adChannel: 'Яндекс Директ (Аренда яхт Сочи)',
    taskSummary: 'Крутят рекламу на аренду яхт, но сайт перегружен и без выбора катера по вместимости и часам.',
    growthBreakdown:
      'Туристы бронируют прогулки с телефона прямо на набережной — тяжёлый сайт грузится по 7 секунд и сливает бюджет Директа. Лёгкий премиальный каталог флота с мгновенным расчётом цены в WhatsApp кратно повысит бронь.',
    recommendedFormat: 'Каталог яхт + быстрый расчёт прогулки',
    estimatedCheck: '150 000 – 220 000 ₽',
    estimatedCheckNumber: 185000,
    phone: '+7 (988) 231-64-08',
    whatsappPhone: '79882316408',
    telegramHandle: 'sochi_briz_yachts',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Сочи%20Морской%20порт%20Войкова%201',
    auroraColors: ['#0284C7', '#38BDF8'],
  },
  // 20. Самара — Стоматология
  {
    id: 'samara-volga-smile',
    name: 'Стоматология «Волга Смайл»',
    monogram: 'ВС',
    niche: 'medicine',
    nicheLabel: 'Стоматология',
    keywords: ['медицина', 'стоматология', 'клиника', 'самара', 'лендинг'],
    city: 'Самара',
    district: 'Октябрьский',
    address: 'ул. Ново-Садовая, 106Г',
    rating: 4.9,
    reviewCount: 208,
    status: 'no_site',
    taskSummary: '208 отзывов и сильные ортодонты в Самаре, но своего сайта нет — теряют поиск по брекетам и элайнерам.',
    growthBreakdown:
      'Высокочековые направления (элайнеры, имплантация) требуют доверия и разбора кейсов до звонка. Продуманный сайт клиники с фото «до/после», понятной рассрочкой и записью закроет пробел в органике Самары.',
    recommendedFormat: 'Сайт стоматологии + кейсы лечения',
    estimatedCheck: '130 000 – 185 000 ₽',
    estimatedCheckNumber: 155000,
    phone: '+7 (846) 219-44-32',
    whatsappPhone: '78462194432',
    telegramHandle: 'volga_smile_smr',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Самара%20Ново-Садовая%20106Г',
    auroraColors: ['#0EA5E9', '#6366F1'],
  },
  // 21. Самара — Юристы
  {
    id: 'samara-pravo-shield',
    name: 'Юридическая практика «Щит и Право»',
    monogram: 'ЩП',
    niche: 'legal',
    nicheLabel: 'Юридические услуги',
    keywords: ['юристы', 'адвокат', 'право', 'банкротство', 'самара', 'директ'],
    city: 'Самара',
    district: 'Ленинский',
    address: 'ул. Самарская, 146',
    rating: 4.8,
    reviewCount: 94,
    status: 'weak_site',
    currentUrl: 'shield-pravo-smr.ru',
    taskSummary: 'Ведут арбитраж и списание долгов, но сайт выглядит как шаблон 2016 года без выигранных дел.',
    growthBreakdown:
      'В юридической нише визуальная строгость и реальные номера дел решают, позвонит ли предприниматель. Лаконичный сайт с разбором практик и записью на аудит документов выведет бюро в верхний ценовой сегмент.',
    recommendedFormat: 'Корпоративный сайт юрфирмы',
    estimatedCheck: '120 000 – 175 000 ₽',
    estimatedCheckNumber: 145000,
    phone: '+7 (846) 300-71-55',
    whatsappPhone: '78463007155',
    telegramHandle: 'shield_pravo_smr',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Самара%20Самарская%20146',
    auroraColors: ['#6366F1', '#3B82F6'],
  },
  // 22. Тюмень — Ремонт и дизайн интерьеров
  {
    id: 'tyumen-nord-atelier',
    name: 'Студия интерьеров «Северный Дом»',
    monogram: 'СД',
    niche: 'construction',
    nicheLabel: 'Дизайн и ремонт',
    keywords: ['ремонт', 'дизайн', 'интерьер', 'стройка', 'тюмень', 'лендинг'],
    city: 'Тюмень',
    district: 'Центральный',
    address: 'ул. Республики, 143, офис 308',
    rating: 5.0,
    reviewCount: 134,
    status: 'no_site',
    taskSummary: 'Рейтинг 5.0 в Тюмени, но портфолио квартир разбросано по соцсетям — нужен статусный сайт.',
    growthBreakdown:
      'Заказчики ремонта под ключ в новых ЖК Тюмени хотят спокойно посмотреть реализованные квартиры, состав проекта и цену за м². Минималистичный сайт-портфолио с калькулятором стоимости поднимет чек и поток прямых заявок.',
    recommendedFormat: 'Сайт-портфолио + расчёт за м²',
    estimatedCheck: '130 000 – 190 000 ₽',
    estimatedCheckNumber: 160000,
    phone: '+7 (3452) 61-82-40',
    whatsappPhone: '73452618240',
    telegramHandle: 'severny_dom_tmn',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Тюмень%20Республики%20143',
    auroraColors: ['#D97706', '#3B82F6'],
  },
  // 23. Нижний Новгород — Кофейня / Кондитерская
  {
    id: 'nn-oka-roast',
    name: 'Кондитерская и бистро «Стрелка»',
    monogram: 'СТ',
    niche: 'food',
    nicheLabel: 'Кофейня и кондитерская',
    keywords: ['кофейня', 'кондитерская', 'еда', 'торты', 'нижний новгород', 'нн', 'лендинг'],
    city: 'Нижний Новгород',
    district: 'Нижегородский',
    address: 'ул. Рождественская, 24',
    rating: 4.9,
    reviewCount: 289,
    status: 'no_site',
    taskSummary: '289 отзывов на Рождественской без сайта — теряют онлайн-заказы праздничных тортов и десертов.',
    growthBreakdown:
      'Кондитерская принимает заказы на торты вручную в директ, из-за чего менеджер отвечает с задержкой. Аккуратная онлайн-витрина с начинками, весом и быстрым оформлением в Telegram увеличит заказы на праздники.',
    recommendedFormat: 'Витрина кондитерской + конструктор торта',
    estimatedCheck: '95 000 – 145 000 ₽',
    estimatedCheckNumber: 120000,
    phone: '+7 (831) 413-77-28',
    whatsappPhone: '78314137728',
    telegramHandle: 'strelka_bakery_nn',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Нижний%20Новгород%20Рождественская%2024',
    auroraColors: ['#F59E0B', '#EC4899'],
  },
  // 24. Нижний Новгород — Автосервис
  {
    id: 'nn-drive-point',
    name: 'Автотехцентр «Ока Моторс»',
    monogram: 'ОМ',
    niche: 'auto',
    nicheLabel: 'Автосервис',
    keywords: ['автосервис', 'авто', 'ремонт авто', 'нижний новгород', 'нн', 'директ'],
    city: 'Нижний Новгород',
    district: 'Советский',
    address: 'ул. Бекетова, 38А',
    rating: 4.8,
    reviewCount: 192,
    status: 'running_ads',
    currentUrl: 'oka-motors-nn.ru',
    adChannel: 'Яндекс Директ (Кузовной и слесарный ремонт)',
    taskSummary: 'Платят за Директ в Нижнем Новгороде, но сайт устарел и не принимает фото повреждений для оценки.',
    growthBreakdown:
      'Владельцы авто хотят прислать 2 фото царапины и за 10 минут узнать цену ремонта. Лёгкий редизайн с формой «Оценка ремонта по фото в WhatsApp/Telegram» резко увеличит долю заявок с рекламы.',
    recommendedFormat: 'Лендинг сервиса + оценка ремонта по фото',
    estimatedCheck: '115 000 – 165 000 ₽',
    estimatedCheckNumber: 140000,
    phone: '+7 (831) 280-95-11',
    whatsappPhone: '78312809511',
    telegramHandle: 'okamotors_nn',
    yandexMapsUrl: 'https://yandex.ru/maps/?text=Нижний%20Новгород%20Бекетова%2038А',
    auroraColors: ['#2563EB', '#38BDF8'],
  },
];

/**
 * Computes internal priority ranking so hottest leads (no site / running ads,
 * high rating, strong review count) always float to the top naturally.
 */
export function computeLeadPriority(b: Business): number {
  const statusWeight = STATUS_META[b.status].priorityBoost;
  const ratingWeight = Math.round((b.rating - 4.0) * 30);
  const reviewWeight = Math.min(35, Math.round(b.reviewCount / 10));
  return statusWeight + ratingWeight + reviewWeight;
}

const STOP_WORDS = new Set([
  'в',
  'во',
  'на',
  'по',
  'для',
  'и',
  'с',
  'кому',
  'сделать',
  'нужен',
  'нужна',
  'нужны',
  'сайт',
  'редизайн',
  'новый',
  'найти',
  'клиента',
  'клиентов',
  'бизнес',
  'компании',
  'город',
  'городе',
]);

/**
 * Light Russian word stemmer so natural queries like
 * «кому сделать лендинг в Екатеринбурге» or «кофейни в Сочи» match accurately.
 */
function stemRuToken(word: string): string {
  const clean = word.toLowerCase().replace(/[^а-яёa-z0-9-]/gi, '');
  if (clean.length <= 3) return clean;
  if (clean.startsWith('екатеринбург') || clean === 'екб') return 'екатеринбург';
  if (clean.startsWith('петербург') || clean.startsWith('питер') || clean === 'спб') return 'петербург';
  if (clean.startsWith('новосибир') || clean === 'нск') return 'новосибир';
  if (clean.startsWith('нижн') || clean.startsWith('новгород') || clean === 'нн') return 'нижний';
  if (clean.startsWith('москв') || clean === 'мск') return 'москв';
  if (clean.startsWith('казан')) return 'казан';
  if (clean.startsWith('химк')) return 'химк';
  if (clean.startsWith('красногорск')) return 'красногорск';
  if (clean.startsWith('краснодар')) return 'краснодар';
  if (clean.startsWith('соч')) return 'соч';
  if (clean.startsWith('самар')) return 'самар';
  if (clean.startsWith('тюмен')) return 'тюмен';
  if (clean.startsWith('кофе')) return 'кофе';
  if (clean.startsWith('авто') || clean.startsWith('детейл')) return clean.slice(0, 4);
  if (clean.startsWith('стомат')) return 'стомат';
  if (clean.startsWith('лендинг')) return 'лендинг';
  if (clean.startsWith('ремонт')) return 'ремонт';
  if (clean.startsWith('строй')) return 'строй';
  if (clean.startsWith('салон') || clean.startsWith('бьюти') || clean.startsWith('космет')) return clean.slice(0, 5);
  return clean.length > 5 ? clean.slice(0, -1) : clean;
}

export function searchAndRankBusinesses(list: Business[], rawQuery: string): Business[] {
  const sortedBase = [...list].sort((a, b) => computeLeadPriority(b) - computeLeadPriority(a));
  const trimmed = rawQuery.trim();
  if (!trimmed) return sortedBase;

  const rawTokens = trimmed
    .toLowerCase()
    .split(/[\s,.;:!?]+/)
    .filter(Boolean);

  const meaningful = rawTokens.filter((t) => !STOP_WORDS.has(t));
  const tokens = (meaningful.length > 0 ? meaningful : rawTokens).map(stemRuToken);

  const scored = sortedBase
    .map((biz) => {
      const haystack = [
        biz.name,
        biz.city,
        biz.district ?? '',
        biz.nicheLabel,
        biz.taskSummary,
        biz.recommendedFormat,
        STATUS_META[biz.status].label,
        ...biz.keywords,
      ]
        .join(' ')
        .toLowerCase();

      let matchedCount = 0;
      let exactCityBonus = 0;

      for (const t of tokens) {
        if (haystack.includes(t)) {
          matchedCount += 1;
          if (biz.city.toLowerCase().includes(t)) {
            exactCityBonus += 25;
          }
        }
      }

      if (matchedCount === 0) return null;

      // Require all meaningful tokens to match when <= 2 tokens, or strong majority otherwise
      const required = tokens.length <= 2 ? tokens.length : Math.ceil(tokens.length * 0.65);
      if (matchedCount < required) return null;

      return {
        biz,
        score: matchedCount * 40 + exactCityBonus + computeLeadPriority(biz),
      };
    })
    .filter((item): item is { biz: Business; score: number } => item !== null)
    .sort((a, b) => b.score - a.score);

  return scored.map((s) => s.biz);
}
