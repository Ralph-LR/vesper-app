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
  broken_site: {
    label: 'Сайт не работает',
    textClass: 'text-rose-300',
    dotColor: '#FB7185',
    priorityBoost: 34,
  },
  weak_site: {
    label: 'Слабый сайт',
    textClass: 'text-neutral-300',
    dotColor: '#D4D4D8',
    priorityBoost: 24,
  },
  running_ads: {
    label: 'Льёт трафик',
    textClass: 'text-emerald-300',
    dotColor: '#34D399',
    priorityBoost: 20,
  },
  has_site: {
    label: 'Есть сайт',
    textClass: 'text-neutral-400',
    dotColor: '#71717A',
    priorityBoost: 10,
  },
};

export function hasDirectMessenger(b: Business): boolean {
  return Boolean(b.telegramHandle?.trim() || b.whatsappPhone?.trim());
}

/**
 * Default catalog priority tiers (top to bottom):
 * 0 — «Нет сайта» + Telegram или WhatsApp
 * 1 — «Нет сайта» (остальные)
 * 2 — «Слабый сайт» + Telegram или WhatsApp
 * 3 — «Слабый сайт» (остальные)
 * 4 — «Сайт не работает» / «Льёт трафик» + Telegram или WhatsApp
 * 5 — «Сайт не работает» / «Льёт трафик» (остальные)
 * 6 — «Есть сайт» + Telegram или WhatsApp
 * 7 — «Есть сайт» (остальные)
 */
export function getDefaultSortTier(b: Business): number {
  const hasMessenger = hasDirectMessenger(b);
  switch (b.status) {
    case 'no_site':
      return hasMessenger ? 0 : 1;
    case 'weak_site':
      return hasMessenger ? 2 : 3;
    case 'broken_site':
    case 'running_ads':
      return hasMessenger ? 4 : 5;
    case 'has_site':
    default:
      return hasMessenger ? 6 : 7;
  }
}

export function computeLeadPriority(b: Business): number {
  const statusWeight = STATUS_META[b.status]?.priorityBoost ?? 24;
  const ratingWeight = Math.round((b.rating - 4.0) * 30);
  const reviewWeight = Math.min(35, Math.round(b.reviewCount / 10));
  return statusWeight + ratingWeight + reviewWeight;
}

export function isCompanyWithoutWebsite(b: Business): boolean {
  if (typeof b.hasWebsite === 'boolean') {
    return b.hasWebsite === false;
  }
  return b.status === 'no_site';
}

export function compareBusinessesByDefaultPriority(a: Business, b: Business): number {
  const ratingDiff = (b.rating || 0) - (a.rating || 0);
  if (Math.abs(ratingDiff) > 0.001) return ratingDiff;
  const reviewsDiff = (b.reviewCount || 0) - (a.reviewCount || 0);
  if (reviewsDiff !== 0) return reviewsDiff;
  return a.name.localeCompare(b.name, 'ru');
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
  const sortedBase = [...list].sort(compareBusinessesByDefaultPriority);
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
        STATUS_META[biz.status]?.label ?? '',
        biz.telegramHandle ? 'telegram телеграм тг tg' : '',
        biz.whatsappPhone ? 'whatsapp ватсап вотсап wa' : '',
        biz.hasMax ? 'max макс' : '',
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

      const required = tokens.length <= 2 ? tokens.length : Math.ceil(tokens.length * 0.65);
      if (matchedCount < required) return null;

      return {
        biz,
        relevance: matchedCount * 40 + exactCityBonus,
      };
    })
    .filter((item): item is { biz: Business; relevance: number } => item !== null)
    .sort((a, b) => {
      if (b.relevance !== a.relevance) return b.relevance - a.relevance;
      return compareBusinessesByDefaultPriority(a.biz, b.biz);
    });

  return scored.map((s) => s.biz);
}
