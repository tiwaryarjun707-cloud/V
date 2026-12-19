import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Request, Response, NextFunction, Router } from 'express';

// Server-side secret verification (never sent to client!)
// If process.env.PREMIUM_ACTIVATION_CODE is set, it overrides the default salted digest.
export const SECRET_SALT = 'v-royal-crown-kdf-v1';
export const DEFAULT_CODE_DIGEST_HEX =
  '9ebffa5d3033b5e88fd0d22219cc785b75b1ae0cd74d79b4ac31372a96d7ff38';

export const DEFAULT_FOUNDER_EMAIL = 'amittiwary008@gmail.com';
export const DEFAULT_FOUNDER_TITLE = 'Supreme Founder';
export const DEFAULT_FOUNDER_WHATSAPP = '918877099709';
export const DEFAULT_FOUNDER_WHATSAPP_DISPLAY = '+91 8877099709';

export type PremiumPlanId = 'Monthly' | 'Quarterly' | 'Annual' | 'Lifetime';

export const PREMIUM_PLANS: {
  id: PremiumPlanId;
  label: string;
  durationDays: number | null;
  tagline: string;
}[] = [
  { id: 'Monthly', label: 'Monthly Crown', durationDays: 30, tagline: '30 days of V Premium access' },
  { id: 'Quarterly', label: 'Quarterly Sovereign', durationDays: 90, tagline: '90 days of V Premium access' },
  { id: 'Annual', label: 'Annual Royal', durationDays: 365, tagline: '365 days of V Premium access' },
  { id: 'Lifetime', label: 'Lifetime Imperial', durationDays: null, tagline: 'Permanent royal membership' },
];

const VALID_PLAN_IDS = new Set<string>(PREMIUM_PLANS.map((p) => p.id));

export function getPlanDefaultDays(plan: PremiumPlanId): number | null {
  return PREMIUM_PLANS.find((p) => p.id === plan)?.durationDays ?? null;
}

export function computeSaltedDigest(code: string, salt = SECRET_SALT): Buffer {
  return crypto.createHash('sha256').update(`${salt}:${code}`).digest();
}

export function verifyActivationCode(
  candidateRaw: string,
  options?: { expectedDigestHex?: string; envOverride?: string }
): boolean {
  if (typeof candidateRaw !== 'string') return false;
  const candidate = candidateRaw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  if (!candidate || candidate.length > 64) return false;
  const envOverride = (
    options?.envOverride !== undefined
      ? options.envOverride
      : process.env.PREMIUM_ACTIVATION_CODE || ''
  ).trim();
  const expectedBuf = envOverride
    ? computeSaltedDigest(envOverride)
    : Buffer.from(options?.expectedDigestHex || DEFAULT_CODE_DIGEST_HEX, 'hex');
  const candidateBuf = computeSaltedDigest(candidate);
  if (expectedBuf.length !== candidateBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}

export function signEntitlementToken(
  uid: string,
  activatedAt: string,
  signingSecret: string,
  role: 'founder' | 'royal' = 'royal'
): string {
  const payload = Buffer.from(JSON.stringify({ uid, tier: 'royal', role, activatedAt })).toString(
    'base64url'
  );
  const sig = crypto.createHmac('sha256', signingSecret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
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

export interface PremiumAccountRecord {
  uid: string;
  email: string;
  displayName?: string;
  isPremium: boolean;
  tier: 'local' | 'royal';
  badge: string | null;
  membershipPlan?: PremiumPlanId | 'Code' | 'Founder' | null;
  activatedAt: string | null;
  expiresAt?: string | null;
  approvedBy?: string | null;
  failedAttempts: number[];
  lockedUntil: number | null;
}

export interface PendingEmailGrant {
  email: string;
  plan: PremiumPlanId;
  durationDays: number | null;
  grantedAt: string;
  grantedBy: string;
  note: string;
}

export interface RoyalBroadcastEntry {
  id: string;
  uid: string;
  senderName: string;
  isFounder?: boolean;
  message: string;
  createdAt: string;
}

export interface InquiryRecord {
  id: string;
  name: string;
  email: string;
  projectType: string;
  message: string;
  createdAt: string;
}

export interface ServerStore {
  accounts: Record<string, PremiumAccountRecord>;
  history: ActivationHistoryEntry[];
  applications: PremiumApplication[];
  pendingGrants: Record<string, PendingEmailGrant>;
  royalBroadcasts: RoyalBroadcastEntry[];
  inquiries: InquiryRecord[];
}

export interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

export function createSeedStore(): ServerStore {
  return {
    accounts: {},
    history: [],
    applications: [],
    pendingGrants: {},
    royalBroadcasts: [
      {
        id: 'rb-seed-1',
        uid: 'system-sovereign',
        senderName: 'V Royal Concierge',
        message:
          'The Royal Lounge is live. Approved Crown members and the Supreme Founder may broadcast gilded dispatches visible across the kingdom.',
        createdAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
      },
    ],
    inquiries: [],
  };
}

export function loadStore(dbPath: string): ServerStore {
  try {
    if (!fs.existsSync(dbPath)) {
      return createSeedStore();
    }
    const raw = fs.readFileSync(dbPath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<ServerStore>;
    return {
      accounts: parsed.accounts || {},
      history: Array.isArray(parsed.history) ? parsed.history : [],
      applications: Array.isArray(parsed.applications) ? parsed.applications : [],
      pendingGrants: parsed.pendingGrants || {},
      royalBroadcasts: Array.isArray(parsed.royalBroadcasts) ? parsed.royalBroadcasts : [],
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
    };
  } catch {
    return {
      accounts: {},
      history: [],
      applications: [],
      pendingGrants: {},
      royalBroadcasts: [],
      inquiries: [],
    };
  }
}

export function saveStore(dbPath: string, store: ServerStore): void {
  const dir = path.dirname(dbPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${dbPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpPath, dbPath);
}

export function isFounderUser(user: VerifiedUser, founderEmail: string): boolean {
  const normalizedTarget = founderEmail.trim().toLowerCase();
  if (!normalizedTarget) return false;
  return Boolean(user.emailVerified && user.email.trim().toLowerCase() === normalizedTarget);
}

function isRecordFounder(account: PremiumAccountRecord, founderEmail: string): boolean {
  return Boolean(account.email && account.email.trim().toLowerCase() === founderEmail.trim().toLowerCase());
}

function computeExpiresAt(nowMs: number, durationDays: number | null): string | null {
  if (durationDays === null) return null;
  const clamped = Math.max(1, Math.min(3650, Math.round(durationDays)));
  return new Date(nowMs + clamped * 24 * 60 * 60 * 1000).toISOString();
}

function isMembershipActive(account: PremiumAccountRecord, founder: boolean, nowMs: number): boolean {
  if (founder) return true;
  if (!account.isPremium) return false;
  if (!account.expiresAt) return true;
  const expMs = new Date(account.expiresAt).getTime();
  if (Number.isNaN(expMs)) return true;
  return expMs > nowMs;
}

export function getOrCreateAccount(
  store: ServerStore,
  user: VerifiedUser,
  founderEmail: string
): PremiumAccountRecord {
  const founder = isFounderUser(user, founderEmail);
  const nowIso = new Date().toISOString();
  const existing = store.accounts[user.uid];
  if (existing) {
    if (user.email && existing.email !== user.email) {
      existing.email = user.email;
    }
    if (user.name && !existing.displayName) {
      existing.displayName = user.name;
    }
    if (founder) {
      existing.isPremium = true;
      existing.tier = 'royal';
      existing.badge = DEFAULT_FOUNDER_TITLE;
      existing.membershipPlan = 'Founder';
      existing.expiresAt = null;
      if (!existing.activatedAt) existing.activatedAt = nowIso;
    } else {
      // Auto-apply any pending manual email grant created by the Founder before first sign-in
      const emailKey = user.email.trim().toLowerCase();
      const pendingGrant = emailKey ? store.pendingGrants[emailKey] : undefined;
      if (pendingGrant) {
        const nowMs = Date.now();
        existing.isPremium = true;
        existing.tier = 'royal';
        existing.badge = 'V Royal Crown';
        existing.membershipPlan = pendingGrant.plan;
        existing.activatedAt = pendingGrant.grantedAt;
        existing.expiresAt = computeExpiresAt(nowMs, pendingGrant.durationDays);
        existing.approvedBy = pendingGrant.grantedBy;
        delete store.pendingGrants[emailKey];
        store.history.push({
          id: `act-${crypto.randomUUID()}`,
          uid: user.uid,
          email: user.email,
          status: 'manual_grant',
          timestamp: nowIso,
          detail: `Pre-approved ${pendingGrant.plan} membership activated upon sign-in.`,
        });
      }
      // Enforce expiration cleanly
      if (existing.isPremium && existing.expiresAt && new Date(existing.expiresAt).getTime() <= Date.now()) {
        existing.isPremium = false;
        existing.tier = 'local';
        existing.badge = null;
      }
    }
    return existing;
  }

  const emailKey = user.email.trim().toLowerCase();
  const pendingGrant = !founder && emailKey ? store.pendingGrants[emailKey] : undefined;
  const fresh: PremiumAccountRecord = {
    uid: user.uid,
    email: user.email,
    displayName: user.name || '',
    isPremium: founder || Boolean(pendingGrant),
    tier: founder || pendingGrant ? 'royal' : 'local',
    badge: founder ? DEFAULT_FOUNDER_TITLE : pendingGrant ? 'V Royal Crown' : null,
    membershipPlan: founder ? 'Founder' : pendingGrant ? pendingGrant.plan : null,
    activatedAt: founder ? nowIso : pendingGrant ? pendingGrant.grantedAt : null,
    expiresAt: founder
      ? null
      : pendingGrant
      ? computeExpiresAt(Date.now(), pendingGrant.durationDays)
      : null,
    approvedBy: pendingGrant ? pendingGrant.grantedBy : founder ? 'System' : null,
    failedAttempts: [],
    lockedUntil: null,
  };
  if (pendingGrant) {
    delete store.pendingGrants[emailKey];
    store.history.push({
      id: `act-${crypto.randomUUID()}`,
      uid: user.uid,
      email: user.email,
      status: 'manual_grant',
      timestamp: nowIso,
      detail: `Pre-approved ${pendingGrant.plan} membership activated upon sign-in.`,
    });
  }
  store.accounts[user.uid] = fresh;
  return fresh;
}

export function clearLegacyLock(account: PremiumAccountRecord): void {
  if (account.lockedUntil !== null) {
    account.lockedUntil = null;
  }
}

export function buildStatusPayload(
  store: ServerStore,
  account: PremiumAccountRecord,
  signingSecret: string,
  founder: boolean
) {
  clearLegacyLock(account);
  const activePremium = isMembershipActive(account, founder, Date.now());
  const userHistory = store.history
    .filter((entry) => entry.uid === account.uid)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 20);
  const myApplications = store.applications
    .filter((app) => app.uid === account.uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 10);
  const badge = founder ? DEFAULT_FOUNDER_TITLE : activePremium ? account.badge || 'V Royal Crown' : null;
  const activatedAt = account.activatedAt || (founder ? new Date().toISOString() : null);

  return {
    uid: account.uid,
    isPremium: activePremium,
    isFounder: founder,
    founderTitle: founder ? DEFAULT_FOUNDER_TITLE : null,
    tier: activePremium ? ('royal' as const) : ('local' as const),
    badge,
    membershipPlan: founder ? 'Founder' : activePremium ? account.membershipPlan || 'Annual' : null,
    activatedAt,
    expiresAt: founder ? null : activePremium ? account.expiresAt || null : null,
    approvedBy: account.approvedBy || null,
    attemptsRemaining: null,
    maxAttempts: null,
    unlimitedAttempts: true,
    lockedUntil: null,
    entitlementProof:
      activePremium && activatedAt
        ? signEntitlementToken(account.uid, activatedAt, signingSecret, founder ? 'founder' : 'royal')
        : null,
    history: userHistory,
    myApplications,
  };
}

export function buildWhatsAppApplicationMessage(app: PremiumApplication): string {
  return [
    '👑 V PREMIUM APPLICATION',
    `Application ID: ${app.id}`,
    `Full Name: ${app.fullName}`,
    `Email Address: ${app.email}`,
    `WhatsApp Number: ${app.whatsappNumber}`,
    `Username: @${app.username}`,
    `Preferred Plan: ${app.plan}`,
    `Why I want Premium: ${app.reason}`,
    `Status: Pending ${DEFAULT_FOUNDER_TITLE} Approval`,
    `Submitted At: ${new Date(app.createdAt).toLocaleString('en-US', { timeZone: 'UTC' })} UTC`,
  ].join('\n');
}

export function buildWhatsAppUrl(whatsappDigits: string, message: string): string {
  const digits = whatsappDigits.replace(/[^\d]/g, '') || DEFAULT_FOUNDER_WHATSAPP;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export interface FirebaseTokenVerifierOptions {
  projectId: string;
  fetchCerts?: (forceRefresh: boolean) => Promise<Record<string, string>>;
  nowMs?: () => number;
}

export function createFirebaseTokenVerifier(options: FirebaseTokenVerifierOptions) {
  let cachedCerts: { certs: Record<string, string>; expiresAt: number } = {
    certs: {},
    expiresAt: 0,
  };

  const defaultFetchCerts = async (forceRefresh: boolean): Promise<Record<string, string>> => {
    if (
      !forceRefresh &&
      Date.now() < cachedCerts.expiresAt &&
      Object.keys(cachedCerts.certs).length > 0
    ) {
      return cachedCerts.certs;
    }
    const resp = await fetch(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
    );
    if (!resp.ok) {
      throw new Error('Unable to fetch Firebase public verification certificates.');
    }
    const cc = resp.headers.get('cache-control') || '';
    const match = cc.match(/max-age=(\d+)/i);
    const maxAgeSec = match ? Math.min(Math.max(Number(match[1]), 300), 86400) : 3600;
    const certs = (await resp.json()) as Record<string, string>;
    cachedCerts = { certs, expiresAt: Date.now() + maxAgeSec * 1000 };
    return certs;
  };

  const getCerts = options.fetchCerts || defaultFetchCerts;
  const nowMs = options.nowMs || (() => Date.now());

  return async function verifyFirebaseIdToken(token: string): Promise<VerifiedUser | null> {
    if (!options.projectId || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
      const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf-8')) as {
        alg?: string;
        kid?: string;
      };
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf-8')) as {
        iss?: string;
        aud?: string;
        sub?: string;
        exp?: number;
        iat?: number;
        email?: string;
        email_verified?: boolean;
        name?: string;
      };
      if (header.alg !== 'RS256' || !header.kid) return null;
      const nowSec = Math.floor(nowMs() / 1000);
      if (!payload.sub || !payload.exp || payload.exp <= nowSec - 30) return null;
      if (payload.iat && payload.iat > nowSec + 300) return null;
      if (payload.aud !== options.projectId) return null;
      if (payload.iss !== `https://securetoken.google.com/${options.projectId}`) return null;

      let certs = await getCerts(false);
      let cert = certs[header.kid];
      if (!cert) {
        certs = await getCerts(true);
        cert = certs[header.kid];
      }
      if (!cert) return null;

      const verifier = crypto.createVerify('RSA-SHA256');
      verifier.update(`${parts[0]}.${parts[1]}`);
      verifier.end();
      const validSig = verifier.verify(cert, Buffer.from(parts[2], 'base64url'));
      if (!validSig) return null;

      return {
        uid: payload.sub,
        email: typeof payload.email === 'string' ? payload.email : '',
        emailVerified: Boolean(payload.email_verified),
        name: typeof payload.name === 'string' ? payload.name : '',
      };
    } catch {
      return null;
    }
  };
}

interface AuthedRequest extends Request {
  verifiedUser?: VerifiedUser;
  isFounder?: boolean;
}

export interface PremiumRouterOptions {
  dbPath: string;
  signingSecret: string;
  verifyToken: (token: string) => Promise<VerifiedUser | null>;
  projectConfigured: boolean;
  verifyCode?: (candidateRaw: string) => boolean;
  founderEmail?: string;
  founderWhatsApp?: string;
  founderWhatsAppDisplay?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[\d\s\-()]{7,20}$/;
const USERNAME_RE = /^[a-zA-Z0-9_.-]{2,32}$/;

function parseDurationInput(raw: unknown, plan: PremiumPlanId): number | null {
  if (raw === null) return null;
  if (raw === undefined || raw === '') return getPlanDefaultDays(plan);
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.max(1, Math.min(3650, Math.round(num)));
}

function buildFounderDashboardPayload(store: ServerStore, founderEmail: string) {
  const nowMs = Date.now();
  const applications = store.applications
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const accounts = Object.values(store.accounts)
    .map((acc) => {
      const isF = isRecordFounder(acc, founderEmail);
      const active = isMembershipActive(acc, isF, nowMs);
      return {
        uid: acc.uid,
        email: acc.email,
        displayName: acc.displayName || acc.email.split('@')[0] || 'Member',
        isFounder: isF,
        isPremium: active,
        tier: active ? ('royal' as const) : ('local' as const),
        badge: isF ? DEFAULT_FOUNDER_TITLE : active ? acc.badge || 'V Royal Crown' : null,
        membershipPlan: isF ? 'Founder' : active ? acc.membershipPlan || null : null,
        activatedAt: acc.activatedAt,
        expiresAt: isF ? null : active ? acc.expiresAt || null : null,
        approvedBy: acc.approvedBy || null,
      };
    })
    .sort((a, b) => {
      if (a.isFounder !== b.isFounder) return a.isFounder ? -1 : 1;
      if (a.isPremium !== b.isPremium) return a.isPremium ? -1 : 1;
      return a.email.localeCompare(b.email);
    });

  const pendingGrants = Object.values(store.pendingGrants).sort((a, b) =>
    b.grantedAt.localeCompare(a.grantedAt)
  );

  return {
    summary: {
      totalApplications: applications.length,
      pendingCount: applications.filter((a) => a.status === 'pending').length,
      approvedCount: applications.filter((a) => a.status === 'approved').length,
      rejectedCount: applications.filter((a) => a.status === 'rejected').length,
      activePremiumMembers: accounts.filter((a) => a.isPremium).length,
      totalAccounts: accounts.length,
    },
    applications,
    accounts,
    pendingGrants,
  };
}

export function createPremiumRouter(options: PremiumRouterOptions): Router {
  const router = express.Router();
  const checkCode = options.verifyCode || ((code: string) => verifyActivationCode(code));
  const founderEmail = (
    options.founderEmail !== undefined
      ? options.founderEmail
      : process.env.FOUNDER_EMAIL || DEFAULT_FOUNDER_EMAIL
  )
    .trim()
    .toLowerCase();
  const founderWhatsApp = (
    options.founderWhatsApp !== undefined
      ? options.founderWhatsApp
      : process.env.FOUNDER_WHATSAPP_NUMBER || DEFAULT_FOUNDER_WHATSAPP
  ).replace(/[^\d]/g, '');
  const founderWhatsAppDisplay =
    options.founderWhatsAppDisplay ||
    process.env.FOUNDER_WHATSAPP_DISPLAY ||
    DEFAULT_FOUNDER_WHATSAPP_DISPLAY;

  async function requireAuth(
    req: AuthedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in first.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    const user = await options.verifyToken(token);
    if (!user) {
      res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
      return;
    }
    req.verifiedUser = user;
    req.isFounder = isFounderUser(user, founderEmail);
    next();
  }

  function requireFounder(req: AuthedRequest, res: Response, next: NextFunction): void {
    if (!req.verifiedUser || !req.isFounder) {
      res.status(403).json({ error: 'Access denied. Only the Supreme Founder can access this resource.' });
      return;
    }
    next();
  }

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'v-royal-api', projectConfigured: options.projectConfigured });
  });

  // Public non-sensitive configuration for the Apply for Premium form
  router.get('/premium/config', (_req, res) => {
    res.json({
      founderTitle: DEFAULT_FOUNDER_TITLE,
      founderWhatsAppDisplay,
      founderWhatsAppWaMe: founderWhatsApp || DEFAULT_FOUNDER_WHATSAPP,
      plans: PREMIUM_PLANS,
    });
  });

  router.get('/premium/status', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const store = loadStore(options.dbPath);
    const account = getOrCreateAccount(store, user, founderEmail);
    clearLegacyLock(account);
    saveStore(options.dbPath, store);
    res.json(buildStatusPayload(store, account, options.signingSecret, Boolean(req.isFounder)));
  });

  // Submit a Premium Application (NEVER activates Premium — awaits Founder approval)
  router.post('/premium/apply', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const store = loadStore(options.dbPath);
    const account = getOrCreateAccount(store, user, founderEmail);

    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const whatsappNumber =
      typeof req.body?.whatsappNumber === 'string' ? req.body.whatsappNumber.trim() : '';
    const usernameRaw = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const username = usernameRaw.replace(/^@+/, '');
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    const planRaw = typeof req.body?.plan === 'string' ? req.body.plan.trim() : '';

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: 'Please enter your full name (2–80 characters).' });
      return;
    }
    if (!EMAIL_RE.test(email) || email.length > 120) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!PHONE_RE.test(whatsappNumber) || whatsappNumber.replace(/[^\d]/g, '').length < 7) {
      res.status(400).json({ error: 'Please enter a valid WhatsApp number.' });
      return;
    }
    if (!USERNAME_RE.test(username)) {
      res.status(400).json({
        error: 'Username must be 2–32 characters using letters, numbers, dots, underscores, or hyphens.',
      });
      return;
    }
    if (reason.length < 10 || reason.length > 800) {
      res.status(400).json({
        error: 'Please explain why you want Premium (10–800 characters).',
      });
      return;
    }
    if (!VALID_PLAN_IDS.has(planRaw)) {
      res.status(400).json({ error: 'Please choose a valid Premium plan.' });
      return;
    }
    const plan = planRaw as PremiumPlanId;
    const nowIso = new Date().toISOString();

    const application: PremiumApplication = {
      id: `APP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      uid: user.uid,
      accountEmail: user.email,
      fullName,
      email,
      whatsappNumber,
      username,
      reason,
      plan,
      status: 'pending',
      durationDays: getPlanDefaultDays(plan),
      adminNote: '',
      createdAt: nowIso,
      updatedAt: nowIso,
      reviewedAt: null,
      reviewedBy: null,
    };

    store.applications.push(application);
    if (store.applications.length > 300) {
      store.applications = store.applications.slice(-300);
    }

    store.history.push({
      id: `act-${crypto.randomUUID()}`,
      uid: user.uid,
      email: user.email,
      status: 'applied',
      timestamp: nowIso,
      detail: `Submitted ${plan} application (${application.id}). Awaiting ${DEFAULT_FOUNDER_TITLE} approval.`,
    });

    // Save strictly with NO premium upgrade for non-founders
    saveStore(options.dbPath, store);

    const whatsappMessage = buildWhatsAppApplicationMessage(application);
    const whatsappUrl = buildWhatsAppUrl(founderWhatsApp, whatsappMessage);

    res.status(201).json({
      ok: true,
      application,
      whatsappMessage,
      whatsappUrl,
      status: buildStatusPayload(store, account, options.signingSecret, Boolean(req.isFounder)),
    });
  });

  // Secret Premium Activation Endpoint (kept intact for code-based verification)
  router.post('/premium/activate', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
    const store = loadStore(options.dbPath);
    const account = getOrCreateAccount(store, user, founderEmail);
    const now = Date.now();

    clearLegacyLock(account);

    if (isMembershipActive(account, Boolean(req.isFounder), now)) {
      res.json({
        ok: true,
        alreadyActive: true,
        message: 'V Premium is already active on this account.',
        status: buildStatusPayload(store, account, options.signingSecret, Boolean(req.isFounder)),
      });
      return;
    }

    const valid = checkCode(rawCode);
    if (!valid) {
      const sanitizedLen = rawCode.replace(/[\u200B-\u200D\uFEFF]/g, '').trim().length;
      account.failedAttempts.push(now);
      if (account.failedAttempts.length > 50) {
        account.failedAttempts = account.failedAttempts.slice(-50);
      }
      store.history.push({
        id: `act-${crypto.randomUUID()}`,
        uid: user.uid,
        email: user.email,
        status: 'invalid',
        timestamp: new Date(now).toISOString(),
        detail: `Invalid code entered (${sanitizedLen} character${sanitizedLen === 1 ? '' : 's'}). Try again.`,
      });
      saveStore(options.dbPath, store);
      res.status(403).json({
        ok: false,
        error: 'Invalid Premium Code',
        status: buildStatusPayload(store, account, options.signingSecret, Boolean(req.isFounder)),
      });
      return;
    }

    const activatedAt = new Date(now).toISOString();
    account.isPremium = true;
    account.tier = 'royal';
    account.badge = 'V Royal Crown';
    account.membershipPlan = 'Code';
    account.activatedAt = activatedAt;
    account.expiresAt = null;
    account.approvedBy = 'Activation Code';
    account.failedAttempts = [];
    account.lockedUntil = null;

    store.history.push({
      id: `act-${crypto.randomUUID()}`,
      uid: user.uid,
      email: user.email,
      status: 'success',
      timestamp: activatedAt,
      detail: 'V Premium Royal Edition activated and permanently bound to account.',
    });
    saveStore(options.dbPath, store);

    res.json({
      ok: true,
      message: 'WELCOME TO V PREMIUM',
      status: buildStatusPayload(store, account, options.signingSecret, Boolean(req.isFounder)),
    });
  });

  // =========================================================================
  // SUPREME FOUNDER ADMIN ENDPOINTS (Backend RS256 + Verified Email Enforced)
  // =========================================================================

  router.get('/founder/applications', requireAuth, requireFounder, (_req: AuthedRequest, res: Response) => {
    const store = loadStore(options.dbPath);
    res.json(buildFounderDashboardPayload(store, founderEmail));
  });

  router.post(
    '/founder/applications/:id/approve',
    requireAuth,
    requireFounder,
    (req: AuthedRequest, res: Response) => {
      const founderUser = req.verifiedUser!;
      const appId = String(req.params.id || '').trim();
      const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '';
      const store = loadStore(options.dbPath);
      const application = store.applications.find((a) => a.id === appId);
      if (!application) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }

      const planCandidate =
        typeof req.body?.plan === 'string' && VALID_PLAN_IDS.has(req.body.plan.trim())
          ? (req.body.plan.trim() as PremiumPlanId)
          : application.plan;
      const durationDays =
        req.body?.durationDays !== undefined
          ? parseDurationInput(req.body.durationDays, planCandidate)
          : getPlanDefaultDays(planCandidate);

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const expiresAt = computeExpiresAt(nowMs, durationDays);

      application.status = 'approved';
      application.plan = planCandidate;
      application.durationDays = durationDays;
      application.adminNote = note;
      application.updatedAt = nowIso;
      application.reviewedAt = nowIso;
      application.reviewedBy = founderUser.email;

      const targetAccount = getOrCreateAccount(
        store,
        {
          uid: application.uid,
          email: application.accountEmail || application.email,
          emailVerified: true,
          name: application.fullName,
        },
        founderEmail
      );
      if (!isRecordFounder(targetAccount, founderEmail)) {
        targetAccount.isPremium = true;
        targetAccount.tier = 'royal';
        targetAccount.badge = 'V Royal Crown';
        targetAccount.membershipPlan = planCandidate;
        targetAccount.activatedAt = nowIso;
        targetAccount.expiresAt = expiresAt;
        targetAccount.approvedBy = DEFAULT_FOUNDER_TITLE;
      }

      store.history.push({
        id: `act-${crypto.randomUUID()}`,
        uid: application.uid,
        email: application.accountEmail || application.email,
        status: 'approved',
        timestamp: nowIso,
        detail: `Approved by ${DEFAULT_FOUNDER_TITLE} (${planCandidate}${durationDays ? `, ${durationDays} days` : ', Lifetime'}).${note ? ` Note: ${note}` : ''}`,
      });

      saveStore(options.dbPath, store);
      res.json({
        ok: true,
        application,
        dashboard: buildFounderDashboardPayload(store, founderEmail),
      });
    }
  );

  router.post(
    '/founder/applications/:id/reject',
    requireAuth,
    requireFounder,
    (req: AuthedRequest, res: Response) => {
      const founderUser = req.verifiedUser!;
      const appId = String(req.params.id || '').trim();
      const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '';
      const store = loadStore(options.dbPath);
      const application = store.applications.find((a) => a.id === appId);
      if (!application) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }

      const nowIso = new Date().toISOString();
      application.status = 'rejected';
      application.adminNote = note;
      application.updatedAt = nowIso;
      application.reviewedAt = nowIso;
      application.reviewedBy = founderUser.email;

      store.history.push({
        id: `act-${crypto.randomUUID()}`,
        uid: application.uid,
        email: application.accountEmail || application.email,
        status: 'rejected',
        timestamp: nowIso,
        detail: `Application ${application.id} declined by ${DEFAULT_FOUNDER_TITLE}.${note ? ` Note: ${note}` : ''}`,
      });

      saveStore(options.dbPath, store);
      res.json({
        ok: true,
        application,
        dashboard: buildFounderDashboardPayload(store, founderEmail),
      });
    }
  );

  router.post(
    '/founder/users/grant',
    requireAuth,
    requireFounder,
    (req: AuthedRequest, res: Response) => {
      const identifier =
        typeof req.body?.emailOrUid === 'string' ? req.body.emailOrUid.trim() : '';
      const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '';
      const planRaw = typeof req.body?.plan === 'string' ? req.body.plan.trim() : 'Annual';
      if (!identifier || identifier.length < 3 || identifier.length > 128) {
        res.status(400).json({ error: 'Please provide a valid user email or account UID.' });
        return;
      }
      if (!VALID_PLAN_IDS.has(planRaw)) {
        res.status(400).json({ error: 'Please select a valid Premium plan.' });
        return;
      }
      const plan = planRaw as PremiumPlanId;
      const durationDays =
        req.body?.durationDays !== undefined
          ? parseDurationInput(req.body.durationDays, plan)
          : getPlanDefaultDays(plan);

      const store = loadStore(options.dbPath);
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const normalized = identifier.toLowerCase();

      const existing =
        store.accounts[identifier] ||
        Object.values(store.accounts).find((acc) => acc.email.trim().toLowerCase() === normalized);

      if (existing) {
        if (!isRecordFounder(existing, founderEmail)) {
          existing.isPremium = true;
          existing.tier = 'royal';
          existing.badge = 'V Royal Crown';
          existing.membershipPlan = plan;
          existing.activatedAt = nowIso;
          existing.expiresAt = computeExpiresAt(nowMs, durationDays);
          existing.approvedBy = DEFAULT_FOUNDER_TITLE;
        }
        store.history.push({
          id: `act-${crypto.randomUUID()}`,
          uid: existing.uid,
          email: existing.email,
          status: 'manual_grant',
          timestamp: nowIso,
          detail: `Manually activated by ${DEFAULT_FOUNDER_TITLE} (${plan}${durationDays ? `, ${durationDays} days` : ', Lifetime'}).${note ? ` Note: ${note}` : ''}`,
        });
        saveStore(options.dbPath, store);
        res.json({
          ok: true,
          mode: 'activated',
          dashboard: buildFounderDashboardPayload(store, founderEmail),
        });
        return;
      }

      if (!EMAIL_RE.test(identifier)) {
        res.status(404).json({
          error: 'Account not found by UID. Provide a valid email address to pre-approve them.',
        });
        return;
      }

      store.pendingGrants[normalized] = {
        email: normalized,
        plan,
        durationDays,
        grantedAt: nowIso,
        grantedBy: DEFAULT_FOUNDER_TITLE,
        note,
      };
      saveStore(options.dbPath, store);
      res.status(201).json({
        ok: true,
        mode: 'pre_approved',
        dashboard: buildFounderDashboardPayload(store, founderEmail),
      });
    }
  );

  router.post(
    '/founder/users/:uid/revoke',
    requireAuth,
    requireFounder,
    (req: AuthedRequest, res: Response) => {
      const uid = String(req.params.uid || '').trim();
      const store = loadStore(options.dbPath);
      const target = store.accounts[uid];
      if (!target) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      if (isRecordFounder(target, founderEmail)) {
        res.status(400).json({ error: 'Supreme Founder status is permanent and cannot be revoked.' });
        return;
      }

      const nowIso = new Date().toISOString();
      target.isPremium = false;
      target.tier = 'local';
      target.badge = null;
      target.membershipPlan = null;
      target.expiresAt = null;
      target.approvedBy = null;

      store.history.push({
        id: `act-${crypto.randomUUID()}`,
        uid: target.uid,
        email: target.email,
        status: 'revoked',
        timestamp: nowIso,
        detail: `Premium access removed by ${DEFAULT_FOUNDER_TITLE}.`,
      });

      saveStore(options.dbPath, store);
      res.json({
        ok: true,
        dashboard: buildFounderDashboardPayload(store, founderEmail),
      });
    }
  );

  router.patch(
    '/founder/users/:uid/duration',
    requireAuth,
    requireFounder,
    (req: AuthedRequest, res: Response) => {
      const uid = String(req.params.uid || '').trim();
      const store = loadStore(options.dbPath);
      const target = store.accounts[uid];
      if (!target) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      if (isRecordFounder(target, founderEmail)) {
        res.status(400).json({ error: 'Supreme Founder access is permanently Lifetime.' });
        return;
      }

      const planCandidate =
        typeof req.body?.plan === 'string' && VALID_PLAN_IDS.has(req.body.plan.trim())
          ? (req.body.plan.trim() as PremiumPlanId)
          : target.membershipPlan && VALID_PLAN_IDS.has(target.membershipPlan)
          ? (target.membershipPlan as PremiumPlanId)
          : 'Annual';
      const durationDays = parseDurationInput(req.body?.durationDays, planCandidate);

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      target.isPremium = true;
      target.tier = 'royal';
      target.badge = 'V Royal Crown';
      target.membershipPlan = planCandidate;
      target.expiresAt = computeExpiresAt(nowMs, durationDays);
      if (!target.activatedAt) target.activatedAt = nowIso;
      target.approvedBy = DEFAULT_FOUNDER_TITLE;

      store.history.push({
        id: `act-${crypto.randomUUID()}`,
        uid: target.uid,
        email: target.email,
        status: 'duration_updated',
        timestamp: nowIso,
        detail: `Membership duration updated by ${DEFAULT_FOUNDER_TITLE} (${planCandidate}${durationDays ? `, ${durationDays} days` : ', Lifetime'}).`,
      });

      saveStore(options.dbPath, store);
      res.json({
        ok: true,
        dashboard: buildFounderDashboardPayload(store, founderEmail),
      });
    }
  );

  // Read Royal Broadcast feed
  router.get('/premium/broadcasts', (_req: Request, res: Response) => {
    const store = loadStore(options.dbPath);
    res.json({
      items: store.royalBroadcasts
        .slice()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 20),
    });
  });

  // Post a Royal Broadcast — strictly gated to active server-verified V Premium or Supreme Founder
  router.post('/premium/broadcast', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const store = loadStore(options.dbPath);
    const account = getOrCreateAccount(store, user, founderEmail);

    if (!isMembershipActive(account, Boolean(req.isFounder), Date.now())) {
      res.status(403).json({ error: 'V Premium membership is required to send Royal Broadcasts.' });
      return;
    }
    if (message.length < 2 || message.length > 400) {
      res.status(400).json({ error: 'Broadcast message must be between 2 and 400 characters.' });
      return;
    }

    const entry: RoyalBroadcastEntry = {
      id: `rb-${crypto.randomUUID()}`,
      uid: user.uid,
      senderName: req.isFounder
        ? `${user.name || 'Supreme Founder'} (${DEFAULT_FOUNDER_TITLE})`
        : user.name || user.email.split('@')[0] || 'Royal Member',
      isFounder: Boolean(req.isFounder),
      message,
      createdAt: new Date().toISOString(),
    };
    store.royalBroadcasts.push(entry);
    if (store.royalBroadcasts.length > 100) {
      store.royalBroadcasts = store.royalBroadcasts.slice(-100);
    }
    saveStore(options.dbPath, store);
    res.status(201).json({ ok: true, item: entry });
  });

  router.post('/inquiries', (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const projectType = typeof req.body?.projectType === 'string' ? req.body.projectType.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Please provide your name (2–80 characters).' });
      return;
    }
    if (!EMAIL_RE.test(email) || email.length > 120) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (projectType.length < 2 || projectType.length > 60) {
      res.status(400).json({ error: 'Please select an inquiry focus.' });
      return;
    }
    if (message.length < 10 || message.length > 1000) {
      res.status(400).json({ error: 'Please enter a message between 10 and 1,000 characters.' });
      return;
    }

    const store = loadStore(options.dbPath);
    const record: InquiryRecord = {
      id: `INQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      name,
      email,
      projectType,
      message,
      createdAt: new Date().toISOString(),
    };
    store.inquiries.push(record);
    if (store.inquiries.length > 200) {
      store.inquiries = store.inquiries.slice(-200);
    }
    saveStore(options.dbPath, store);
    res.status(201).json({ ok: true, referenceId: record.id, createdAt: record.createdAt });
  });

  return router;
}
