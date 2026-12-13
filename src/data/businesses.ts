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
    textClass: 'text-neutral-300',
    dotColor: '#D4D4D8',
    priorityBoost: 24,
  },
};

export function computeLeadPriority(b: Business): number {
  const statusWeight = STATUS_META[b.status]?.priorityBoost ?? 24;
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
        STATUS_META[biz.status]?.label ?? '',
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
        score: matchedCount * 40 + exactCityBonus + computeLeadPriority(biz),
      };
    })
    .filter((item): item is { biz: Business; score: number } => item !== null)
    .sort((a, b) => b.score - a.score);

  return scored.map((s) => s.biz);
}
