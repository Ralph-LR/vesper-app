import { Business, OfferTemplate, UserProfile } from '../types';

export const OFFER_TEMPLATES: OfferTemplate[] = [
  {
    id: 'no-site-warm',
    title: 'Сильный рейтинг без сайта',
    tag: 'Нет сайта',
    bestFor: 'no_site',
    description: 'Мягкий заход через похвалу рейтинга на Картах и понятную выгоду запуска лендинга.',
    body: `Здравствуйте! Нашёл «{{company}}» в {{location}} — впечатлил рейтинг {{rating}} и {{reviews}} отзывов на Картах.

Заметил, что у вас пока нет своего сайта: часть клиентов из Яндекс Поиска и вечерних запросов просто уходит к конкурентам с готовым прайсом и записью.

Я {{role}} — {{sender}}. Могу за 2 дня собрать для «{{company}}» бесплатный интерактивный прототип первого экрана под ваш формат ({{format}}), чтобы вы вживую увидели, как это может работать. Подскажите, кому лучше отправить превью?`,
  },
  {
    id: 'ads-conversion',
    title: 'Оптимизация сайта под рекламу',
    tag: 'Льёт трафик',
    bestFor: 'running_ads',
    description: 'Точечный оффер для компаний, которые уже платят за Яндекс Директ, но теряют заявки.',
    body: `Добрый день! Увидел рекламу «{{company}}» в поиске по {{city}} и посмотрел текущий сайт{{currentUrlLine}}.

Вы уже привлекаете целевой трафик, но на мобильном экране теряется часть заявок: {{mainIssue}}

Меня зовут {{sender}}, я {{role}}. Могу записать короткий 2-минутный разбор с 3 конкретными точками роста конверсии для «{{company}}» — без воды и обязательств. Отправить сюда?`,
  },
  {
    id: 'redesign-broken',
    title: 'Обновление слабого / сломанного сайта',
    tag: 'Редизайн',
    bestFor: 'weak_site',
    description: 'Деликатное предложение обновить устаревший или неработающий сайт без критики в лоб.',
    body: `Здравствуйте! Посмотрел карточку «{{company}}» ({{location}}) — отличная репутация, {{rating}} ★ и {{reviews}} отзывов.

Перешёл на сайт{{currentUrlLine}}, и со смартфона он сейчас проигрывает реальному уровню вашего сервиса: {{mainIssue}}

Я {{sender}}, {{role}}. Специализируюсь на аккуратных современных сайтах для локального бизнеса ({{format}}). Если актуально обновить подачу и добавить быструю запись в WhatsApp/Telegram — могу показать пару похожих кейсов и ориентир по срокам.`,
  },
  {
    id: 'short-ping',
    title: 'Короткий пинг в мессенджер',
    tag: 'Быстрый старт',
    bestFor: 'any',
    description: 'Лаконичное сообщение на 3 строки с высокой долей ответов в WhatsApp и Telegram.',
    body: `Добрый день! Пишу по поводу «{{company}}» в {{city}}. Видел ваш рейтинг {{rating}} на Картах — классные отзывы.

Подскажите, вы сейчас рассматриваете запуск или обновление сайта ({{format}})? Я {{sender}}, могу прислать короткую идею и 2 примера работ под вашу нишу.`,
  },
];

export function selectBestTemplateForBusiness(business: Business): OfferTemplate {
  if (business.status === 'no_site') {
    return OFFER_TEMPLATES[0];
  }
  if (business.status === 'running_ads') {
    return OFFER_TEMPLATES[1];
  }
  if (business.status === 'broken_site' || business.status === 'weak_site') {
    return OFFER_TEMPLATES[2];
  }
  return OFFER_TEMPLATES[3];
}

export function renderOfferText(
  template: OfferTemplate,
  business: Business | null,
  profile: UserProfile
): string {
  const company = business ? business.name : 'Студия Детейлинга';
  const city = business ? business.city : 'Москве';
  const location = business
    ? business.district
      ? `${business.city}, р-н ${business.district}`
      : business.city
    : 'Москве (Даниловский)';
  const rating = business ? business.rating.toFixed(1) : '4.9';
  const reviews = business ? String(business.reviewCount) : '189';
  const format = business
    ? business.recommendedFormat.toLowerCase()
    : 'лендинг с прайсом и онлайн-записью';
  const currentUrlLine = business?.currentUrl ? ` (${business.currentUrl})` : '';
  const mainIssue = business?.auditPoints[0]
    ? `${business.auditPoints[0].title.toLowerCase()} — ${business.auditPoints[0].detail.charAt(0).toLowerCase()}${business.auditPoints[0].detail.slice(1)}`
    : 'на мобильном устройстве сложно быстро оставить заявку и посмотреть цены.';

  const role = profile.senderRole?.trim() || 'веб-дизайнер и разработчик';
  const sender = profile.name?.trim() || 'Алексей';

  return template.body
    .replaceAll('{{company}}', company)
    .replaceAll('{{city}}', city)
    .replaceAll('{{location}}', location)
    .replaceAll('{{rating}}', rating)
    .replaceAll('{{reviews}}', reviews)
    .replaceAll('{{format}}', format)
    .replaceAll('{{currentUrlLine}}', currentUrlLine)
    .replaceAll('{{mainIssue}}', mainIssue)
    .replaceAll('{{role}}', role)
    .replaceAll('{{sender}}', sender);
}
