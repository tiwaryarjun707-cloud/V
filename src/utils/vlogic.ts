import type { AppTheme, ChannelId, ParticleDensity } from '../types/vplatform';

export interface AccessState {
  canUseRoyalThemeFeatures: boolean;
  isPreviewingRoyal: boolean;
  lockedFeatureCount: number;
}

export function resolveThemeAccess(
  activeTheme: AppTheme,
  isPremium: boolean
): AccessState {
  const canUseRoyalThemeFeatures = isPremium;
  const isPreviewingRoyal = activeTheme === 'royal' && !isPremium;
  const lockedFeatureCount = isPremium ? 0 : 5;
  return {
    canUseRoyalThemeFeatures,
    isPreviewingRoyal,
    lockedFeatureCount,
  };
}

export function canAccessChannel(channelId: ChannelId, isPremium: boolean): boolean {
  if (channelId === 'royal-lounge') return isPremium;
  return true;
}

export function validateMessageBody(raw: string): { valid: boolean; cleaned: string; error?: string } {
  const cleaned = raw.trim();
  if (cleaned.length === 0) {
    return { valid: false, cleaned: '', error: 'Message cannot be empty.' };
  }
  if (cleaned.length > 1000) {
    return { valid: false, cleaned, error: 'Message must be 1,000 characters or fewer.' };
  }
  return { valid: true, cleaned };
}

export function sanitizeHandle(raw: string): string {
  const stripped = raw
    .toLowerCase()
    .replace(/[^a-z0-9_.\-]/g, '')
    .slice(0, 32);
  return stripped.length >= 2 ? stripped : 'v-member';
}

export function computeParticleCount(options: {
  density: ParticleDensity;
  isMobile: boolean;
  reducedMotion: boolean;
  isRoyal: boolean;
}): number {
  if (options.reducedMotion) return 0;
  const baseMap: Record<ParticleDensity, number> = {
    low: 18,
    medium: 36,
    high: 62,
  };
  let count = baseMap[options.density];
  if (options.isRoyal) {
    count = Math.round(count * 1.2);
  }
  if (options.isMobile) {
    count = Math.max(10, Math.round(count * 0.45));
  }
  return count;
}

export interface ContactInquiryValues {
  name: string;
  email: string;
  projectType: string;
  message: string;
}

export interface ContactInquiryErrors {
  name?: string;
  email?: string;
  projectType?: string;
  message?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateContactInquiry(values: ContactInquiryValues): ContactInquiryErrors {
  const errors: ContactInquiryErrors = {};
  if (values.name.trim().length < 2) {
    errors.name = 'Please enter your name.';
  }
  if (!EMAIL_RE.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!values.projectType.trim()) {
    errors.projectType = 'Please select an inquiry focus.';
  }
  if (values.message.trim().length < 10) {
    errors.message = 'Please write at least 10 characters.';
  }
  return errors;
}

export function formatRelativeTime(timestampMs: number, nowMs = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}
