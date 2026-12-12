export type SiteStatus = 'no_site' | 'broken_site' | 'weak_site' | 'running_ads';

export type OfferTone = 'short' | 'expert' | 'soft';

export type ActiveTab = 'search' | 'volna' | 'scripts' | 'cases' | 'profile';

export type ProfileTab = 'deals' | 'favorites' | 'my_scripts' | 'portfolio' | 'settings';

export type DealStage = 'contacted' | 'negotiation' | 'in_progress' | 'completed';

export interface Business {
  id: string;
  name: string;
  monogram: string;
  niche: string;
  nicheLabel: string;
  keywords: string[];
  city: string;
  district?: string;
  address: string;
  rating: number;
  reviewCount: number;
  status: SiteStatus;
  currentUrl?: string;
  adChannel?: string;
  taskSummary: string;
  growthBreakdown: string;
  recommendedFormat: string;
  estimatedCheck: string;
  estimatedCheckNumber: number;
  phone: string;
  whatsappPhone: string;
  telegramHandle: string;
  yandexMapsUrl: string;
  auroraColors: [string, string];
}

export interface DealRecord {
  businessId: string;
  clientName: string;
  city: string;
  nicheLabel: string;
  stage: DealStage;
  amount: number;
  updatedAt: string;
  note?: string;
  liveUrl?: string;
  completedAt?: string;
  durationDays?: number;
  xpAwarded?: number;
}

export interface CustomScript {
  id: string;
  title: string;
  category: 'outreach' | 'objection';
  body: string;
  createdAt: string;
}

export interface CaseStudy {
  id: string;
  clientName: string;
  city: string;
  nicheLabel: string;
  format: string;
  duration: string;
  checkAmount: number;
  resultMetric: string;
  liveUrl: string;
  isUserProject?: boolean;
  completedAt?: string;
}

export interface NewsItem {
  id: string;
  dateLabel: string;
  tag: 'База' | 'Скрипты' | 'Платформа';
  title: string;
  description: string;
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
