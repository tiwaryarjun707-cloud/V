import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessChannel,
  computeParticleCount,
  formatRelativeTime,
  resolveThemeAccess,
  sanitizeHandle,
  validateContactInquiry,
  validateMessageBody,
} from './vlogic';

test('resolveThemeAccess distinguishes preview mode from verified V Premium', () => {
  const regularPreview = resolveThemeAccess('royal', false);
  assert.equal(regularPreview.canUseRoyalThemeFeatures, false);
  assert.equal(regularPreview.isPreviewingRoyal, true);
  assert.ok(regularPreview.lockedFeatureCount > 0);

  const regularLocal = resolveThemeAccess('local', false);
  assert.equal(regularLocal.isPreviewingRoyal, false);
  assert.equal(regularLocal.canUseRoyalThemeFeatures, false);

  const verifiedRoyal = resolveThemeAccess('royal', true);
  assert.equal(verifiedRoyal.canUseRoyalThemeFeatures, true);
  assert.equal(verifiedRoyal.isPreviewingRoyal, false);
  assert.equal(verifiedRoyal.lockedFeatureCount, 0);
});

test('canAccessChannel gates royal-lounge strictly to verified premium members', () => {
  assert.equal(canAccessChannel('global', false), true);
  assert.equal(canAccessChannel('design-lab', false), true);
  assert.equal(canAccessChannel('royal-lounge', false), false);
  assert.equal(canAccessChannel('royal-lounge', true), true);
});

test('validateMessageBody rejects empty and oversized payloads', () => {
  assert.equal(validateMessageBody('   ').valid, false);
  assert.equal(validateMessageBody('a'.repeat(1001)).valid, false);
  const ok = validateMessageBody('  Welcome to V  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.cleaned, 'Welcome to V');
});

test('sanitizeHandle enforces blueprint regex characters and minimum length', () => {
  assert.equal(sanitizeHandle('Arjun <script>!'), 'arjunscript');
  assert.equal(sanitizeHandle('!'), 'v-member');
});

test('computeParticleCount honors reduced motion and scales down on mobile', () => {
  assert.equal(
    computeParticleCount({ density: 'high', isMobile: false, reducedMotion: true, isRoyal: true }),
    0
  );
  const desktopRoyal = computeParticleCount({ density: 'high', isMobile: false, reducedMotion: false, isRoyal: true });
  const mobileRoyal = computeParticleCount({ density: 'high', isMobile: true, reducedMotion: false, isRoyal: true });
  assert.ok(mobileRoyal < desktopRoyal);
  assert.ok(mobileRoyal >= 10);
});

test('validateContactInquiry and formatRelativeTime return expected outputs', () => {
  const errs = validateContactInquiry({ name: '', email: 'bad', projectType: '', message: 'short' });
  assert.ok(errs.name && errs.email && errs.projectType && errs.message);
  assert.deepEqual(
    validateContactInquiry({
      name: 'Maya Chen',
      email: 'maya@nexora.studio',
      projectType: 'Spatial Design',
      message: 'Interested in collaborating on the Aura interactive launch.',
    }),
    {}
  );
  assert.equal(formatRelativeTime(10000, 15000), 'Just now');
  assert.equal(formatRelativeTime(0, 120000), '2m ago');
  assert.equal(formatRelativeTime(0, 7200000), '2h ago');
});
