export type SiteStatus = 'no_site' | 'broken_site' | 'weak_site' | 'running_ads';

export type NicheId =
  | 'all'
  | 'auto'
  | 'medicine'
  | 'construction'
  | 'beauty'
  | 'food'
  | 'sport'
  | 'legal'
  | 'realestate'
  | 'retail';

export type RegionFilter = 'all' | 'moscow' | 'mo' | 'spb' | 'custom';

export type MoscowOkrugId =
  | 'all'
  | 'ЦАО'
  | 'САО'
  | 'СВАО'
  | 'ВАО'
  | 'ЮВАО'
  | 'ЮАО'
  | 'ЮЗАО'
  | 'ЗАО'
  | 'СЗАО';

export interface SiteAuditPoint {
  title: string;
  detail: string;
  impact: 'high' | 'medium';
}

export interface Business {
  id: string;
  name: string;
  monogram: string;
  accentGradient: string;
  niche: Exclude<NicheId, 'all'>;
  nicheLabel: string;
  sources: ('yandex' | '2gis')[];
  rating: number;
  reviewCount: number;
  status: SiteStatus;
  currentUrl?: string;
  adChannel?: string;
  howToHelp: string;
  recommendedFormat: string;
  estimatedCheck: string;
  auditPoints: SiteAuditPoint[];
  region: 'moscow' | 'mo' | 'spb' | 'regions';
  city: string;
  okrug?: Exclude<MoscowOkrugId, 'all'>;
  district?: string;
  metro?: string;
  address: string;
  coordinates: [number, number];
  phone: string;
  phoneClean: string;
  whatsappPhone: string;
  telegramHandle: string;
  socials: {
    vk?: string;
    telegram?: string;
    yandexMaps: string;
    twoGis?: string;
  };
  workingHours: string;
  foundedYear: number;
}

export type DealStage = 'contacted' | 'in_progress' | 'completed';

export interface DealRecord {
  businessId: string;
  stage: DealStage;
  updatedAt: string;
  note?: string;
  liveUrl?: string;
  completedAt?: string;
  xpAwarded?: number;
}

export interface HistoryEntry {
  businessId: string;
  viewedAt: string;
}

export interface UserProfile {
  name: string;
  username: string;
  city: string;
  avatarUrl: string;
  joinedLabel: string;
  senderRole: string;
  portfolioUrl: string;
}

export interface OfferTemplate {
  id: string;
  title: string;
  tag: string;
  bestFor: SiteStatus | 'any';
  description: string;
  body: string;
}

export type ActiveTab = 'vitrina' | 'volna' | 'profile';
export type VitrinaViewMode = 'cards' | 'split';
export type ProfileTab = 'favorites' | 'deals' | 'history' | 'completed' | 'account';
