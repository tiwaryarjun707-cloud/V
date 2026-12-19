export type AppTheme = 'local' | 'royal';
export type AppView = 'showcase' | 'messages' | 'profile' | 'settings' | 'founder';
export type SettingsTab = 'premium' | 'appearance' | 'preferences' | 'notifications';
export type ChannelId = 'global' | 'royal-lounge' | 'design-lab';
export type ParticleDensity = 'low' | 'medium' | 'high';
export type PremiumPlanId = 'Monthly' | 'Quarterly' | 'Annual' | 'Lifetime';

export interface PremiumPlanOption {
  id: PremiumPlanId;
  label: string;
  durationDays: number | null;
  tagline: string;
}

export interface PremiumConfig {
  founderTitle: string;
  founderWhatsAppDisplay: string;
  founderWhatsAppWaMe: string;
  plans: PremiumPlanOption[];
}

export interface UserProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  preferredTheme: AppTheme;
  photoURL: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserSettings {
  ownerId: string;
  reducedMotion: boolean;
  particleDensity: ParticleDensity;
  soundEffects: boolean;
  notificationsEnabled: boolean;
  messageHighlight: boolean;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  channelId: ChannelId;
  senderUid: string;
  senderName: string;
  body: string;
  themeOrigin: AppTheme;
  createdAtMs: number;
  isDemo?: boolean;
}

export interface RoyalBroadcast {
  id: string;
  uid: string;
  senderName: string;
  isFounder?: boolean;
  message: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: 'message' | 'system' | 'security';
  read: boolean;
  createdAtMs: number;
  isDemo?: boolean;
}

export type ActivationHistoryStatus =
  | 'success'
  | 'invalid'
  | 'rate_limited'
  | 'applied'
  | 'approved'
  | 'rejected'
  | 'manual_grant'
  | 'revoked'
  | 'duration_updated';

export interface ActivationHistoryEntry {
  id: string;
  uid: string;
  email: string;
  status: ActivationHistoryStatus;
  timestamp: string;
  detail: string;
}

export interface PremiumApplication {
  id: string;
  uid: string;
  accountEmail: string;
  fullName: string;
  email: string;
  whatsappNumber: string;
  username: string;
  reason: string;
  plan: PremiumPlanId;
  status: 'pending' | 'approved' | 'rejected';
  durationDays: number | null;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

export interface FounderAccountSummary {
  uid: string;
  email: string;
  displayName: string;
  isFounder: boolean;
  isPremium: boolean;
  tier: 'local' | 'royal';
  badge: string | null;
  membershipPlan: string | null;
  activatedAt: string | null;
  expiresAt: string | null;
  approvedBy: string | null;
}

export interface FounderDashboardPayload {
  summary: {
    totalApplications: number;
    pendingCount: number;
    approvedCount: number;
    rejectedCount: number;
    activePremiumMembers: number;
    totalAccounts: number;
  };
  applications: PremiumApplication[];
  accounts: FounderAccountSummary[];
  pendingGrants: {
    email: string;
    plan: PremiumPlanId;
    durationDays: number | null;
    grantedAt: string;
    grantedBy: string;
    note: string;
  }[];
}

export interface PremiumStatus {
  uid: string | null;
  isPremium: boolean;
  isFounder?: boolean;
  founderTitle?: string | null;
  tier: 'local' | 'royal';
  badge: string | null;
  membershipPlan?: string | null;
  activatedAt: string | null;
  expiresAt?: string | null;
  approvedBy?: string | null;
  attemptsRemaining: number | null;
  maxAttempts: number | null;
  unlimitedAttempts?: boolean;
  lockedUntil: string | null;
  entitlementProof: string | null;
  history: ActivationHistoryEntry[];
  myApplications?: PremiumApplication[];
}
