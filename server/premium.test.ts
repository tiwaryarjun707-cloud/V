import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express, { Request, Response, NextFunction } from 'express';
import {
  DEFAULT_CODE_DIGEST_HEX,
  DEFAULT_FOUNDER_EMAIL,
  DEFAULT_FOUNDER_TITLE,
  DEFAULT_FOUNDER_WHATSAPP,
  SECRET_SALT,
  computeSaltedDigest,
  createFirebaseTokenVerifier,
  createPremiumRouter,
  loadStore,
  saveStore,
  signEntitlementToken,
  verifyActivationCode,
  type VerifiedUser,
} from './premium.js';

const ACTIVE_CODE = '3110';
const OLD_CODE = '.ARJUNN.';
const PROJECT_ID = 'precise-camp-4gcdj';
const SIGNING_SECRET = 'test-hmac-secret-key-for-entitlements';

const ALICE: VerifiedUser = {
  uid: 'uid-alice-001',
  email: 'alice@example.com',
  emailVerified: true,
  name: 'Alice Vance',
};

const BOB: VerifiedUser = {
  uid: 'uid-bob-002',
  email: 'bob@example.com',
  emailVerified: true,
  name: 'Bob Sterling',
};

function signTestJwt(
  payload: Record<string, unknown>,
  privateKeyPem: string,
  header: Record<string, unknown> = { alg: 'RS256', kid: 'kid-1', typ: 'JWT' }
): string {
  const h = Buffer.from(JSON.stringify(header)).toString('base64url');
  const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${h}.${p}`);
  signer.end();
  const sig = signer.sign(privateKeyPem).toString('base64url');
  return `${h}.${p}.${sig}`;
}

async function startTestServer(options: {
  dbPath: string;
  tokenMap?: Record<string, VerifiedUser>;
  verifyToken?: (token: string) => Promise<VerifiedUser | null>;
}) {
  const app = express();
  app.use(express.json({ limit: '64kb' }));
  app.use(
    (err: SyntaxError & { status?: number }, _req: Request, res: Response, next: NextFunction) => {
      if (err && err.status === 400 && 'body' in err) {
        res.status(400).json({ error: 'Malformed JSON request body.' });
        return;
      }
      next(err);
    }
  );

  const verifyToken =
    options.verifyToken ||
    (async (token: string) => options.tokenMap?.[token] ?? null);

  app.use(
    '/api',
    createPremiumRouter({
      dbPath: options.dbPath,
      signingSecret: SIGNING_SECRET,
      verifyToken,
      projectConfigured: true,
    })
  );

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind ephemeral test port');
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return {
    baseUrl,
    close: () => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}

describe('verifyActivationCode (digest, normalization, and security)', () => {
  it('matches the production salted SHA-256 digest for 3110', () => {
    const computedHex = computeSaltedDigest(ACTIVE_CODE, SECRET_SALT).toString('hex');
    assert.equal(computedHex, DEFAULT_CODE_DIGEST_HEX);
    assert.equal(verifyActivationCode(ACTIVE_CODE, { envOverride: '' }), true);
  });

  it('trims surrounding whitespace, tabs, newlines, and invisible zero-width characters', () => {
    assert.equal(verifyActivationCode(`  ${ACTIVE_CODE}  `, { envOverride: '' }), true);
    assert.equal(verifyActivationCode(`\n\t${ACTIVE_CODE}\r\n`, { envOverride: '' }), true);
    assert.equal(verifyActivationCode(`\u200B${ACTIVE_CODE}\u200D\uFEFF`, { envOverride: '' }), true);
  });

  it('rejects old code, wrong digits, wrapped parentheses, empty, oversized, and non-string inputs', () => {
    const invalidInputs: unknown[] = [
      OLD_CODE,
      '0000',
      '3111',
      '31100',
      `(${ACTIVE_CODE})`,
      `"${ACTIVE_CODE}"`,
      '',
      '   \u200B  ',
      '3'.repeat(65),
      null,
      undefined,
      3110,
      { code: ACTIVE_CODE },
    ];
    for (const candidate of invalidInputs) {
      assert.equal(
        verifyActivationCode(candidate as string, { envOverride: '' }),
        false,
        `Expected rejection for input: ${JSON.stringify(candidate)}`
      );
    }
  });

  it('respects PREMIUM_ACTIVATION_CODE envOverride and rejects 3110 when overridden', () => {
    assert.equal(verifyActivationCode('CUSTOM-999', { envOverride: 'CUSTOM-999' }), true);
    assert.equal(verifyActivationCode(ACTIVE_CODE, { envOverride: 'CUSTOM-999' }), false);
  });
});

describe('signEntitlementToken', () => {
  it('produces a valid base64url HMAC-SHA256 signed payload', () => {
    const activatedAt = '2026-12-19T07:20:00.000Z';
    const token = signEntitlementToken(ALICE.uid, activatedAt, SIGNING_SECRET);
    const [payloadB64, sig] = token.split('.');
    assert.ok(payloadB64 && sig);

    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
    assert.deepEqual(decoded, { uid: ALICE.uid, tier: 'royal', role: 'royal', activatedAt });

    const expectedSig = crypto
      .createHmac('sha256', SIGNING_SECRET)
      .update(payloadB64)
      .digest('base64url');
    assert.equal(sig, expectedSig);

    const founderToken = signEntitlementToken('uid-f', activatedAt, SIGNING_SECRET, 'founder');
    const founderDecoded = JSON.parse(Buffer.from(founderToken.split('.')[0], 'base64url').toString('utf-8'));
    assert.deepEqual(founderDecoded, { uid: 'uid-f', tier: 'royal', role: 'founder', activatedAt });
  });
});

describe('createFirebaseTokenVerifier (RS256 & key rotation)', () => {
  const key1 = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const key2 = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pub1Pem = key1.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const priv1Pem = key1.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const pub2Pem = key2.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const priv2Pem = key2.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const nowSec = Math.floor(Date.now() / 1000);

  const validPayload = (overrides: Record<string, unknown> = {}) => ({
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub: ALICE.uid,
    email: ALICE.email,
    email_verified: true,
    name: ALICE.name,
    iat: nowSec - 10,
    exp: nowSec + 3600,
    ...overrides,
  });

  it('verifies a valid RS256 Firebase ID token and extracts user claims', async () => {
    const verifier = createFirebaseTokenVerifier({
      projectId: PROJECT_ID,
      nowMs: () => nowSec * 1000,
      fetchCerts: async () => ({ 'kid-1': pub1Pem }),
    });
    const jwt = signTestJwt(validPayload(), priv1Pem);
    const user = await verifier(jwt);
    assert.deepEqual(user, ALICE);
  });

  it('allows token within the 30s expiration clock-skew grace window', async () => {
    const verifier = createFirebaseTokenVerifier({
      projectId: PROJECT_ID,
      nowMs: () => nowSec * 1000,
      fetchCerts: async () => ({ 'kid-1': pub1Pem }),
    });
    const jwt = signTestJwt(validPayload({ exp: nowSec - 10 }), priv1Pem);
    const user = await verifier(jwt);
    assert.equal(user?.uid, ALICE.uid);
  });

  it('force-refreshes certs when Google rotates signing keys (missing kid)', async () => {
    let calls: boolean[] = [];
    const verifier = createFirebaseTokenVerifier({
      projectId: PROJECT_ID,
      nowMs: () => nowSec * 1000,
      fetchCerts: async (forceRefresh): Promise<Record<string, string>> => {
        calls.push(forceRefresh);
        return forceRefresh ? { 'kid-2': pub2Pem } : { 'kid-1': pub1Pem };
      },
    });
    const rotatedJwt = signTestJwt(validPayload(), priv2Pem, {
      alg: 'RS256',
      kid: 'kid-2',
      typ: 'JWT',
    });
    const user = await verifier(rotatedJwt);
    assert.equal(user?.uid, ALICE.uid);
    assert.deepEqual(calls, [false, true]);
  });

  it('rejects expired, future-iat, wrong-aud, wrong-iss, non-RS256, tampered, and malformed tokens', async () => {
    const verifier = createFirebaseTokenVerifier({
      projectId: PROJECT_ID,
      nowMs: () => nowSec * 1000,
      fetchCerts: async () => ({ 'kid-1': pub1Pem }),
    });

    const cases = [
      'not-a-jwt',
      'a.b',
      signTestJwt(validPayload({ exp: nowSec - 60 }), priv1Pem),
      signTestJwt(validPayload({ iat: nowSec + 600 }), priv1Pem),
      signTestJwt(validPayload({ aud: 'other-project' }), priv1Pem),
      signTestJwt(validPayload({ iss: 'https://securetoken.google.com/other-project' }), priv1Pem),
      signTestJwt(validPayload({ sub: '' }), priv1Pem),
      signTestJwt(validPayload(), priv1Pem, { alg: 'HS256', kid: 'kid-1' }),
      signTestJwt(validPayload(), priv1Pem, { alg: 'RS256' }),
      signTestJwt(validPayload(), priv2Pem, { alg: 'RS256', kid: 'kid-1' }),
    ];

    for (const bad of cases) {
      const result = await verifier(bad);
      assert.equal(result, null, `Expected null for invalid JWT: ${bad.slice(0, 32)}`);
    }
  });
});

describe('Premium Activation HTTP API (end-to-end with code 3110)', () => {
  let tmpDir: string;
  let dbPath: string;
  let baseUrl: string;
  let closeServer: () => Promise<void>;

  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'v-premium-test-'));
    dbPath = path.join(tmpDir, 'store.json');
    const srv = await startTestServer({
      dbPath,
      tokenMap: {
        'tok-alice': ALICE,
        'tok-bob': BOB,
      },
    });
    baseUrl = srv.baseUrl;
    closeServer = srv.close;
  });

  afterEach(async () => {
    await closeServer();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('serves /api/health', async () => {
    const resp = await fetch(`${baseUrl}/api/health`);
    assert.equal(resp.status, 200);
    const body = await resp.json();
    assert.deepEqual(body, { ok: true, service: 'v-royal-api', projectConfigured: true });
  });

  it('returns 401 when calling /status or /activate without valid Bearer auth', async () => {
    const s1 = await fetch(`${baseUrl}/api/premium/status`);
    assert.equal(s1.status, 401);

    const s2 = await fetch(`${baseUrl}/api/premium/status`, {
      headers: { Authorization: 'Bearer unknown-token' },
    });
    assert.equal(s2.status, 401);

    const a1 = await fetch(`${baseUrl}/api/premium/activate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: ACTIVE_CODE }),
    });
    assert.equal(a1.status, 401);

    const a2 = await fetch(`${baseUrl}/api/premium/activate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Basic abc123',
      },
      body: JSON.stringify({ code: ACTIVE_CODE }),
    });
    assert.equal(a2.status, 401);
  });

  it('returns 400 cleanly on malformed JSON body', async () => {
    const resp = await fetch(`${baseUrl}/api/premium/activate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-alice',
      },
      body: '{invalid-json',
    });
    assert.equal(resp.status, 400);
    const data = await resp.json();
    assert.equal(data.error, 'Malformed JSON request body.');
  });

  it('initializes a local account with unlimited attempts enabled', async () => {
    const resp = await fetch(`${baseUrl}/api/premium/status`, {
      headers: { Authorization: 'Bearer tok-alice' },
    });
    assert.equal(resp.status, 200);
    const status = await resp.json();
    assert.equal(status.uid, ALICE.uid);
    assert.equal(status.isPremium, false);
    assert.equal(status.tier, 'local');
    assert.equal(status.badge, null);
    assert.equal(status.attemptsRemaining, null);
    assert.equal(status.maxAttempts, null);
    assert.equal(status.unlimitedAttempts, true);
    assert.equal(status.lockedUntil, null);
    assert.equal(status.entitlementProof, null);
    assert.deepEqual(status.history, []);
  });

  it('rejects invalid codes with 403 and records history without locking out (unlimited attempts)', async () => {
    const wrongCodes: unknown[] = [OLD_CODE, '0000', '1111', '(3110)', '', '   ', 3110, null, {}, 'x1', 'x2', 'x3'];
    for (const bad of wrongCodes) {
      const resp = await fetch(`${baseUrl}/api/premium/activate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer tok-alice',
        },
        body: JSON.stringify({ code: bad }),
      });
      assert.equal(resp.status, 403, `Expected 403 (never 429) for ${JSON.stringify(bad)}`);
      const data = await resp.json();
      assert.equal(data.ok, false);
      assert.equal(data.error, 'Invalid Premium Code');
      assert.equal(data.status.isPremium, false);
      assert.equal(data.status.lockedUntil, null);
      assert.equal(data.status.unlimitedAttempts, true);
    }

    // 13th attempt with 3110 must still succeed immediately
    const okResp = await fetch(`${baseUrl}/api/premium/activate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-alice',
      },
      body: JSON.stringify({ code: ACTIVE_CODE }),
    });
    assert.equal(okResp.status, 200);
    const okData = await okResp.json();
    assert.equal(okData.ok, true);
    assert.equal(okData.message, 'WELCOME TO V PREMIUM');
    assert.equal(okData.status.isPremium, true);
    assert.equal(okData.status.tier, 'royal');
    assert.equal(okData.status.badge, 'V Royal Crown');
    assert.ok(okData.status.entitlementProof);
    assert.ok(okData.status.history.some((h: { status: string }) => h.status === 'success'));
    assert.ok(okData.status.history.some((h: { status: string }) => h.status === 'invalid'));
  });

  it('activates cleanly with 3110 (including whitespace/zero-width padding) and persists across reloads', async () => {
    const resp = await fetch(`${baseUrl}/api/premium/activate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-alice',
      },
      body: JSON.stringify({ code: `  \u200B${ACTIVE_CODE}\n ` }),
    });
    assert.equal(resp.status, 200);
    const data = await resp.json();
    assert.equal(data.ok, true);
    assert.equal(data.status.isPremium, true);
    assert.equal(data.status.badge, 'V Royal Crown');

    // Verify directly on disk (survives logout/login and server restart)
    const persisted = loadStore(dbPath);
    assert.equal(persisted.accounts[ALICE.uid]?.isPremium, true);
    assert.equal(persisted.accounts[ALICE.uid]?.tier, 'royal');
    assert.equal(persisted.accounts[ALICE.uid]?.badge, 'V Royal Crown');
    assert.deepEqual(persisted.accounts[ALICE.uid]?.failedAttempts, []);
    assert.equal(persisted.accounts[ALICE.uid]?.lockedUntil, null);

    // Simulate returning session
    const statusResp = await fetch(`${baseUrl}/api/premium/status`, {
      headers: { Authorization: 'Bearer tok-alice' },
    });
    assert.equal(statusResp.status, 200);
    const reloaded = await statusResp.json();
    assert.equal(reloaded.isPremium, true);
    assert.equal(reloaded.tier, 'royal');
    assert.ok(reloaded.entitlementProof);
  });

  it('is idempotent when called again on an already-activated account', async () => {
    await fetch(`${baseUrl}/api/premium/activate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-alice',
      },
      body: JSON.stringify({ code: ACTIVE_CODE }),
    });

    const second = await fetch(`${baseUrl}/api/premium/activate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-alice',
      },
      body: JSON.stringify({ code: ACTIVE_CODE }),
    });
    assert.equal(second.status, 200);
    const secondData = await second.json();
    assert.equal(secondData.ok, true);
    assert.equal(secondData.alreadyActive, true);
    assert.equal(secondData.status.isPremium, true);
    assert.equal(
      secondData.status.history.filter((h: { status: string }) => h.status === 'success').length,
      1
    );
  });

  it('clears legacy lockedUntil timestamps from older store records and allows 3110', async () => {
    const legacy = loadStore(dbPath);
    legacy.accounts[ALICE.uid] = {
      uid: ALICE.uid,
      email: ALICE.email,
      isPremium: false,
      tier: 'local',
      badge: null,
      activatedAt: null,
      failedAttempts: [Date.now() - 1000, Date.now() - 500],
      lockedUntil: Date.now() + 15 * 60 * 1000,
    };
    saveStore(dbPath, legacy);

    const activateResp = await fetch(`${baseUrl}/api/premium/activate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-alice',
      },
      body: JSON.stringify({ code: ACTIVE_CODE }),
    });
    assert.equal(activateResp.status, 200);
    const data = await activateResp.json();
    assert.equal(data.ok, true);
    assert.equal(data.status.isPremium, true);
    assert.equal(data.status.lockedUntil, null);
  });

  it('keeps premium entitlements and history strictly isolated between users', async () => {
    await fetch(`${baseUrl}/api/premium/activate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-alice',
      },
      body: JSON.stringify({ code: ACTIVE_CODE }),
    });

    const bobResp = await fetch(`${baseUrl}/api/premium/status`, {
      headers: { Authorization: 'Bearer tok-bob' },
    });
    assert.equal(bobResp.status, 200);
    const bobStatus = await bobResp.json();
    assert.equal(bobStatus.isPremium, false);
    assert.equal(bobStatus.tier, 'local');
    assert.equal(bobStatus.badge, null);
    assert.deepEqual(bobStatus.history, []);
  });

  it('gates Royal Broadcasts strictly to server-verified premium accounts', async () => {
    // Unauthenticated -> 401
    const unauth = await fetch(`${baseUrl}/api/premium/broadcast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hello world' }),
    });
    assert.equal(unauth.status, 401);

    // Non-premium (Bob) -> 403
    const forbidden = await fetch(`${baseUrl}/api/premium/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-bob',
      },
      body: JSON.stringify({ message: 'Trying to broadcast' }),
    });
    assert.equal(forbidden.status, 403);

    // Activate Alice with 3110
    await fetch(`${baseUrl}/api/premium/activate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-alice',
      },
      body: JSON.stringify({ code: ACTIVE_CODE }),
    });

    // Validation errors -> 400
    const tooShort = await fetch(`${baseUrl}/api/premium/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-alice',
      },
      body: JSON.stringify({ message: 'a' }),
    });
    assert.equal(tooShort.status, 400);

    // Valid premium broadcast -> 201 and readable in GET /api/premium/broadcasts
    const created = await fetch(`${baseUrl}/api/premium/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-alice',
      },
      body: JSON.stringify({ message: 'Royal greetings from Alice.' }),
    });
    assert.equal(created.status, 201);
    const createdData = await created.json();
    assert.equal(createdData.ok, true);
    assert.equal(createdData.item.senderName, ALICE.name);

    const feedResp = await fetch(`${baseUrl}/api/premium/broadcasts`);
    assert.equal(feedResp.status, 200);
    const feed = await feedResp.json();
    assert.ok(
      feed.items.some((item: { message: string }) => item.message === 'Royal greetings from Alice.')
    );
  });
});

describe('Founder-Controlled Premium Approval System (RBAC, WhatsApp, lifecycle)', () => {
  const FOUNDER: VerifiedUser = {
    uid: 'uid-founder-000',
    email: DEFAULT_FOUNDER_EMAIL,
    emailVerified: true,
    name: 'Amit Tiwary',
  };

  const FOUNDER_UNVERIFIED: VerifiedUser = {
    uid: 'uid-founder-unverified',
    email: DEFAULT_FOUNDER_EMAIL,
    emailVerified: false,
    name: 'Spoofed Unverified',
  };

  const CHARLIE: VerifiedUser = {
    uid: 'uid-charlie-003',
    email: 'charlie@example.com',
    emailVerified: true,
    name: 'Charlie Crown',
  };

  let tmpDir: string;
  let dbPath: string;
  let baseUrl: string;
  let closeServer: () => Promise<void>;

  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'v-founder-test-'));
    dbPath = path.join(tmpDir, 'store.json');
    const srv = await startTestServer({
      dbPath,
      tokenMap: {
        'tok-founder': FOUNDER,
        'tok-founder-unverified': FOUNDER_UNVERIFIED,
        'tok-alice': ALICE,
        'tok-bob': BOB,
        'tok-charlie': CHARLIE,
      },
    });
    baseUrl = srv.baseUrl;
    closeServer = srv.close;
  });

  afterEach(async () => {
    await closeServer();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('exposes non-sensitive public config with founderTitle, WhatsApp target, and 4 plans', async () => {
    const resp = await fetch(`${baseUrl}/api/premium/config`);
    assert.equal(resp.status, 200);
    const cfg = await resp.json();
    assert.equal(cfg.founderTitle, DEFAULT_FOUNDER_TITLE);
    assert.equal(cfg.founderWhatsAppWaMe, DEFAULT_FOUNDER_WHATSAPP);
    assert.equal(cfg.plans.length, 4);
    assert.deepEqual(
      cfg.plans.map((p: { id: string }) => p.id),
      ['Monthly', 'Quarterly', 'Annual', 'Lifetime']
    );
  });

  it('grants permanent Supreme Founder privileges only to verified founder email', async () => {
    const fResp = await fetch(`${baseUrl}/api/premium/status`, {
      headers: { Authorization: 'Bearer tok-founder' },
    });
    assert.equal(fResp.status, 200);
    const fStatus = await fResp.json();
    assert.equal(fStatus.isFounder, true);
    assert.equal(fStatus.isPremium, true);
    assert.equal(fStatus.badge, DEFAULT_FOUNDER_TITLE);
    assert.equal(fStatus.membershipPlan, 'Founder');
    assert.equal(fStatus.expiresAt, null);
    assert.ok(fStatus.entitlementProof);

    // Founder can broadcast immediately without activating any code
    const bResp = await fetch(`${baseUrl}/api/premium/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-founder',
      },
      body: JSON.stringify({ message: 'Imperial decree from the Supreme Founder.' }),
    });
    assert.equal(bResp.status, 201);
    const bData = await bResp.json();
    assert.equal(bData.item.isFounder, true);
    assert.ok(bData.item.senderName.includes(DEFAULT_FOUNDER_TITLE));

    // Unverified email matching founder email MUST NOT receive Founder status or admin access
    const uResp = await fetch(`${baseUrl}/api/premium/status`, {
      headers: { Authorization: 'Bearer tok-founder-unverified' },
    });
    assert.equal(uResp.status, 200);
    const uStatus = await uResp.json();
    assert.equal(uStatus.isFounder, false);
    assert.equal(uStatus.isPremium, false);

    const uAdmin = await fetch(`${baseUrl}/api/founder/applications`, {
      headers: { Authorization: 'Bearer tok-founder-unverified' },
    });
    assert.equal(uAdmin.status, 403);
  });

  it('validates application fields, stores pending request, builds prefilled WhatsApp URL, and keeps Premium LOCKED', async () => {
    // Missing / invalid auth -> 401
    const unauth = await fetch(`${baseUrl}/api/premium/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(unauth.status, 401);

    // Bad payload -> 400
    const bad = await fetch(`${baseUrl}/api/premium/apply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-alice',
      },
      body: JSON.stringify({
        fullName: 'A',
        email: 'not-an-email',
        whatsappNumber: '123',
        username: 'a!',
        reason: 'short',
        plan: 'Platinum',
      }),
    });
    assert.equal(bad.status, 400);

    // Valid submission -> 201, WhatsApp URL prefilled, Premium STILL LOCKED
    const payload = {
      fullName: 'Alice Vance',
      email: 'alice.apply@example.com',
      whatsappNumber: '+91 9876543210',
      username: '@alice_vance',
      reason: 'I would love to join the Royal Lounge and connect with members.',
      plan: 'Quarterly',
    };
    const resp = await fetch(`${baseUrl}/api/premium/apply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-alice',
      },
      body: JSON.stringify(payload),
    });
    assert.equal(resp.status, 201);
    const data = await resp.json();
    assert.equal(data.ok, true);
    assert.equal(data.application.status, 'pending');
    assert.equal(data.application.username, 'alice_vance');
    assert.equal(data.application.durationDays, 90);
    assert.equal(data.status.isPremium, false);
    assert.equal(data.status.tier, 'local');
    assert.equal(data.status.myApplications.length, 1);

    // Verify WhatsApp handoff URL contains all submitted fields and app ID
    assert.ok(data.whatsappUrl.startsWith(`https://wa.me/${DEFAULT_FOUNDER_WHATSAPP}?text=`));
    const decodedText = decodeURIComponent(data.whatsappUrl.split('?text=')[1]);
    for (const expected of [
      data.application.id,
      payload.fullName,
      payload.email,
      payload.whatsappNumber,
      '@alice_vance',
      payload.plan,
      payload.reason,
    ]) {
      assert.ok(decodedText.includes(expected), `WhatsApp text missing: ${expected}`);
    }

    // Confirm broadcast stays 403 until Founder approves
    const bResp = await fetch(`${baseUrl}/api/premium/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-alice',
      },
      body: JSON.stringify({ message: 'Should fail before approval' }),
    });
    assert.equal(bResp.status, 403);
  });

  it('blocks ordinary users with 403 on every /api/founder/* endpoint', async () => {
    const endpoints: Array<[string, string, unknown?]> = [
      ['GET', '/api/founder/applications'],
      ['POST', '/api/founder/applications/APP-FAKE/approve', { plan: 'Lifetime', durationDays: null }],
      ['POST', '/api/founder/applications/APP-FAKE/reject', { note: 'No' }],
      ['POST', '/api/founder/users/grant', { emailOrUid: ALICE.uid, plan: 'Lifetime', durationDays: null }],
      ['POST', `/api/founder/users/${BOB.uid}/revoke`],
      ['PATCH', `/api/founder/users/${ALICE.uid}/duration`, { plan: 'Lifetime', durationDays: null }],
    ];
    for (const [method, endpoint, body] of endpoints) {
      const resp = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: {
          Authorization: 'Bearer tok-alice',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      assert.equal(resp.status, 403, `Expected 403 for ordinary user on ${method} ${endpoint}`);
    }
  });

  it('supports approve, reject, manual grant, pre-approval, duration update, revoke, and Founder protection', async () => {
    // 1. Alice and Bob submit applications
    const aAppResp = await fetch(`${baseUrl}/api/premium/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-alice' },
      body: JSON.stringify({
        fullName: 'Alice Vance',
        email: ALICE.email,
        whatsappNumber: '+91 9876543210',
        username: 'alice_v',
        reason: 'Want full royal access for my community.',
        plan: 'Monthly',
      }),
    });
    const aApp = (await aAppResp.json()).application;

    const bAppResp = await fetch(`${baseUrl}/api/premium/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-bob' },
      body: JSON.stringify({
        fullName: 'Bob Sterling',
        email: BOB.email,
        whatsappNumber: '+91 9876543211',
        username: 'bob_s',
        reason: 'Applying for testing rejection workflow.',
        plan: 'Annual',
      }),
    });
    const bApp = (await bAppResp.json()).application;

    // 2. Founder signs in (persisting Founder account) and views dashboard summary
    await fetch(`${baseUrl}/api/premium/status`, {
      headers: { Authorization: 'Bearer tok-founder' },
    });
    const dashResp = await fetch(`${baseUrl}/api/founder/applications`, {
      headers: { Authorization: 'Bearer tok-founder' },
    });
    assert.equal(dashResp.status, 200);
    const dash = await dashResp.json();
    assert.equal(dash.summary.pendingCount, 2);
    assert.equal(dash.accounts[0].isFounder, true);

    // 3. Founder approves Alice with custom 45-day duration -> Alice auto-upgrades & can broadcast
    const approveResp = await fetch(`${baseUrl}/api/founder/applications/${aApp.id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-founder' },
      body: JSON.stringify({ plan: 'Quarterly', durationDays: 45, note: 'Welcome aboard!' }),
    });
    assert.equal(approveResp.status, 200);
    const approvedData = await approveResp.json();
    assert.equal(approvedData.application.status, 'approved');
    assert.equal(approvedData.application.durationDays, 45);

    const aliceStatusResp = await fetch(`${baseUrl}/api/premium/status`, {
      headers: { Authorization: 'Bearer tok-alice' },
    });
    const aliceStatus = await aliceStatusResp.json();
    assert.equal(aliceStatus.isPremium, true);
    assert.equal(aliceStatus.tier, 'royal');
    assert.equal(aliceStatus.badge, 'V Royal Crown');
    assert.equal(aliceStatus.membershipPlan, 'Quarterly');
    assert.ok(aliceStatus.expiresAt);
    assert.equal(aliceStatus.myApplications[0].adminNote, 'Welcome aboard!');

    const aliceBroadcast = await fetch(`${baseUrl}/api/premium/broadcast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-alice' },
      body: JSON.stringify({ message: 'Approved by the Supreme Founder!' }),
    });
    assert.equal(aliceBroadcast.status, 201);

    // 4. Founder rejects Bob -> Bob stays locked
    const rejectResp = await fetch(`${baseUrl}/api/founder/applications/${bApp.id}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-founder' },
      body: JSON.stringify({ note: 'Please provide more details.' }),
    });
    assert.equal(rejectResp.status, 200);
    const bobStatus = await (
      await fetch(`${baseUrl}/api/premium/status`, {
        headers: { Authorization: 'Bearer tok-bob' },
      })
    ).json();
    assert.equal(bobStatus.isPremium, false);
    assert.equal(bobStatus.myApplications[0].status, 'rejected');

    // 5. Founder updates Alice duration to Lifetime (expiresAt -> null)
    const durResp = await fetch(`${baseUrl}/api/founder/users/${ALICE.uid}/duration`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-founder' },
      body: JSON.stringify({ plan: 'Lifetime', durationDays: null }),
    });
    assert.equal(durResp.status, 200);
    const aliceLifetime = await (
      await fetch(`${baseUrl}/api/premium/status`, {
        headers: { Authorization: 'Bearer tok-alice' },
      })
    ).json();
    assert.equal(aliceLifetime.membershipPlan, 'Lifetime');
    assert.equal(aliceLifetime.expiresAt, null);

    // 6. Founder manually activates Bob by email
    const manualResp = await fetch(`${baseUrl}/api/founder/users/grant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-founder' },
      body: JSON.stringify({ emailOrUid: BOB.email, plan: 'Monthly', durationDays: 30 }),
    });
    assert.equal(manualResp.status, 200);
    assert.equal((await manualResp.json()).mode, 'activated');
    const bobAfterGrant = await (
      await fetch(`${baseUrl}/api/premium/status`, {
        headers: { Authorization: 'Bearer tok-bob' },
      })
    ).json();
    assert.equal(bobAfterGrant.isPremium, true);

    // 7. Founder pre-approves Charlie BEFORE Charlie signs in -> auto-activates on first sign-in
    const preResp = await fetch(`${baseUrl}/api/founder/users/grant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-founder' },
      body: JSON.stringify({ emailOrUid: CHARLIE.email, plan: 'Annual', durationDays: 365 }),
    });
    assert.equal(preResp.status, 201);
    assert.equal((await preResp.json()).mode, 'pre_approved');
    const charlieStatus = await (
      await fetch(`${baseUrl}/api/premium/status`, {
        headers: { Authorization: 'Bearer tok-charlie' },
      })
    ).json();
    assert.equal(charlieStatus.isPremium, true);
    assert.equal(charlieStatus.membershipPlan, 'Annual');

    // 8. Founder revokes Bob -> Bob loses Premium & cannot broadcast
    const revResp = await fetch(`${baseUrl}/api/founder/users/${BOB.uid}/revoke`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-founder' },
    });
    assert.equal(revResp.status, 200);
    const bobRevoked = await (
      await fetch(`${baseUrl}/api/premium/status`, {
        headers: { Authorization: 'Bearer tok-bob' },
      })
    ).json();
    assert.equal(bobRevoked.isPremium, false);

    // 9. Founder account CANNOT be revoked or have duration altered
    const revFounder = await fetch(`${baseUrl}/api/founder/users/${FOUNDER.uid}/revoke`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-founder' },
    });
    assert.equal(revFounder.status, 400);

    const durFounder = await fetch(`${baseUrl}/api/founder/users/${FOUNDER.uid}/duration`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-founder' },
      body: JSON.stringify({ plan: 'Monthly', durationDays: 1 }),
    });
    assert.equal(durFounder.status, 400);
  });

  it('automatically expires Premium membership once expiresAt has passed', async () => {
    const store = loadStore(dbPath);
    store.accounts[ALICE.uid] = {
      uid: ALICE.uid,
      email: ALICE.email,
      displayName: ALICE.name,
      isPremium: true,
      tier: 'royal',
      badge: 'V Royal Crown',
      membershipPlan: 'Monthly',
      activatedAt: new Date(Date.now() - 40 * 86400 * 1000).toISOString(),
      expiresAt: new Date(Date.now() - 1000).toISOString(),
      approvedBy: DEFAULT_FOUNDER_TITLE,
      failedAttempts: [],
      lockedUntil: null,
    };
    saveStore(dbPath, store);

    const statusResp = await fetch(`${baseUrl}/api/premium/status`, {
      headers: { Authorization: 'Bearer tok-alice' },
    });
    const status = await statusResp.json();
    assert.equal(status.isPremium, false);
    assert.equal(status.tier, 'local');
    assert.equal(status.badge, null);

    const bResp = await fetch(`${baseUrl}/api/premium/broadcast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-alice' },
      body: JSON.stringify({ message: 'Expired user trying to broadcast' }),
    });
    assert.equal(bResp.status, 403);
  });
});

