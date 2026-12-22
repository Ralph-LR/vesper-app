export type SiteStatus = 'no_site' | 'broken_site' | 'weak_site' | 'running_ads' | 'has_site';

export type OfferTone = 'short' | 'expert' | 'soft';

export type ActiveTab =
  | 'search'
  | 'scripts'
  | 'cases'
  | 'articles'
  | 'chats'
  | 'profile'
  | 'admin';

export type ProfileTab =
  | 'deals'
  | 'favorites'
  | 'portfolio'
  | 'analytics'
  | 'calculator'
  | 'card'
  | 'billing'
  | 'settings'
  | 'admin';

export type DealStage = 'new' | 'contacted' | 'negotiation' | 'in_progress' | 'completed';

export type AccountRole = 'member' | 'moderator' | 'curator' | 'admin';

export type SubscriptionTier = 'free' | 'pro' | 'team';

export interface Business {
  id: string;
  name: string;
  monogram: string;
  logoUrl?: string;
  photoUrl?: string;
  photos?: string[];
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
  hasWebsite?: boolean;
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
  mapUrl?: string;
  lat?: number;
  lon?: number;
  inWorkCount: number;
  createdAt?: string;
  updatedAt?: string;
  verifiedAt?: string;
  auroraColors: [string, string];
}

export interface CrowdLeadInput {
  name: string;
  city: string;
  niche: string;
  sphere: string;
  phone?: string;
  telegram?: string;
  whatsapp?: string;
  mapUrl?: string;
}

export interface AutoFlowLeadInput {
  name: string;
  city: string;
  niche?: string;
  category: string;
  phone?: string;
  telegram?: string;
  whatsapp?: string;
  address?: string;
  mapUrl?: string;
  lat?: number;
  lon?: number;
  photos?: string[];
  logoUrl?: string;
  rating?: number;
  reviewsCount?: number;
  source?: '2gis' | 'yandex' | 'osm' | 'csv';
}

export interface SiteReport {
  id: string;
  companyId: string;
  companyName?: string;
  companyCity?: string;
  userId: string;
  reporterUsername?: string;
  reportedUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface ContactQuotaSummary {
  baseLimit: number;
  usedToday: number;
  bonusAvailable: number;
  remainingToday: number;
  isUnlimited: boolean;
  unlockedIds: string[];
}

export interface AutoFlowRunLog {
  id: string;
  createdAt: string;
  source: string;
  scope: string;
  addedCount: number;
  duplicatesCount: number;
  filteredWithSiteCount?: number;
}

export interface PlatformUser {
  id: string;
  username: string;
  name: string;
  role: string;
  city: string;
  level: number;
  xp?: number;
  rankTitle: string;
  casesCount: number;
  bio: string;
  skills: string[];
  avatarUrl?: string;
  bannerUrl?: string;
  badges?: string[];
  accountRole?: AccountRole;
  isAdmin?: boolean;
  isPro?: boolean;
  subscriptionTier?: SubscriptionTier;
  isVerified?: boolean;
  customBadge?: string;
  telegramUrl?: string;
  whatsapp?: string;
  portfolioUrl?: string;
  defaultNiche?: string;
  language?: 'ru' | 'en';
  monthlyGoal?: number;
  passwordChangedAt?: string;
  online?: boolean;
}

export type SupportTicketStatus = 'new' | 'in_progress' | 'resolved';
export type SupportTicketCategory = 'bug' | 'idea' | 'question';

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  userUsername: string;
  userEmail?: string;
  category: SupportTicketCategory;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  createdAt: string;
}

export interface DealRecord {
  businessId: string;
  clientName: string;
  city: string;
  nicheLabel: string;
  stage: DealStage;
  amount: number;
  contact?: string;
  updatedAt: string;
  reminderDate?: string;
  note?: string;
  liveUrl?: string;
  previewImage?: string;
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

export interface CommunityScript {
  id: string;
  authorId?: string;
  authorUsername: string;
  authorName: string;
  title: string;
  category: 'outreach' | 'objection';
  trigger: string;
  body: string;
  screenshotUrl?: string;
  createdAt: string;
}

export interface GroupChat {
  id: string;
  roomId: string;
  name: string;
  description?: string;
  avatarUrl?: string;
  memberIds: string[];
  creatorId: string;
  createdAt: string;
}

export type ChatRoomType = 'general' | 'dm' | 'group' | 'support';

export interface ChatRoom {
  id: string;
  type: ChatRoomType;
  name: string;
  description?: string;
  dmKey?: string;
  avatarUrl?: string;
  creatorId?: string;
  createdBy?: string;
  peerUser?: PlatformUser;
  lastMessageText?: string;
  lastMessageAt?: string;
  memberIds: string[];
  createdAt: string;
}

export interface CaseStudy {
  id: string;
  authorId?: string;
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
  isHidden?: boolean;
}

export type ArticleTag = 'Продажи' | 'Дизайн' | 'Разработка' | 'Офферы' | 'Кейсы';

export interface Article {
  id: string;
  authorId?: string;
  title: string;
  tag: ArticleTag;
  body: string;
  imageUrl?: string;
  fileUrl?: string;
  fileName?: string;
  authorUsername: string;
  authorName: string;
  authorRole: string;
  createdAt: string;
  readMinutes: number;
  isUserArticle?: boolean;
}

export interface NewsItem {
  id: string;
  version?: string;
  dateLabel: string;
  tag: 'База' | 'Скрипты' | 'Платформа' | 'VesperX';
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

export interface ChatCompanyCard {
  id: string;
  name: string;
  city: string;
  nicheLabel: string;
  rating: number;
  reviewCount: number;
  status: SiteStatus;
}

export interface SupportMessage {
  id: string;
  role: 'user' | 'support';
  text: string;
  createdAt: string;
  attachments?: SupportAttachment[];
  companyCard?: ChatCompanyCard;
  audioUrl?: string;
  audioDuration?: number;
}

export interface RealtimeChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderUsername: string;
  senderName: string;
  senderRole: string;
  senderCity: string;
  senderLevel: number;
  senderAvatarUrl?: string;
  isCurrentUser?: boolean;
  content: string;
  createdAt: string;
  attachments?: SupportAttachment[];
  companyCard?: ChatCompanyCard;
  audioUrl?: string;
  audioDuration?: number;
}

export interface UserProfile {
  id: string;
  email?: string;
  name: string;
  username: string;
  city: string;
  avatarUrl: string;
  bannerUrl?: string;
  badges?: string[];
  accountRole?: AccountRole;
  isAdmin?: boolean;
  isPro?: boolean;
  subscriptionTier?: SubscriptionTier;
  level?: number;
  xp?: number;
  isVerified?: boolean;
  customBadge?: string;
  telegramUrl?: string;
  whatsapp?: string;
  joinedLabel: string;
  senderRole: string;
  portfolioUrl: string;
  bio?: string;
  monthlyGoal?: number;
  defaultNiche?: string;
  language?: 'ru' | 'en';
  passwordChangedAt?: string;
}
