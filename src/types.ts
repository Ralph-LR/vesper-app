export type SiteStatus = 'no_site' | 'broken_site' | 'weak_site' | 'running_ads';

export type OfferTone = 'short' | 'expert' | 'soft';

export type ActiveTab =
  | 'search'
  | 'volna'
  | 'scripts'
  | 'cases'
  | 'articles'
  | 'chats'
  | 'profile';

export type ProfileTab =
  | 'deals'
  | 'favorites'
  | 'my_scripts'
  | 'portfolio'
  | 'analytics'
  | 'calculator'
  | 'card'
  | 'settings';

export type DealStage = 'contacted' | 'negotiation' | 'in_progress' | 'completed';

export interface Business {
  id: string;
  name: string;
  monogram: string;
  logoGradient: string;
  niche: string;
  nicheLabel: string;
  sources: ('yandex' | '2gis')[];
  hasMax: boolean;
  outreachCount: number;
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

export interface PlatformUser {
  id: string;
  username: string;
  name: string;
  role: string;
  city: string;
  level: number;
  rankTitle: string;
  casesCount: number;
  bio: string;
  skills: string[];
  avatarUrl?: string;
  portfolioUrl?: string;
  online?: boolean;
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
  previewImage?: string;
  isUserProject?: boolean;
  completedAt?: string;
  authorUsername: string;
  authorName: string;
}

export type ArticleTag = 'Продажи' | 'Дизайн' | 'Разработка' | 'Офферы' | 'Кейсы';

export interface Article {
  id: string;
  title: string;
  tag: ArticleTag;
  body: string;
  authorUsername: string;
  authorName: string;
  authorRole: string;
  createdAt: string;
  readMinutes: number;
  isUserArticle?: boolean;
}

export interface NewsItem {
  id: string;
  dateLabel: string;
  tag: 'База' | 'Скрипты' | 'Платформа';
  title: string;
  description: string;
}

export interface SupportAttachment {
  id: string;
  name: string;
  sizeLabel: string;
  mimeType: string;
  isImage: boolean;
  dataUrl?: string;
}

export interface SupportMessage {
  id: string;
  role: 'user' | 'support';
  text: string;
  createdAt: string;
  attachments?: SupportAttachment[];
}

export interface CommunityMessage {
  id: string;
  authorUsername: string;
  authorName: string;
  authorRole: string;
  authorCity: string;
  authorLevel: number;
  isCurrentUser?: boolean;
  text: string;
  createdAt: string;
  attachments?: SupportAttachment[];
}

export interface DirectMessage {
  id: string;
  senderUsername: string;
  text: string;
  createdAt: string;
  attachments?: SupportAttachment[];
}

export interface UserProfile {
  name: string;
  username: string;
  city: string;
  avatarUrl: string;
  joinedLabel: string;
  senderRole: string;
  portfolioUrl: string;
  monthlyGoal?: number;
}
