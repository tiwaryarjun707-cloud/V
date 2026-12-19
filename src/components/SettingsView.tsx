import { Bell, Crown, Lock, Palette, Sliders } from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AppTheme,
  ParticleDensity,
  PremiumStatus,
  SettingsTab,
  UserSettings,
} from '../types/vplatform';
import { FounderCrownLogo, FounderVerifiedTick } from './FounderBadge';

interface SettingsViewProps {
  theme: AppTheme;
  activeTab: SettingsTab;
  user: User | null;
  settings: UserSettings;
  premiumStatus: PremiumStatus;
  onTabChange: (tab: SettingsTab) => void;
  onThemeChange: (theme: AppTheme) => void;
  onSaveSettings: (next: Partial<UserSettings>) => Promise<void>;
  onOpenActivation: () => void;
  onOpenApply: () => void;
  onOpenFounder: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onReplayWelcome: () => void;
}

const TABS: { id: SettingsTab; label: string; icon: typeof Crown; iconColor: string }[] = [
  { id: 'premium', label: 'V Premium', icon: Crown, iconColor: 'text-amber-400' },
  { id: 'appearance', label: 'Appearance', icon: Palette, iconColor: 'text-violet-400' },
  { id: 'preferences', label: 'Preferences', icon: Sliders, iconColor: 'text-emerald-400' },
  { id: 'notifications', label: 'Notifications', icon: Bell, iconColor: 'text-sky-400' },
];

export function SettingsView({
  theme,
  activeTab,
  user,
  settings,
  premiumStatus,
  onTabChange,
  onThemeChange,
  onSaveSettings,
  onOpenActivation,
  onOpenApply,
  onOpenFounder,
  onSignIn,
  onSignOut,
  onReplayWelcome,
}: SettingsViewProps) {
  const isRoyal = theme === 'royal';
  const isPremium = premiumStatus.isPremium;
  const isFounder = Boolean(premiumStatus.isFounder);
  const myApps = premiumStatus.myApplications || [];

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-8 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className={`text-sm mt-1 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/75'}`}>
            Manage your theme, preferences, and V Premium membership.
          </p>
        </div>

        {user ? (
          <div className="flex items-center gap-3 text-xs">
            <span className={isRoyal ? 'text-stone-600' : 'text-indigo-100'}>{user.email}</span>
            <button
              type="button"
              onClick={onSignOut}
              className={`px-3.5 py-2 rounded-lg border cursor-pointer ${
                isRoyal ? 'border-stone-300 hover:bg-stone-100' : 'border-indigo-400/30 hover:bg-white/10'
              }`}
            >
              Sign Out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${
              isRoyal ? 'royal-btn' : 'local-btn'
            }`}
          >
            Sign in with Google
          </button>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Tabs */}
        <aside className={`lg:col-span-3 rounded-xl p-2 space-y-1 ${isRoyal ? 'royal-card' : 'local-card'}`}>
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? isRoyal
                      ? 'bg-amber-50 text-[#1c1917] border border-amber-200'
                      : 'bg-gradient-to-r from-blue-600/25 via-violet-600/25 to-pink-500/20 text-white border border-indigo-400/40'
                    : isRoyal
                    ? 'text-stone-600 hover:bg-stone-100 border border-transparent'
                    : 'text-indigo-100/80 hover:bg-white/8 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 ${isRoyal ? '' : tab.iconColor}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Settings Panel */}
        <section className={`lg:col-span-9 rounded-xl p-6 space-y-6 ${isRoyal ? 'royal-card' : 'local-card'}`}>
          {activeTab === 'premium' && (
            <>
              <div className="rounded-xl vault-gold-surface p-6 text-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
                    {isFounder ? (
                      <FounderCrownLogo className="w-7 h-7" />
                    ) : (
                      <Crown className="w-5 h-5 text-amber-400" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold inline-flex items-center gap-2">
                      <span className="gold-shimmer-text">
                        {isFounder
                          ? 'Supreme Founder'
                          : isPremium
                          ? 'V Premium is Active'
                          : 'V Premium'}
                      </span>
                      {isFounder && <FounderVerifiedTick className="w-4 h-4" />}
                    </h2>
                    <p className="text-xs text-stone-300 mt-1 max-w-md leading-relaxed">
                      {isFounder
                        ? 'Permanent Founder authority active. You have full access to all Premium features and the Founder Admin Dashboard.'
                        : isPremium
                        ? `Verified badge: ${premiumStatus.badge || 'V Royal Crown'}${
                            premiumStatus.membershipPlan ? ` · ${premiumStatus.membershipPlan}` : ''
                          }.`
                        : 'Apply directly for Supreme Founder approval or verify an activation code on the server.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isFounder ? (
                    <button
                      type="button"
                      onClick={onOpenFounder}
                      className="gold-luxury-btn px-5 py-2.5 rounded-xl text-xs cursor-pointer whitespace-nowrap"
                    >
                      Open Founder Dashboard
                    </button>
                  ) : isPremium ? (
                    <button
                      type="button"
                      onClick={onReplayWelcome}
                      className="gold-luxury-btn px-5 py-2.5 rounded-xl text-xs cursor-pointer whitespace-nowrap"
                    >
                      View Royal Card
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={onOpenApply}
                        className="gold-luxury-btn px-4 py-2.5 rounded-xl text-xs cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
                      >
                        <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Apply for Premium</span>
                      </button>
                      <button
                        type="button"
                        onClick={onOpenActivation}
                        className="px-4 py-2.5 rounded-xl text-xs font-medium border border-amber-400/45 text-amber-200 hover:bg-amber-500/10 cursor-pointer whitespace-nowrap"
                      >
                        Activate Premium Code
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 tabular-nums">
                <div className={`rounded-lg p-3.5 border ${isRoyal ? 'bg-stone-50 border-stone-200' : 'bg-indigo-950/60 border-indigo-400/20'}`}>
                  <p className={`text-[11px] mb-1 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/70'}`}>Status</p>
                  <p className={`text-sm font-semibold inline-flex items-center gap-1.5 ${isRoyal ? '' : 'text-white'}`}>
                    <span>{isFounder ? 'Supreme Founder' : isPremium ? 'V Premium' : 'V Local'}</span>
                    {isFounder && <FounderVerifiedTick className="w-3.5 h-3.5" />}
                  </p>
                </div>
                <div className={`rounded-lg p-3.5 border ${isRoyal ? 'bg-stone-50 border-stone-200' : 'bg-indigo-950/60 border-indigo-400/20'}`}>
                  <p className={`text-[11px] mb-1 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/70'}`}>Plan / Expiry</p>
                  <p className={`text-sm font-semibold ${isRoyal ? '' : 'text-white'}`}>
                    {isFounder
                      ? 'Permanent'
                      : isPremium
                      ? premiumStatus.expiresAt
                        ? new Date(premiumStatus.expiresAt).toLocaleDateString()
                        : 'Lifetime'
                      : 'Locked'}
                  </p>
                </div>
                <div className={`rounded-lg p-3.5 border ${isRoyal ? 'bg-stone-50 border-stone-200' : 'bg-indigo-950/60 border-indigo-400/20'}`}>
                  <p className={`text-[11px] mb-1 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/70'}`}>Verification</p>
                  <p className={`text-sm font-semibold ${isRoyal ? '' : 'text-white'}`}>Server-side</p>
                </div>
              </div>

              {user && myApps.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold mb-2.5">My Premium Applications</h3>
                  <div className="space-y-2">
                    {myApps.map((app) => (
                      <div
                        key={app.id}
                        className={`rounded-lg px-4 py-3 border flex flex-wrap items-center justify-between gap-2 text-xs ${
                          isRoyal
                            ? 'bg-stone-50 border-stone-200 text-stone-800'
                            : 'bg-indigo-950/60 border-indigo-400/20 text-indigo-50'
                        }`}
                      >
                        <div>
                          <span className="font-semibold">{app.id}</span>
                          <span className="mx-1.5 opacity-50">·</span>
                          <span>{app.plan} Plan</span>
                          {app.adminNote && (
                            <p className={`text-[11px] mt-0.5 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/70'}`}>
                              Note: {app.adminNote}
                            </p>
                          )}
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            app.status === 'approved'
                              ? isRoyal
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                : 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300'
                              : app.status === 'rejected'
                              ? isRoyal
                                ? 'bg-red-50 border-red-300 text-red-700'
                                : 'bg-red-500/15 border-red-400/45 text-red-300'
                              : isRoyal
                              ? 'bg-amber-50 border-amber-300 text-amber-800'
                              : 'bg-amber-500/15 border-amber-400/45 text-amber-300'
                          }`}
                        >
                          {app.status === 'approved'
                            ? 'Approved'
                            : app.status === 'rejected'
                            ? 'Rejected'
                            : 'Pending Approval'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold mb-3">Activation History</h3>
                {!user ? (
                  <p className={`text-xs ${isRoyal ? 'text-stone-500' : 'text-indigo-200/75'}`}>
                    Sign in with Google to view your activation history.
                  </p>
                ) : premiumStatus.history.length === 0 ? (
                  <p className={`text-xs ${isRoyal ? 'text-stone-500' : 'text-indigo-200/75'}`}>
                    No activation attempts recorded yet.
                  </p>
                ) : (
                  <div className={`rounded-lg border overflow-hidden ${isRoyal ? 'border-stone-200' : 'border-indigo-400/20'}`}>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className={isRoyal ? 'bg-stone-50 text-stone-600' : 'bg-indigo-950/70 text-indigo-200/75'}>
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Result</th>
                            <th className="px-4 py-2.5 font-medium">Detail</th>
                            <th className="px-4 py-2.5 font-medium whitespace-nowrap">Time</th>
                          </tr>
                        </thead>
                        <tbody className={`divide-y tabular-nums ${isRoyal ? 'divide-stone-200' : 'divide-indigo-400/15'}`}>
                          {premiumStatus.history.map((row) => (
                            <tr key={row.id}>
                              <td className="px-4 py-2.5 font-medium whitespace-nowrap">
                                <span
                                  className={
                                    row.status === 'success' || row.status === 'approved' || row.status === 'manual_grant'
                                      ? 'text-emerald-500'
                                      : row.status === 'applied'
                                      ? 'text-amber-500'
                                      : row.status === 'rate_limited'
                                      ? 'text-orange-400'
                                      : row.status === 'duration_updated'
                                      ? 'text-sky-400'
                                      : 'text-rose-400'
                                  }
                                >
                                  {row.status === 'success'
                                    ? 'Verified'
                                    : row.status === 'approved'
                                    ? 'Approved'
                                    : row.status === 'applied'
                                    ? 'Applied'
                                    : row.status === 'manual_grant'
                                    ? 'Granted'
                                    : row.status === 'revoked'
                                    ? 'Removed'
                                    : row.status === 'duration_updated'
                                    ? 'Updated'
                                    : row.status === 'rate_limited'
                                    ? 'Locked'
                                    : row.status === 'rejected'
                                    ? 'Rejected'
                                    : 'Invalid'}
                                </span>
                              </td>
                              <td className={`px-4 py-2.5 ${isRoyal ? 'text-stone-600' : 'text-indigo-100'}`}>
                                {row.detail}
                              </td>
                              <td className={`px-4 py-2.5 whitespace-nowrap ${isRoyal ? 'text-stone-500' : 'text-indigo-200/70'}`}>
                                {new Date(row.timestamp).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'appearance' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold">Theme</h2>
                <p className={`text-xs mt-0.5 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/75'}`}>
                  Preview both themes. V Premium features stay locked until verified.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => onThemeChange('royal')}
                  className={`text-left rounded-xl p-5 border bg-[#faf8f3] text-[#1c1917] cursor-pointer ${
                    theme === 'royal' ? 'ring-2 ring-[#b08a2e] border-[#b08a2e]' : 'border-stone-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold">V Premium — Royal</span>
                    {!isPremium && <Lock className="w-3.5 h-3.5 text-stone-500" />}
                  </div>
                  <p className="text-xs text-stone-600">Pearl white with subtle gold accents</p>
                </button>

                <button
                  type="button"
                  onClick={() => onThemeChange('local')}
                  className={`text-left rounded-xl p-5 border bg-gradient-to-br from-[#162044] via-[#211d49] to-[#321b46] text-white cursor-pointer ${
                    theme === 'local' ? 'ring-2 ring-violet-400 border-violet-400' : 'border-indigo-400/35'
                  }`}
                >
                  <span className="text-sm font-semibold block mb-2">V Local — Original</span>
                  <p className="text-xs text-indigo-100/80">Colorful indigo with sky, violet, and pink accents</p>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'preferences' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold">Preferences</h2>
                <p className={`text-xs mt-0.5 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/75'}`}>
                  Saved to Firestore when signed in.
                </p>
              </div>
              <ToggleRow
                isRoyal={isRoyal}
                label="Reduced Motion"
                description="Turn off optional transitions."
                checked={settings.reducedMotion}
                onToggle={() => onSaveSettings({ reducedMotion: !settings.reducedMotion })}
              />
              <ToggleRow
                isRoyal={isRoyal}
                label="Sound Effects"
                description="Play subtle confirmation sounds."
                checked={settings.soundEffects}
                onToggle={() => onSaveSettings({ soundEffects: !settings.soundEffects })}
              />
              <ToggleRow
                isRoyal={isRoyal}
                label="Gold Message Highlights"
                description="Highlight your messages in channels (V Premium only)."
                checked={isPremium ? settings.messageHighlight : false}
                locked={!isPremium}
                onToggle={() => {
                  if (!isPremium) {
                    onOpenActivation();
                    return;
                  }
                  onSaveSettings({ messageHighlight: !settings.messageHighlight });
                }}
              />
              <div className={`rounded-lg p-4 border ${isRoyal ? 'bg-stone-50 border-stone-200' : 'bg-indigo-950/60 border-indigo-400/20'}`}>
                <p className="text-sm font-medium mb-2">Visual Density</p>
                <div className="inline-flex gap-2">
                  {(['low', 'medium', 'high'] as ParticleDensity[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => onSaveSettings({ particleDensity: level })}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize border cursor-pointer ${
                        settings.particleDensity === level
                          ? isRoyal
                            ? 'bg-[#b08a2e] text-white border-[#b08a2e]'
                            : 'bg-gradient-to-r from-sky-500 to-violet-500 text-white border-transparent'
                          : isRoyal
                          ? 'bg-white border-stone-300 text-stone-700'
                          : 'bg-transparent border-indigo-400/30 text-indigo-100/80 hover:bg-white/5'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold">Notifications</h2>
                <p className={`text-xs mt-0.5 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/75'}`}>
                  Manage in-app alerts.
                </p>
              </div>
              <ToggleRow
                isRoyal={isRoyal}
                label="In-App Notifications"
                description="Notify me on new replies and account updates."
                checked={settings.notificationsEnabled}
                onToggle={() => onSaveSettings({ notificationsEnabled: !settings.notificationsEnabled })}
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ToggleRow({
  isRoyal,
  label,
  description,
  checked,
  locked,
  onToggle,
}: {
  isRoyal: boolean;
  label: string;
  description: string;
  checked: boolean;
  locked?: boolean;
  onToggle: () => void;
}) {
  return (
    <div className={`flex items-center justify-between gap-4 rounded-lg p-4 border ${isRoyal ? 'bg-stone-50 border-stone-200' : 'bg-indigo-950/60 border-indigo-400/20'}`}>
      <div>
        <div className="flex items-center gap-1.5">
          <p className="text-sm font-medium">{label}</p>
          {locked && <Lock className="w-3.5 h-3.5 text-amber-300/80" aria-label="Locked" />}
        </div>
        <p className={`text-xs mt-0.5 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/75'}`}>{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onToggle}
        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
          checked
            ? isRoyal
              ? 'bg-[#b08a2e]'
              : 'bg-gradient-to-r from-sky-500 to-violet-500'
            : isRoyal
            ? 'bg-stone-300'
            : 'bg-indigo-900/90 border border-indigo-400/25'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}
