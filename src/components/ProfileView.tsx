import { useState, useEffect } from 'react';
import { Crown, Lock, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppTheme, PremiumStatus, UserProfile } from '../types/vplatform';
import { sanitizeHandle } from '../utils/vlogic';
import { FounderCrownLogo, FounderPillBadge, FounderVerifiedTick } from './FounderBadge';

interface ProfileViewProps {
  theme: AppTheme;
  user: User | null;
  profile: UserProfile | null;
  premiumStatus: PremiumStatus;
  onSaveProfile: (updates: { displayName: string; handle: string; bio: string }) => Promise<void>;
  onSignIn: () => Promise<void>;
  onOpenActivation: () => void;
  onOpenApply: () => void;
  onOpenFounder: () => void;
  onReplayWelcome: () => void;
}

export function ProfileView({
  theme,
  user,
  profile,
  premiumStatus,
  onSaveProfile,
  onSignIn,
  onOpenActivation,
  onOpenApply,
  onOpenFounder,
  onReplayWelcome,
}: ProfileViewProps) {
  const isRoyal = theme === 'royal';
  const isPremium = premiumStatus.isPremium;
  const isFounder = Boolean(premiumStatus.isFounder);

  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || 'Guest User');
  const [handle, setHandle] = useState(profile?.handle || 'guest');
  const [bio, setBio] = useState(profile?.bio || 'Using V.');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setHandle(profile.handle);
      setBio(profile.bio || '');
    } else if (user) {
      setDisplayName(user.displayName || user.email?.split('@')[0] || 'V Member');
      setHandle(sanitizeHandle(user.email?.split('@')[0] || 'v-member'));
    }
  }, [profile, user]);

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'V';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      await onSaveProfile({
        displayName: displayName.trim().slice(0, 64) || 'V Member',
        handle: sanitizeHandle(handle),
        bio: bio.trim().slice(0, 280),
      });
      setSavedMsg('Saved.');
      window.setTimeout(() => setSavedMsg(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className={`text-sm mt-1 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/75'}`}>
          Manage your identity and view your membership status.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Standard Profile Card */}
        <section
          className={`lg:col-span-4 rounded-xl p-6 text-center ${
            isRoyal ? (isPremium ? 'royal-metallic-border' : 'royal-card') : 'local-card'
          }`}
        >
          <div className="relative mx-auto mb-4 w-20 h-20">
            <div
              className={`w-20 h-20 rounded-full flex items-center justify-center text-xl font-semibold border-2 ${
                isPremium
                  ? 'border-[#b08a2e] bg-amber-50 text-[#8a6a1c]'
                  : isRoyal
                  ? 'border-stone-300 bg-stone-100 text-stone-700'
                  : 'border-transparent bg-gradient-to-br from-sky-400 via-violet-500 to-pink-500 text-white shadow-md'
              }`}
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            {isFounder && (
              <span
                className="absolute -top-2.5 left-1/2 -translate-x-1/2 drop-shadow-sm"
                aria-hidden="true"
              >
                <FounderCrownLogo className="w-7 h-7" />
              </span>
            )}
            {isFounder && (
              <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-white p-0.5 shadow-md">
                <FounderVerifiedTick className="w-5 h-5" />
              </span>
            )}
          </div>

          <h2 className="text-lg font-semibold inline-flex items-center justify-center gap-1.5">
            <span>{displayName}</span>
            {isFounder && <FounderVerifiedTick className="w-4 h-4" />}
          </h2>
          <p className={`text-xs mt-0.5 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/70'}`}>
            @{handle}
          </p>

          <div className="mt-3 flex items-center justify-center gap-1.5 text-xs font-medium">
            {isFounder ? (
              <FounderPillBadge label="Supreme Founder" className="px-3 py-1" />
            ) : isPremium ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full gold-badge-pill font-semibold">
                <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{premiumStatus.badge || 'V Royal Crown'}</span>
              </span>
            ) : (
              <span className={`inline-flex items-center gap-1 ${isRoyal ? 'text-stone-500' : 'text-sky-300'}`}>
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Standard Account</span>
              </span>
            )}
          </div>

          <p className={`text-sm mt-4 leading-relaxed ${isRoyal ? 'text-stone-600' : 'text-indigo-100/80'}`}>
            {bio || 'No bio added yet.'}
          </p>

          <div className="mt-6 pt-5 border-t border-current/10 space-y-2">
            {isFounder ? (
              <button
                type="button"
                onClick={onOpenFounder}
                className="gold-luxury-btn w-full py-2.5 rounded-xl text-xs cursor-pointer"
              >
                Open Founder Dashboard
              </button>
            ) : isPremium ? (
              <button
                type="button"
                onClick={onReplayWelcome}
                className="gold-luxury-btn w-full py-2.5 rounded-xl text-xs cursor-pointer"
              >
                View Royal Card
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenApply}
                  className="gold-luxury-btn w-full py-2.5 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Apply for Premium</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenActivation}
                  className={`w-full py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                    isRoyal
                      ? 'border-stone-300 text-stone-700 hover:bg-stone-100'
                      : 'border-indigo-400/30 text-indigo-100 hover:bg-white/5'
                  }`}
                >
                  Activate with Code
                </button>
              </>
            )}
          </div>
        </section>

        {/* Details & Membership Perks */}
        <div className="lg:col-span-8 space-y-6">
          <section className={`rounded-xl p-6 ${isRoyal ? 'royal-card' : 'local-card'}`}>
            <h2 className="text-base font-semibold mb-1">Account Details</h2>
            <p className={`text-xs mb-5 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/75'}`}>
              {user ? 'Saved to your account database.' : 'Sign in with Google to edit your profile.'}
            </p>

            {!user ? (
              <button
                type="button"
                onClick={onSignIn}
                className={`px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                  isRoyal ? 'royal-btn' : 'local-btn'
                }`}
              >
                Sign in with Google
              </button>
            ) : (
              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="prof-name" className="block text-xs font-medium mb-1.5">
                      Display Name
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      maxLength={64}
                      className={`w-full rounded-lg px-3.5 py-2.5 text-sm border focus:outline-none ${
                        isRoyal
                          ? 'bg-white border-stone-300 focus:border-[#b08a2e] text-stone-900'
                          : 'bg-[#0e1226] border-indigo-400/30 focus:border-sky-400 text-white'
                      }`}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-handle" className="block text-xs font-medium mb-1.5">
                      Handle
                    </label>
                    <input
                      id="prof-handle"
                      type="text"
                      value={handle}
                      onChange={(e) => setHandle(e.target.value)}
                      maxLength={32}
                      className={`w-full rounded-lg px-3.5 py-2.5 text-sm border focus:outline-none ${
                        isRoyal
                          ? 'bg-white border-stone-300 focus:border-[#b08a2e] text-stone-900'
                          : 'bg-[#0e1226] border-indigo-400/30 focus:border-sky-400 text-white'
                      }`}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="prof-bio" className="block text-xs font-medium mb-1.5">
                    Bio
                  </label>
                  <textarea
                    id="prof-bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    maxLength={280}
                    className={`w-full rounded-lg px-3.5 py-2.5 text-sm border focus:outline-none resize-none ${
                      isRoyal
                        ? 'bg-white border-stone-300 focus:border-[#b08a2e] text-stone-900'
                        : 'bg-[#0e1226] border-indigo-400/30 focus:border-sky-400 text-white'
                    }`}
                  />
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className={`px-5 py-2 rounded-lg text-sm font-medium cursor-pointer disabled:opacity-60 ${
                      isRoyal ? 'royal-btn' : 'local-btn'
                    }`}
                  >
                    {saving ? 'Saving…' : 'Save Changes'}
                  </button>
                  {savedMsg && (
                    <span className={`text-xs font-medium ${isRoyal ? 'text-[#9a7724]' : 'text-sky-300'}`}>
                      {savedMsg}
                    </span>
                  )}
                </div>
              </form>
            )}
          </section>

          <section className={`rounded-xl p-6 ${isRoyal ? 'royal-card' : 'local-card'}`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold">Membership Features</h2>
              {!isPremium && (
                <button
                  type="button"
                  onClick={onOpenActivation}
                  className={`text-xs font-medium underline underline-offset-4 cursor-pointer ${
                    isRoyal ? 'text-[#9a7724]' : 'text-amber-400'
                  }`}
                >
                  Enter Code
                </button>
              )}
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {[
                'Royal Lounge channel',
                'Gold message highlights',
                'Verified Crown badge',
                'Royal Broadcast messages',
              ].map((perk) => (
                <div
                  key={perk}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs font-medium ${
                    isRoyal ? 'bg-stone-50 border-stone-200' : 'bg-indigo-950/60 border-indigo-400/20 text-indigo-50'
                  }`}
                >
                  <span>{perk}</span>
                  {isPremium ? (
                    <Crown className="w-3.5 h-3.5 text-[#b08a2e]" aria-label="Unlocked" />
                  ) : (
                    <Lock className={`w-3.5 h-3.5 ${isRoyal ? 'opacity-45' : 'text-amber-300/70'}`} aria-label="Locked" />
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
