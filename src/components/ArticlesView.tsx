import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  FileSignature,
  FileText,
  Presentation,
  Send,
  X,
} from 'lucide-react';
import { Article, ArticleTag } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

export interface ArticlesViewProps {
  articles: Article[];
  onPublishArticle: (params: {
    title: string;
    tag: ArticleTag;
    body: string;
    imageFile?: File | null;
    attachmentFile?: File | null;
  }) => Promise<{ error?: string }>;
  onOpenUserProfile: (username: string) => void;
  onNotify: (message: string) => void;
}

type DocumentCategory = 'Договоры' | 'Брифы' | 'Коммерческие предложения';
type FilterCategory = 'Все' | DocumentCategory;

interface DealTemplate {
  id: string;
  category: DocumentCategory;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  meta: string;
  metaEn: string;
  fileName: string;
  variables: string[];
  icon: 'contract' | 'brief' | 'proposal' | 'checklist';
  content: string;
}

const FILTER_CATEGORIES: FilterCategory[] = [
  'Все',
  'Договоры',
  'Брифы',
  'Коммерческие предложения',
];

const DEAL_TEMPLATES: DealTemplate[] = [
  {
    id: 'tpl-contract-website',
    category: 'Договоры',
    title: 'Договор на разработку сайта (для самозанятого и ИП)',
    titleEn: 'Website development contract (freelancer & sole proprietor)',
    description:
      'Понятный договор без лишней канцелярщины: предмет работ, оплата 50% предоплата / 50% после сдачи, 2 круга правок, сроки и передача прав.',
    descriptionEn:
      'Clear plain-language contract: scope of work, 50% upfront / 50% on launch payment, 2 revision rounds, timeline, and IP transfer.',
    meta: 'Самозанятый / ИП · 7 разделов',
    metaEn: 'Freelancer / LLC · 7 sections',
    fileName: 'dogovor-razrabotka-saita-vesperx.txt',
    variables: ['[Исполнитель]', '[Заказчик]', '[Стоимость]', '[Срок]'],
    icon: 'contract',
    content: `ДОГОВОР ОКАЗАНИЯ УСЛУГ ПО РАЗРАБОТКЕ САЙТА № ___

г. [Город]                                                        «___» ___________ 2026 г.

[Исполнитель] (далее — «Исполнитель»), действующий в качестве плательщика налога на профессиональный доход (самозанятый) / ИП, с одной стороны, и [Заказчик] (далее — «Заказчик»), с другой стороны, заключили настоящий Договор о нижеследующем:

1. ПРЕДМЕТ ДОГОВОРА
1.1. Исполнитель обязуется разработать и запустить веб-сайт для компании «[Компания]» (далее — «Сайт») в соответствии с согласованной структурой и брифом, а Заказчик обязуется принять результат работ и оплатить его.
1.2. В базовый объём работ входит:
— проектирование структуры и адаптивного дизайна (ПК и смартфоны);
— вёрстка и подключение форм обратной связи (Telegram / WhatsApp / почта);
— базовая техническая настройка (SSL-сертификат, favicon, OpenGraph, подключение Яндекс Метрики);
— публикация Сайта на домене и хостинге Заказчика.

2. СТОИМОСТЬ РАБОТ И ПОРЯДОК ОПЛАТЫ
2.1. Общая стоимость разработки Сайта составляет [Стоимость] рублей (НДС не облагается).
2.2. Оплата производится в два этапа (50 / 50):
— Этап 1 (предоплата 50%): оплачивается Заказчиком в течение 2 рабочих дней с момента подписания Договора. Исполнитель приступает к работе после поступления предоплаты.
— Этап 2 (остаток 50%): оплачивается Заказчиком после демонстрации готового Сайта на тестовой ссылке, до переноса на основной домен и передачи доступов.
2.3. На каждую оплату Исполнитель формирует и направляет Заказчику официальный чек (приложение «Мой налог» / счёт ИП).

3. СРОКИ ВЫПОЛНЕНИЯ
3.1. Общий срок разработки составляет [Срок] рабочих дней с момента получения предоплаты и заполненного брифа (фото, прайс, контакты).
3.2. Если Заказчик задерживает передачу материалов или согласование этапа более чем на 2 рабочих дня, срок сдачи пропорционально сдвигается.

4. ПРАВКИ И СОГЛАСОВАНИЕ
4.1. В стоимость Договора включено 2 (два) раунда правок на этапе готового макета/прототипа в рамках исходного брифа.
4.2. Правки оформляются Заказчиком единым списком в Telegram или на почту.
4.3. Изменение концепции, добавление новых разделов, калькуляторов или функций вне исходного брифа согласуются и оплачиваются отдельно.

5. ПРИЁМКА РАБОТ И ПЕРЕДАЧА ПРАВ
5.1. По завершении работ Исполнитель отправляет ссылку на готовый Сайт. Заказчик проверяет результат в течение 3 рабочих дней и направляет подтверждение либо список правок.
5.2. После получения финальной оплаты Исполнитель переносит Сайт на домен Заказчика и передаёт все доступы. Исключительные права на разработанный Сайт переходят к Заказчику в полном объёме с момента полной оплаты.

6. ОТВЕТСТВЕННОСТЬ И РАСТОРЖЕНИЕ
6.1. Заказчик гарантирует наличие прав на передаваемые Исполнителю фотографии, логотипы и тексты.
6.2. При отказе Заказчика от проекта по собственной инициативе после старта работ предоплата за фактически выполненный объём (прототип, дизайн, вёрстка) не возвращается.

7. РЕКВИЗИТЫ И ПОДПИСИ СТОРОН

Исполнитель: [Исполнитель]
ИНН: [ИНН Исполнителя]
Телефон / Telegram: [Контакт Исполнителя]
Подпись: ___________________

Заказчик: [Заказчик]
Компания / ИНН: [Компания]
Телефон / Telegram: [Контакт Заказчика]
Подпись: ___________________`,
  },
  {
    id: 'tpl-express-brief',
    category: 'Брифы',
    title: 'Экспресс-бриф для клиента в Telegram / WhatsApp',
    titleEn: 'Express client brief for Telegram / WhatsApp',
    description:
      '7 коротких вопросов простыми словами — без таблиц и сложных анкет. Клиент отвечает текстом или голосовым за 5 минут прямо в чате.',
    descriptionEn:
      '7 short plain-English questions with no clunky forms. Clients reply by text or voice note in 5 minutes right inside chat.',
    meta: '7 вопросов · Для мессенджера',
    metaEn: '7 questions · Messenger-ready',
    fileName: 'express-brief-telegram-whatsapp.txt',
    variables: ['[Заказчик]', '[Компания]', '[Город]'],
    icon: 'brief',
    content: `[Заказчик], чтобы я не тратил ваше время на длинные анкеты и сразу собрал сильную структуру сайта для «[Компания]», ответьте, пожалуйста, коротко на 7 вопросов (можно текстом или голосовыми прямо здесь):

1. Главные услуги и средний чек
Какие 2–3 услуги или направления приносят вам основную выручку и на что делаем главный акцент на сайте? Какой примерный средний чек или диапазон цен?

2. География работы
Вы работаете по всему городу [Город] или по конкретному району / с выездом по области?

3. Ваши сильные стороны (почему выбирают вас)
Чем вы объективно отличаетесь от конкурентов? Например: гарантия, опыт мастеров, скорость, прозрачная смета, собственное оборудование, удобное расположение.

4. Конкуренты и ориентиры
Есть ли 2–3 сайта конкурентов или просто компании из вашей сферы, которые вам нравятся визуально? Если есть ссылки — скиньте, если нет — подберу сам.

5. Главное действие на сайте
Как вам удобнее получать заявки: звонок, сообщение в Telegram/WhatsApp, запись на конкретное время или заявка на расчёт стоимости?

6. Фотографии и материалы
Есть ли живые фото работ, мастеров, офиса/помещения и логотип? (Живые фото на сайте всегда повышают доверие и конверсию.)

7. Контакты и график работы
Напишите, пожалуйста, точный адрес, часы работы, номер телефона и ник/ссылку на Telegram или WhatsApp, куда будем вести заявки с сайта.

Как только получу ответы — подготовлю первый экран и структуру сайта, чтобы вы сразу увидели, как это будет выглядеть.`,
  },
  {
    id: 'tpl-proposal-local',
    category: 'Коммерческие предложения',
    title: 'Структура КП для локального бизнеса без сайта',
    titleEn: 'Sales proposal structure for local businesses',
    description:
      'Готовое коммерческое предложение для компаний с хорошим рейтингом на картах: почему бизнес теряет заявки из поиска и 3 понятных тарифа.',
    descriptionEn:
      'Ready-to-send proposal for high-rated map businesses: why they lose search leads and 3 clear pricing tiers.',
    meta: '4 блока · 3 тарифа на выбор',
    metaEn: '4 blocks · 3 pricing tiers',
    fileName: 'kp-lokalnyi-biznes-bez-saita.txt',
    variables: ['[Заказчик]', '[Компания]', '[Город]', '[Стоимость]', '[Срок]', '[Исполнитель]'],
    icon: 'proposal',
    content: `КОММЕРЧЕСКОЕ ПРЕДЛОЖЕНИЕ
Разработка сайта для «[Компания]» ([Город])

Здравствуйте, [Заказчик]!
Изучил карточку вашей компании на картах — у вас уже сформирована отличная репутация и доверие клиентов, но сейчас бизнес недополучает часть горячих заявок из-за отсутствия собственного сайта.

ПОЧЕМУ СВОЙ САЙТ НУЖЕН ДАЖЕ ПРИ ВЫСОКОМ РЕЙТИНГЕ НА КАРТАХ
1. Поиск в Яндексе и Google. Значительная часть клиентов ищет услугу в браузере, сравнивает 3–4 сайта с понятным прайсом и примерами работ и оставляет заявку там, где быстрее поняли цену и условия.
2. Потеря на этапе сравнения. Когда клиент переходит из карт и не видит сайта, он часто уходит к конкуренту, у которого подробно расписаны услуги, фото «до/после» и есть кнопка быстрой записи.
3. Прямые заявки без комиссий. Сайт работает круглосуточно, собирает заявки напрямую в ваш Telegram/WhatsApp и служит базой для запуска рекламы в любой момент.

ЧТО ВЫ ПОЛУЧИТЕ В РЕЗУЛЬТАТЕ
— Современный быстрый сайт с идеальным отображением на смартфонах (80% локального трафика — мобильный).
— Упаковку ваших ключевых услуг, прозрачный блок цен и живые отзывы клиентов с карт.
— Прямые кнопки связи в один клик: Telegram, WhatsApp, звонок и форма быстрого расчёта.
— Базовую SEO-подготовку под запросы в г. [Город] и подключённую Яндекс Метрику.

ВАРИАНТЫ ЗАПУСКА (3 ТАРИФА)

1. Тариф «Старт» — от [Стоимость] ₽ · [Срок] рабочих дней
— Компактный одностраничный сайт под главную услугу.
— Адаптация под телефоны, блок преимуществ, отзывы, контакты и карта проезда.
— Форма заявки с мгновенным уведомлением в Telegram.

2. Тариф «Бизнес» — оптимальный выбор
— Полноценный сайт-витрина со всеми направлениями и прайс-листом.
— Интерактивный расчёт стоимости или форма подбора услуги для повышения конверсии.
— Галерея работ, ответы на частые вопросы, SEO-структура под [Город] и настройка целей в Метрике.

3. Тариф «Под ключ»
— Всё из тарифа «Бизнес» + написание продающих текстов на основе короткого интервью.
— Подключение домена, корпоративной почты, SSL-сертификата и оформление политики 152-ФЗ.
— Месяц технической поддержки после запуска (обновление цен, фото, акций).

КАК МЫ РАБОТАЕМ
1. Согласуем тариф и за 5 минут заполняем экспресс-бриф в чате.
2. Фиксируем условия и стартуем по предоплате 50%.
3. Показываю готовый сайт на тестовой ссылке, вносим правки.
4. После утверждения оплачиваете остаток 50% — я переношу сайт на ваш домен и передаю все доступы.

Напишите, какой из 3 вариантов вам ближе, и я пришлю ориентировочную структуру первого экрана для «[Компания]».

С уважением,
[Исполнитель]`,
  },
  {
    id: 'tpl-prelaunch-checklist',
    category: 'Брифы',
    title: 'Чек-лист перед сдачей сайта клиенту',
    titleEn: 'Pre-launch QA checklist before handover',
    description:
      'Финальная проверка перед отправкой ссылки заказчику: мобильная вёрстка, заявки в Telegram/WhatsApp, SSL, Метрика, превью и скорость.',
    descriptionEn:
      'Final verification before sending the link: mobile layout, Telegram/WhatsApp forms, SSL, analytics, OG previews, and speed.',
    meta: '6 блоков · 24 пункта проверки',
    metaEn: '6 sections · 24 checkpoints',
    fileName: 'checklist-pered-sdachei-saita.txt',
    variables: ['[Компания]', '[Домен]', '[Исполнитель]'],
    icon: 'checklist',
    content: `ЧЕК-ЛИСТ ПЕРЕД СДАЧЕЙ САЙТА КЛИЕНТУ
Проект: «[Компания]» · Домен: [Домен]
Проверил: [Исполнитель]

1. МОБИЛЬНАЯ ВЕРСИЯ И ВЁРСТКА
[ ] Сайт проверен на ширине 375px, 390px, 768px и 1440px — нигде нет горизонтального скролла.
[ ] Тексты читаются без приближения, кнопки удобно нажимать пальцем (высота от 44px).
[ ] Все номера телефонов обёрнуты в кликабельный tel:, почта — в mailto:.
[ ] Нет обрезанных заголовков, наезжающих блоков и «рыбного» текста.

2. ФОРМЫ ЗАЯВОК И МЕССЕНДЖЕРЫ
[ ] Проведена тестовая отправка КАЖДОЙ формы на сайте — заявка реально дошла клиенту.
[ ] Уведомления настроены в Telegram / WhatsApp / почту и содержат имя, телефон и источник.
[ ] После отправки формы показывается понятный статус успеха (кнопка не зависает).
[ ] Кнопки Telegram и WhatsApp открывают правильный контакт с предзаполненным приветствием.
[ ] Под формами есть ссылка на политику обработки персональных данных (152-ФЗ).

3. ДОМЕН, SSL И ТЕХНИЧЕСКАЯ ЧАСТЬ
[ ] Установлен и активен SSL-сертификат (сайт открывается по https:// без предупреждений).
[ ] Настроен 301-редирект с http:// на https:// и с www на основное зеркало.
[ ] Настроена аккуратная страница 404 с кнопкой возврата на главную.
[ ] Проверены все внешние ссылки, соцсети и виджет карты проезда.

4. АНАЛИТИКА И КОНВЕРСИИ
[ ] Установлен счётчик Яндекс Метрики (номер счётчика передан клиенту).
[ ] Включён Вебвизор и карта кликов.
[ ] Настроены цели: отправка формы, клик по телефону, клик по Telegram и WhatsApp.

5. SEO И ПРЕВЬЮ В МЕССЕНДЖЕРАХ
[ ] Заполнены уникальные теги <title> и <meta name="description"> с упоминанием города и услуги.
[ ] Загружен чёткий favicon (отображается во вкладке браузера и в выдаче).
[ ] Настроены OpenGraph-теги (og:title, og:description, og:image) — ссылка красиво раскрывается при отправке в Telegram и WhatsApp.
[ ] Прописаны robots.txt и sitemap.xml.

6. СКОРОСТЬ И ПЕРЕДАЧА ДОСТУПОВ
[ ] Изображения сжаты (WebP/оптимизированный JPG), первый экран загружается быстро.
[ ] В консоли браузера нет критических ошибок JS и битых картинок (404).
[ ] Клиенту подготовлен короткий список всех доступов: регистратор домена, хостинг, Яндекс Метрика.`,
  },
];

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function downloadTxtFile(fileName: string, content: string): void {
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderHighlightedLine(line: string): React.ReactNode {
  const trimmed = line.trim();
  const isCheckboxLine = trimmed.startsWith('[ ] ');

  const renderVariables = (segment: string, keyPrefix: string) => {
    const parts = segment.split(/(\[[^\]\n]{2,42}\])/g);
    return parts.map((part, idx) => {
      if (part.startsWith('[') && part.endsWith(']') && part.length > 3) {
        return (
          <span
            key={`${keyPrefix}-${idx}`}
            className="mx-0.5 inline-block rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[12px] font-medium text-amber-200"
          >
            {part}
          </span>
        );
      }
      return <React.Fragment key={`${keyPrefix}-${idx}`}>{part}</React.Fragment>;
    });
  };

  if (isCheckboxLine) {
    return (
      <span className="flex items-start gap-2.5 py-0.5">
        <span
          aria-hidden="true"
          className="mt-1 inline-block h-3.5 w-3.5 shrink-0 rounded-[3px] border border-neutral-600 bg-[#121212]"
        />
        <span>{renderVariables(trimmed.slice(4), 'cb')}</span>
      </span>
    );
  }

  return renderVariables(line, 'ln');
}

function renderTemplateIcon(icon: DealTemplate['icon']) {
  switch (icon) {
    case 'contract':
      return <FileSignature className="h-4 w-4 text-neutral-200" />;
    case 'brief':
      return <Send className="h-4 w-4 text-neutral-200" />;
    case 'proposal':
      return <Presentation className="h-4 w-4 text-neutral-200" />;
    case 'checklist':
      return <CheckSquare className="h-4 w-4 text-neutral-200" />;
  }
}

const DocumentMiniPreview: React.FC<{ icon: DealTemplate['icon']; isEn: boolean }> = ({
  icon,
  isEn,
}) => {
  if (icon === 'contract') {
    return (
      <div
        aria-hidden="true"
        className="relative mb-4 h-[116px] overflow-hidden rounded-xl border border-white/[0.07] bg-gradient-to-br from-[#0b0b0e] via-[#101014] to-[#0a0a0d] p-3.5"
      >
        <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-white/45" />
            <span className="font-mono text-[10px] tracking-[0.12em] text-neutral-300">
              {isEn ? 'SERVICE AGREEMENT · RU' : 'ДОГОВОР ПОДРЯДА · РФ'}
            </span>
          </div>
          <span className="rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9.5px] text-neutral-400">
            50% / 50%
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-[1.35fr_0.65fr] gap-2.5">
          <div className="space-y-1.5">
            <div className="h-1.5 w-4/5 rounded-full bg-white/20" />
            <div className="h-1.5 w-full rounded-full bg-white/[0.08]" />
            <div className="h-1.5 w-5/6 rounded-full bg-white/[0.08]" />
            <div className="h-1.5 w-2/3 rounded-full bg-white/[0.06]" />
          </div>
          <div className="flex flex-col justify-between rounded-lg border border-white/[0.07] bg-white/[0.025] p-2">
            <span className="font-mono text-[9px] text-neutral-400">
              {isEn ? 'ACT · IP' : 'АКТ · ПРАВА'}
            </span>
            <div className="mt-2 flex items-center justify-between">
              <div className="h-1 w-9 rounded-full bg-white/25" />
              <div className="h-3.5 w-3.5 rounded-full border border-emerald-400/40 bg-emerald-400/15" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (icon === 'brief') {
    return (
      <div
        aria-hidden="true"
        className="relative mb-4 h-[116px] overflow-hidden rounded-xl border border-white/[0.07] bg-gradient-to-br from-[#0b0b0e] via-[#101014] to-[#0a0a0d] p-3.5"
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 self-start rounded-lg rounded-bl-sm border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5">
            <span className="font-mono text-[9.5px] text-sky-300">01</span>
            <span className="text-[10.5px] text-neutral-300">
              {isEn ? 'Core services & avg ticket?' : 'Главные услуги и средний чек?'}
            </span>
          </div>
          <div className="flex items-center gap-2 self-end rounded-lg rounded-br-sm border border-[#0088cc]/30 bg-[#0088cc]/15 px-2.5 py-1.5">
            <span className="text-[10.5px] text-sky-200">
              {isEn ? 'Detailing, polishing · 35k ₽' : 'Детейлинг, полировка · чек 35 тыс. ₽'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1">
              {[5, 10, 7, 13, 8, 12, 6, 9, 5].map((h, i) => (
                <span
                  key={i}
                  style={{ height: `${h}px` }}
                  className="w-[2.5px] rounded-full bg-white/30"
                />
              ))}
              <span className="ml-1.5 font-mono text-[9.5px] text-neutral-500">
                {isEn ? '7 questions · 5 min' : '10 вопросов · 5 мин'}
              </span>
            </div>
            <span className="font-mono text-[9.5px] text-neutral-400">TG / WA</span>
          </div>
        </div>
      </div>
    );
  }

  if (icon === 'proposal') {
    return (
      <div
        aria-hidden="true"
        className="relative mb-4 h-[116px] overflow-hidden rounded-xl border border-white/[0.07] bg-gradient-to-br from-[#0b0b0e] via-[#101014] to-[#0a0a0d] p-3"
      >
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[9.5px] tracking-[0.1em] text-neutral-400">
            {isEn ? 'SALES PROPOSAL · 3 TIERS' : 'КОММЕРЧЕСКОЕ ПРЕДЛОЖЕНИЕ · 3 ТАРИФА'}
          </span>
          <span className="h-1.5 w-10 rounded-full bg-white/20" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] p-2">
            <p className="text-[9.5px] font-medium text-neutral-400">
              {isEn ? 'Start' : 'Старт'}
            </p>
            <div className="mt-1.5 h-1.5 w-3/4 rounded-full bg-white/20" />
            <div className="mt-1.5 h-1 w-full rounded-full bg-white/[0.08]" />
            <div className="mt-1 h-1 w-4/5 rounded-full bg-white/[0.08]" />
          </div>
          <div className="rounded-lg border border-white/25 bg-white/[0.08] p-2 shadow-[0_0_20px_rgba(255,255,255,0.06)]">
            <div className="flex items-center justify-between">
              <p className="text-[9.5px] font-semibold text-white">
                {isEn ? 'Business' : 'Бизнес'}
              </p>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </div>
            <div className="mt-1.5 h-1.5 w-4/5 rounded-full bg-white/45" />
            <div className="mt-1.5 h-1 w-full rounded-full bg-white/20" />
            <div className="mt-1 h-1 w-5/6 rounded-full bg-white/20" />
          </div>
          <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] p-2">
            <p className="text-[9.5px] font-medium text-neutral-400">
              {isEn ? 'Turnkey' : 'Под ключ'}
            </p>
            <div className="mt-1.5 h-1.5 w-3/4 rounded-full bg-white/20" />
            <div className="mt-1.5 h-1 w-full rounded-full bg-white/[0.08]" />
            <div className="mt-1 h-1 w-4/5 rounded-full bg-white/[0.08]" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="relative mb-4 h-[116px] overflow-hidden rounded-xl border border-white/[0.07] bg-gradient-to-br from-[#0b0b0e] via-[#101014] to-[#0a0a0d] p-3.5"
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-[9.5px] tracking-[0.1em] text-neutral-400">
          {isEn ? 'PRE-LAUNCH CHECK' : 'ПРОВЕРКА ПЕРЕД РЕЛИЗОМ'}
        </span>
        <span className="font-mono text-[9.5px] text-emerald-400">12 / 12 OK</span>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        {(isEn
          ? ['SSL & redirects', 'TG lead forms', 'Privacy policy', 'SEO & OG tags', 'Analytics', 'Mobile 360px']
          : ['SSL и редирект', 'Формы в TG', 'Политика 152-ФЗ', 'SEO и OG-теги', 'Яндекс.Метрика', 'Адаптив 360px']
        ).map((item) => (
          <div key={item} className="flex items-center gap-1.5">
            <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border border-emerald-400/35 bg-emerald-400/15">
              <Check className="h-2.5 w-2.5 text-emerald-400" strokeWidth={2.5} />
            </span>
            <span className="truncate text-[10.5px] text-neutral-300">{item}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ArticlesView: React.FC<ArticlesViewProps> = ({ onNotify }) => {
  const { language, copy } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<FilterCategory>('Все');
  const [activeDoc, setActiveDoc] = useState<DealTemplate | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const categoryLabels: Record<FilterCategory, string> = {
    Все: copy.documents.filterAll,
    Договоры: copy.documents.filterContracts,
    Брифы: copy.documents.filterBriefs,
    'Коммерческие предложения': copy.documents.filterProposals,
  };

  const visibleTemplates = useMemo(() => {
    if (selectedCategory === 'Все') return DEAL_TEMPLATES;
    return DEAL_TEMPLATES.filter((tpl) => tpl.category === selectedCategory);
  }, [selectedCategory]);

  const categoryCounts = useMemo(() => {
    const counts: Record<FilterCategory, number> = {
      Все: DEAL_TEMPLATES.length,
      Договоры: 0,
      Брифы: 0,
      'Коммерческие предложения': 0,
    };
    for (const tpl of DEAL_TEMPLATES) {
      counts[tpl.category] += 1;
    }
    return counts;
  }, []);

  useEffect(() => {
    if (!activeDoc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveDoc(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDoc]);

  const handleCopy = async (tpl: DealTemplate, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const ok = await copyTextToClipboard(tpl.content);
    if (ok) {
      setCopiedId(tpl.id);
      onNotify(
        language === 'en'
          ? `Template "${tpl.title}" copied`
          : `Шаблон «${tpl.title}» скопирован`
      );
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === tpl.id ? null : prev));
      }, 2000);
    } else {
      onNotify(
        language === 'en'
          ? 'Could not copy text — select manually'
          : 'Не удалось скопировать текст — выделите его вручную'
      );
    }
  };

  const handleDownload = (tpl: DealTemplate, e?: React.MouseEvent) => {
    e?.stopPropagation();
    downloadTxtFile(tpl.fileName, tpl.content);
    onNotify(
      language === 'en'
        ? `Downloaded ${tpl.fileName}`
        : `Файл ${tpl.fileName} скачан`
    );
  };

  return (
    <div className="min-h-[calc(100vh-56px)] pb-24 text-neutral-100 md:pb-12">
      <div className="mx-auto max-w-[1200px] px-4 pt-7 sm:px-6 lg:px-8">
        {/* Page Header */}
        <header className="border-b border-white/[0.08] pb-6">
          <h1 className="font-display text-[24px] font-semibold tracking-[-0.025em] text-white sm:text-[28px]">
            {copy.documents.title}
          </h1>
          <p className="mt-1.5 max-w-[700px] text-[14px] leading-relaxed text-neutral-400">
            {copy.documents.subtitle}
          </p>

          {/* Category Filter Chips */}
          <div
            role="tablist"
            aria-label={copy.documents.title}
            className="mt-5 flex flex-wrap items-center gap-2"
          >
            {FILTER_CATEGORIES.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedCategory(category)}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'border-white bg-white text-black'
                      : 'border-white/[0.08] bg-[#111113]/85 text-neutral-400 backdrop-blur-xl hover:border-white/20 hover:text-white'
                  }`}
                >
                  <span>{categoryLabels[category]}</span>
                  <span
                    className={`font-mono text-[11px] ${
                      isActive ? 'text-black/65' : 'text-neutral-500'
                    }`}
                  >
                    {categoryCounts[category]}
                  </span>
                </button>
              );
            })}
          </div>
        </header>

        {/* Templates Grid */}
        <section
          aria-label={language === 'en' ? 'Document templates list' : 'Список шаблонов документов'}
          className="mt-6 grid gap-4 md:grid-cols-2"
        >
          {visibleTemplates.map((tpl) => {
            const isCopied = copiedId === tpl.id;
            return (
              <article
                key={tpl.id}
                onClick={() => setActiveDoc(tpl)}
                className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111113]/85 p-5 backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_18px_46px_rgba(0,0,0,0.42)] transition-all duration-200 hover:-translate-y-[1px] hover:border-white/[0.16] hover:bg-[#141418]/90"
              >
                <div>
                  {/* Stylized Graphic Document Mini-Preview */}
                  <DocumentMiniPreview icon={tpl.icon} isEn={language === 'en'} />

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#09090b]/85">
                        {renderTemplateIcon(tpl.icon)}
                      </span>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px]">
                        <span className="font-medium text-neutral-200">{categoryLabels[tpl.category]}</span>
                        <span aria-hidden="true" className="text-neutral-600">
                          ·
                        </span>
                        <span className="text-neutral-500">
                          {language === 'en' ? tpl.metaEn : tpl.meta}
                        </span>
                      </div>
                    </div>
                  </div>

                  <h2 className="mt-3.5 font-display text-[17px] font-semibold leading-snug tracking-[-0.015em] text-white group-hover:text-white">
                    {language === 'en' ? tpl.titleEn : tpl.title}
                  </h2>

                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-neutral-400">
                    {language === 'en' ? tpl.descriptionEn : tpl.description}
                  </p>

                  {/* Highlighted key variables preview */}
                  <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                    {tpl.variables.map((variable) => (
                      <span
                        key={variable}
                        className="rounded border border-white/[0.08] bg-[#09090b]/80 px-2 py-0.5 font-mono text-[11px] text-neutral-400"
                      >
                        {variable}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-4">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveDoc(tpl);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-[12.5px] font-medium text-black transition-colors hover:bg-neutral-200"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>{copy.documents.openBtn}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => void handleCopy(tpl, e)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#09090b]/85 px-3 py-2 text-[12.5px] font-medium text-neutral-200 transition-colors hover:border-white/20 hover:text-white"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          <span>{copy.documents.copiedBtn}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-neutral-400" />
                          <span>{copy.documents.copyBtn}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleDownload(tpl, e)}
                      title={copy.documents.downloadBtn}
                      aria-label={copy.documents.downloadBtn}
                      className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-white/[0.08] bg-[#09090b]/85 text-neutral-400 transition-colors hover:border-white/20 hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </div>

      {/* Document Preview Modal */}
      <AnimatePresence>
        {activeDoc && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setActiveDoc(null)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="doc-preview-title"
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.985 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex max-h-[88vh] w-full max-w-[780px] flex-col overflow-hidden rounded-xl border border-[#27272a] bg-[#121212] shadow-2xl"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-4 border-b border-[#27272a] px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-neutral-400">
                    <span className="font-medium text-neutral-200">{categoryLabels[activeDoc.category]}</span>
                    <span aria-hidden="true" className="text-neutral-600">
                      ·
                    </span>
                    <span>{language === 'en' ? activeDoc.metaEn : activeDoc.meta}</span>
                  </div>
                  <h2
                    id="doc-preview-title"
                    className="mt-1 font-display text-[18px] font-semibold leading-snug text-white sm:text-[20px]"
                  >
                    {language === 'en' ? activeDoc.titleEn : activeDoc.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveDoc(null)}
                  aria-label={copy.documents.closeBtn}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#27272a] bg-[#09090b] text-neutral-400 transition-colors hover:border-neutral-600 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Variables Legend Bar */}
              <div className="flex flex-wrap items-center gap-2 border-b border-[#27272a] bg-[#0c0c0e] px-5 py-2.5 text-[12px] text-neutral-400 sm:px-6">
                <span>{copy.documents.variablesTitle}:</span>
                {activeDoc.variables.map((variable) => (
                  <span
                    key={variable}
                    className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[11px] text-amber-200"
                  >
                    {variable}
                  </span>
                ))}
              </div>

              {/* Readable Formatted Document Content */}
              <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
                <div className="rounded-lg border border-[#27272a] bg-[#09090b] p-4 sm:p-6">
                  <div className="space-y-1.5 text-[13.5px] leading-[1.65] text-neutral-200">
                    {activeDoc.content.split('\n').map((line, index) => {
                      const trimmed = line.trim();
                      if (!trimmed) {
                        return <div key={index} className="h-2.5" />;
                      }

                      const isSectionHeader =
                        /^[0-9]+\.\s[А-ЯЁA-Z\s/(),—-]+$/.test(trimmed) ||
                        /^[А-ЯЁA-Z0-9\s№«»()—-]{12,}$/.test(trimmed);

                      if (isSectionHeader) {
                        return (
                          <div
                            key={index}
                            className="pt-1 font-display text-[13px] font-semibold tracking-[0.01em] text-white"
                          >
                            {renderHighlightedLine(line)}
                          </div>
                        );
                      }

                      return (
                        <div key={index} className="whitespace-pre-wrap break-words text-neutral-300">
                          {renderHighlightedLine(line)}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Modal Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#27272a] bg-[#121212] px-5 py-4 sm:px-6">
                <span className="font-mono text-[11.5px] text-neutral-500">
                  {activeDoc.fileName}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownload(activeDoc)}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#27272a] bg-[#09090b] px-4 py-2 text-[13px] font-medium text-neutral-200 transition-colors hover:border-neutral-600 hover:text-white"
                  >
                    <Download className="h-4 w-4 text-neutral-400" />
                    <span>{copy.documents.downloadBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopy(activeDoc)}
                    className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200"
                  >
                    {copiedId === activeDoc.id ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-600" />
                        <span>{copy.documents.copiedBtn}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>{copy.documents.copyBtn}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
