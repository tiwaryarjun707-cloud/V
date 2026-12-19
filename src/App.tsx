import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Bell, Crown, Menu, X } from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import { FounderCrownLogo, FounderVerifiedTick } from './components/FounderBadge';
import type {
  AppTheme,
  ChannelId,
  ChatMessage,
  NotificationItem,
  PremiumConfig,
  PremiumPlanId,
  PremiumStatus,
  RoyalBroadcast,
  SettingsTab,
  UserProfile,
  UserSettings,
} from './types/vplatform';
import { resolveThemeAccess, sanitizeHandle } from './utils/vlogic';
import { MessagesView } from './components/MessagesView';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { PremiumActivationModal } from './components/PremiumActivationModal';
import {
  PremiumApplicationModal,
  type ApplyResult,
} from './components/PremiumApplicationModal';
import { FounderDashboardView } from './components/FounderDashboardView';
import { RoyalWelcomeOverlay } from './components/RoyalWelcomeOverlay';
import { NotificationsDrawer } from './components/NotificationsDrawer';

type NormalView = 'messages' | 'profile' | 'settings' | 'founder';

const DEFAULT_PREMIUM_CONFIG: PremiumConfig = {
  founderTitle: 'Supreme Founder',
  founderWhatsAppDisplay: '+91 8877099709',
  founderWhatsAppWaMe: '918877099709',
  plans: [
    { id: 'Monthly', label: 'Monthly Crown', durationDays: 30, tagline: '30 days of V Premium access' },
    { id: 'Quarterly', label: 'Quarterly Sovereign', durationDays: 90, tagline: '90 days of V Premium access' },
    { id: 'Annual', label: 'Annual Royal', durationDays: 365, tagline: '365 days of V Premium access' },
    { id: 'Lifetime', label: 'Lifetime Imperial', durationDays: null, tagline: 'Permanent royal membership' },
  ],
};

const EMPTY_PREMIUM: PremiumStatus = {
  uid: null,
  isPremium: false,
  isFounder: false,
  founderTitle: null,
  tier: 'local',
  badge: null,
  membershipPlan: null,
  activatedAt: null,
  expiresAt: null,
  approvedBy: null,
  attemptsRemaining: null,
  maxAttempts: null,
  unlimitedAttempts: true,
  lockedUntil: null,
  entitlementProof: null,
  history: [],
  myApplications: [],
};

const DEFAULT_SETTINGS: UserSettings = {
  ownerId: 'guest',
  reducedMotion: false,
  particleDensity: 'low',
  soundEffects: false,
  notificationsEnabled: true,
  messageHighlight: true,
};

const DEMO_MESSAGES: Record<ChannelId, ChatMessage[]> = {
  global: [
    {
      id: 'demo-g1',
      channelId: 'global',
      senderUid: 'demo-aria',
      senderName: 'Aria Vance',
      body: 'Welcome to V. Sign in with Google to start chatting and save your preferences.',
      themeOrigin: 'local',
      createdAtMs: Date.now() - 1000 * 60 * 24,
      isDemo: true,
    },
    {
      id: 'demo-g2',
      channelId: 'global',
      senderUid: 'demo-royal',
      senderName: 'Soren K.',
      body: 'Verified V Premium members get gold message highlights and access to the Royal Lounge.',
      themeOrigin: 'royal',
      createdAtMs: Date.now() - 1000 * 60 * 9,
      isDemo: true,
    },
  ],
  'design-lab': [
    {
      id: 'demo-d1',
      channelId: 'design-lab',
      senderUid: 'demo-nexora',
      senderName: 'Team V',
      body: 'Share feedback on layouts, themes, or message features here.',
      themeOrigin: 'local',
      createdAtMs: Date.now() - 1000 * 60 * 35,
      isDemo: true,
    },
  ],
  'royal-lounge': [],
};

const DEMO_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'demo-n1',
    userId: 'guest',
    title: 'Welcome to V',
    body: 'Sign in with Google to sync your messages, profile, and settings.',
    category: 'system',
    read: false,
    createdAtMs: Date.now() - 1000 * 60 * 12,
    isDemo: true,
  },
  {
    id: 'demo-n2',
    userId: 'guest',
    title: 'V Premium Code',
    body: 'Go to Settings → V Premium → Activate Premium Code to verify your code.',
    category: 'security',
    read: false,
    createdAtMs: Date.now() - 1000 * 60 * 48,
    isDemo: true,
  },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [premiumStatus, setPremiumStatus] = useState<PremiumStatus>(EMPTY_PREMIUM);

  const [theme, setTheme] = useState<AppTheme>('local');
  const [view, setView] = useState<NormalView>('messages');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('premium');
  const [activeChannel, setActiveChannel] = useState<ChannelId>('global');

  const [messages, setMessages] = useState<ChatMessage[]>(DEMO_MESSAGES.global);
  const [broadcasts, setBroadcasts] = useState<RoyalBroadcast[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEMO_NOTIFICATIONS);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [activationOpen, setActivationOpen] = useState(false);
  const [applicationOpen, setApplicationOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [premiumConfig, setPremiumConfig] = useState<PremiumConfig>(DEFAULT_PREMIUM_CONFIG);
  const [toast, setToast] = useState<string | null>(null);
  const prevPremiumRef = useRef<{ uid: string | null; isPremium: boolean }>({
    uid: null,
    isPremium: false,
  });

  const isRoyal = theme === 'royal';
  const access = resolveThemeAccess(theme, premiumStatus.isPremium);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  useEffect(() => {
    testConnection();
    fetch('/api/premium/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        if (cfg && Array.isArray(cfg.plans)) {
          setPremiumConfig(cfg as PremiumConfig);
        }
      })
      .catch(() => {
        // Fallback default config stays active
      });
  }, []);

  const fetchBroadcasts = useCallback(async () => {
    try {
      const resp = await fetch('/api/premium/broadcasts');
      if (resp.ok) {
        const data = await resp.json();
        setBroadcasts(Array.isArray(data.items) ? data.items : []);
      }
    } catch {
      // Quiet fallback
    }
  }, []);

  useEffect(() => {
    fetchBroadcasts();
  }, [fetchBroadcasts]);

  const refreshPremiumStatus = useCallback(
    async (firebaseUser: User | null) => {
      if (!firebaseUser) {
        prevPremiumRef.current = { uid: null, isPremium: false };
        setPremiumStatus(EMPTY_PREMIUM);
        return;
      }
      try {
        const idToken = await firebaseUser.getIdToken();
        const resp = await fetch('/api/premium/status', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (resp.ok) {
          const data = (await resp.json()) as PremiumStatus;
          const prev = prevPremiumRef.current;
          const becameApproved =
            prev.uid === firebaseUser.uid && !prev.isPremium && data.isPremium && !data.isFounder;

          prevPremiumRef.current = { uid: firebaseUser.uid, isPremium: data.isPremium };
          setPremiumStatus(data);

          if (data.isPremium && !prev.isPremium) {
            setTheme('royal');
          }
          if (becameApproved) {
            showToast('Premium Activated 👑 — Approved by Supreme Founder!');
            setWelcomeOpen(true);
            addDoc(collection(db, 'notifications'), {
              userId: firebaseUser.uid,
              title: 'Premium Activated 👑',
              body: `Your application was approved by the ${premiumConfig.founderTitle}. All Royal features are now unlocked.`,
              category: 'security',
              read: false,
              createdAt: serverTimestamp(),
            }).catch(() => {
              // Non-blocking
            });
          }
        }
      } catch {
        // Keep current state safely
      }
    },
    [premiumConfig.founderTitle, showToast]
  );

  // Poll cleanly for Supreme Founder approval when signed in with a pending application
  useEffect(() => {
    if (!user || premiumStatus.isPremium || premiumStatus.isFounder) return;
    const hasPending = (premiumStatus.myApplications || []).some((a) => a.status === 'pending');
    if (!hasPending) return;

    const interval = window.setInterval(() => {
      refreshPremiumStatus(user);
    }, 12000);
    const onFocus = () => refreshPremiumStatus(user);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [user, premiumStatus.isPremium, premiumStatus.isFounder, premiumStatus.myApplications, refreshPremiumStatus]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setProfile(null);
        setSettings(DEFAULT_SETTINGS);
        setPremiumStatus(EMPTY_PREMIUM);
        setTheme('local');
        setNotifications(DEMO_NOTIFICATIONS);
        return;
      }

      await refreshPremiumStatus(nextUser);

      const userRef = doc(db, 'users', nextUser.uid);
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile(data);
          if (data.preferredTheme === 'royal' || data.preferredTheme === 'local') {
            setTheme(data.preferredTheme);
          }
        } else {
          const initialProfile: UserProfile = {
            uid: nextUser.uid,
            displayName: (nextUser.displayName || nextUser.email?.split('@')[0] || 'V Member').slice(0, 64),
            handle: sanitizeHandle(nextUser.email?.split('@')[0] || `v-${nextUser.uid.slice(0, 6)}`),
            bio: 'Member of V.',
            preferredTheme: 'local',
            photoURL: nextUser.photoURL || '',
          };
          await setDoc(userRef, {
            ...initialProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setProfile(initialProfile);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${nextUser.uid}`);
      }

      const settingsRef = doc(db, 'users', nextUser.uid, 'settings', 'preferences');
      try {
        const sSnap = await getDoc(settingsRef);
        if (sSnap.exists()) {
          setSettings(sSnap.data() as UserSettings);
        } else {
          const initialSettings: UserSettings = {
            ownerId: nextUser.uid,
            reducedMotion: false,
            particleDensity: 'low',
            soundEffects: false,
            notificationsEnabled: true,
            messageHighlight: true,
          };
          await setDoc(settingsRef, {
            ...initialSettings,
            updatedAt: serverTimestamp(),
          });
          setSettings(initialSettings);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${nextUser.uid}/settings/preferences`);
      }
    });

    return () => unsub();
  }, [refreshPremiumStatus]);

  useEffect(() => {
    if (!authReady || !user) {
      setMessages(DEMO_MESSAGES[activeChannel] || []);
      return;
    }
    if (activeChannel === 'royal-lounge' && !premiumStatus.isPremium) {
      setMessages([]);
      return;
    }

    const path = `channels/${activeChannel}/messages`;
    const liveQuery = query(
      collection(db, path),
      where('channelId', '==', activeChannel),
      orderBy('createdAt', 'asc'),
      limit(60)
    );

    const unsub = onSnapshot(
      liveQuery,
      (snap) => {
        const rows: ChatMessage[] = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.createdAt?.toMillis?.() ?? Date.now();
          return {
            id: d.id,
            channelId: activeChannel,
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Member'),
            body: String(data.body || ''),
            themeOrigin: data.themeOrigin === 'royal' ? 'royal' : 'local',
            createdAtMs: ts,
          };
        });
        setMessages(rows.length > 0 ? rows : DEMO_MESSAGES[activeChannel] || []);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return () => unsub();
  }, [authReady, user, activeChannel, premiumStatus.isPremium]);

  useEffect(() => {
    if (!authReady || !user) {
      setNotifications(DEMO_NOTIFICATIONS);
      return;
    }

    const path = 'notifications';
    const liveQuery = query(
      collection(db, path),
      where('userId', '==', user.uid),
      limit(30)
    );

    const unsub = onSnapshot(
      liveQuery,
      (snap) => {
        const rows: NotificationItem[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              userId: String(data.userId || user.uid),
              title: String(data.title || 'Update'),
              body: String(data.body || ''),
              category:
                data.category === 'security' || data.category === 'message'
                  ? data.category
                  : 'system',
              read: Boolean(data.read),
              createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setNotifications(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return () => unsub();
  }, [authReady, user]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in.');
    } catch {
      showToast('Sign-in was cancelled.');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setTheme('local');
    showToast('Signed out.');
  };

  const handleSelectTheme = async (nextTheme: AppTheme) => {
    setTheme(nextTheme);
    if (user && profile) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          preferredTheme: nextTheme,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) => (prev ? { ...prev, preferredTheme: nextTheme } : prev));
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
  };

  const handleSaveProfile = async (updates: { displayName: string; handle: string; bio: string }) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: updates.displayName,
        handle: updates.handle,
        bio: updates.bio,
        updatedAt: serverTimestamp(),
      });
      setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleSaveSettings = async (patch: Partial<UserSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    if (!user) {
      showToast('Updated for preview.');
      return;
    }
    try {
      await updateDoc(doc(db, 'users', user.uid, 'settings', 'preferences'), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      showToast('Settings saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}/settings/preferences`);
    }
  };

  const handleSendMessage = async (body: string) => {
    if (!user) return;
    const path = `channels/${activeChannel}/messages`;
    const canHighlightGold = premiumStatus.isPremium && settings.messageHighlight;
    try {
      await addDoc(collection(db, path), {
        channelId: activeChannel,
        senderUid: user.uid,
        senderName: profile?.displayName || user.displayName || 'V Member',
        body,
        themeOrigin: canHighlightGold ? 'royal' : 'local',
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!user) return;
    const path = `channels/${activeChannel}/messages/${messageId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleActivatePremium = async (code: string) => {
    if (!user) return { ok: false, error: 'Please sign in first.' };

    const postActivate = async (forceRefresh: boolean) => {
      const idToken = await user.getIdToken(forceRefresh);
      const resp = await fetch('/api/premium/activate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ code }),
      });
      const text = await resp.text();
      let data: Record<string, unknown> = {};
      try {
        data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        data = {};
      }
      return { resp, data };
    };

    try {
      let { resp, data } = await postActivate(false);
      if (resp.status === 401) {
        ({ resp, data } = await postActivate(true));
      }

      if (data.status) {
        setPremiumStatus(data.status as PremiumStatus);
      }

      if (resp.ok && data.ok) {
        // Non-blocking notification write so the success animation never flashes "already active"
        addDoc(collection(db, 'notifications'), {
          userId: user.uid,
          title: 'WELCOME TO V PREMIUM',
          body: 'Your V Royal Crown membership is now active.',
          category: 'security',
          read: false,
          createdAt: serverTimestamp(),
        }).catch(() => {
          // Non-blocking
        });
        return {
          ok: true,
          message: typeof data.message === 'string' ? data.message : 'WELCOME TO V PREMIUM',
        };
      }

      return {
        ok: false,
        error:
          typeof data.error === 'string' && data.error
            ? data.error
            : `Verification failed (HTTP ${resp.status}). Please try again.`,
      };
    } catch {
      return {
        ok: false,
        error: 'Unable to reach verification server. Please try again.',
      };
    }
  };

  const handleSubmitApplication = async (payload: {
    fullName: string;
    email: string;
    whatsappNumber: string;
    username: string;
    reason: string;
    plan: PremiumPlanId;
  }): Promise<ApplyResult> => {
    if (!user) return { ok: false, error: 'Please sign in with Google first.' };
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/premium/apply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });
      const text = await resp.text();
      let data: Record<string, unknown> = {};
      try {
        data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        data = {};
      }
      if (!resp.ok || !data.ok) {
        return {
          ok: false,
          error:
            typeof data.error === 'string'
              ? data.error
              : `Application failed (HTTP ${resp.status}).`,
        };
      }
      if (data.status) {
        setPremiumStatus(data.status as PremiumStatus);
      }
      showToast('Application submitted — awaiting Supreme Founder approval.');
      addDoc(collection(db, 'notifications'), {
        userId: user.uid,
        title: 'Premium Application Submitted',
        body: `Your ${payload.plan} request is pending ${premiumConfig.founderTitle} review.`,
        category: 'system',
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {
        // Non-blocking
      });
      return {
        ok: true,
        application: data.application as ApplyResult['application'],
        whatsappUrl: data.whatsappUrl as string,
        whatsappMessage: data.whatsappMessage as string,
      };
    } catch {
      return { ok: false, error: 'Unable to reach server. Please try again.' };
    }
  };

  const handleSendBroadcast = async (message: string) => {
    if (!user) return { ok: false, error: 'Sign in required.' };
    const idToken = await user.getIdToken();
    const resp = await fetch('/api/premium/broadcast', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ message }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      return { ok: false, error: data.error || 'Could not post announcement.' };
    }
    await fetchBroadcasts();
    showToast('Announcement posted.');
    return { ok: true };
  };

  const handleMarkNotificationRead = async (id: string) => {
    if (!user || id.startsWith('demo-')) {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      return;
    }
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
    }
  };

  const handleMarkAllRead = async () => {
    for (const item of notifications.filter((n) => !n.read)) {
      await handleMarkNotificationRead(item.id);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    if (!user || id.startsWith('demo-')) {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'notifications', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `notifications/${id}`);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: { id: NormalView; label: string }[] = [
    { id: 'messages', label: 'Messages' },
    { id: 'profile', label: 'Profile' },
    { id: 'settings', label: 'Settings' },
    ...(premiumStatus.isFounder ? [{ id: 'founder' as NormalView, label: 'Founder' }] : []),
  ];

  return (
    <div
      data-theme={theme}
      data-premium={premiumStatus.isPremium ? 'true' : 'false'}
      data-founder={premiumStatus.isFounder ? 'true' : 'false'}
      className={`min-h-screen transition-colors duration-200 ${
        isRoyal ? 'theme-royal royal-ambient-bg' : 'theme-local local-ambient-bg'
      }`}
    >
      {/* Preview Banner when non-premium user previews Royal Edition */}
      {access.isPreviewingRoyal && (
        <div className="bg-[#1c1917] text-amber-100 text-xs py-2 px-4 flex flex-wrap items-center justify-center gap-3">
          <span>Previewing V Premium theme. Exclusive features remain locked until approved.</span>
          <button
            type="button"
            onClick={() => setApplicationOpen(true)}
            className="underline underline-offset-4 text-amber-300 font-semibold cursor-pointer"
          >
            Apply for Premium 👑
          </button>
        </div>
      )}

      {/* Clean 3-Zone Top Navigation */}
      <header
        className={`sticky top-0 z-30 border-b ${
          isRoyal
            ? 'bg-white border-stone-200 text-stone-900'
            : 'bg-[#131830] border-indigo-400/25 text-white'
        }`}
      >
        {!isRoyal && (
          <div className="h-[3px] w-full bg-gradient-to-r from-sky-400 via-violet-500 to-pink-500" />
        )}
        <div className="max-w-6xl mx-auto px-4 md:px-8 h-14 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setView('messages')}
            className={`text-xl font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer ${
              isRoyal ? 'text-[#9a7724]' : 'local-text-gradient'
            }`}
          >
            V
          </button>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? isRoyal
                        ? 'text-stone-900 border-[#b08a2e]'
                        : 'text-white border-violet-400'
                      : isRoyal
                      ? 'text-stone-500 border-transparent hover:text-stone-900'
                      : 'text-indigo-200/75 border-transparent hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {!premiumStatus.isPremium && !premiumStatus.isFounder && (
              <button
                type="button"
                onClick={() => setApplicationOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs gold-luxury-btn whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Apply for Premium</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label={`Open notifications (${unreadCount} unread)`}
              className={`relative p-2 rounded-lg transition-colors cursor-pointer ${
                isRoyal ? 'hover:bg-stone-100 text-stone-600' : 'hover:bg-white/10 text-indigo-100/85'
              }`}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <>
                  <span
                    className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
                      isRoyal ? 'bg-[#b08a2e]' : 'bg-pink-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="sr-only">{unreadCount} unread</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => (user ? setView('profile') : handleSignIn())}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                premiumStatus.isFounder
                  ? 'gold-luxury-btn'
                  : isRoyal
                  ? 'royal-btn'
                  : 'local-btn'
              }`}
            >
              {premiumStatus.isFounder ? (
                <FounderCrownLogo className="w-4 h-4 shrink-0" />
              ) : (
                premiumStatus.isPremium && <Crown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {user
                  ? premiumStatus.isFounder
                    ? 'Founder'
                    : premiumStatus.isPremium
                    ? 'Royal'
                    : 'Account'
                  : 'Sign In'}
              </span>
              {user && premiumStatus.isFounder && (
                <FounderVerifiedTick className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className={`md:hidden p-2 rounded-lg cursor-pointer ${
                isRoyal ? 'hover:bg-stone-100' : 'hover:bg-white/10'
              }`}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            className={`md:hidden border-t px-4 py-2 space-y-1 ${
              isRoyal ? 'bg-white border-stone-200' : 'bg-[#131830] border-indigo-400/20'
            }`}
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium cursor-pointer ${
                  view === item.id
                    ? isRoyal
                      ? 'bg-amber-50 text-stone-900'
                      : 'bg-violet-500/20 text-white'
                    : isRoyal
                    ? 'text-stone-600'
                    : 'text-indigo-100/80'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main>
        {view === 'messages' && (
          <MessagesView
            theme={theme}
            user={user}
            isPremium={premiumStatus.isPremium}
            isFounder={Boolean(premiumStatus.isFounder)}
            activeChannel={activeChannel}
            messages={messages}
            broadcasts={broadcasts}
            onChannelChange={setActiveChannel}
            onSendMessage={handleSendMessage}
            onDeleteMessage={handleDeleteMessage}
            onSendBroadcast={handleSendBroadcast}
            onSignIn={handleSignIn}
            onOpenActivation={() => {
              setView('settings');
              setSettingsTab('premium');
              setActivationOpen(true);
            }}
            onOpenApply={() => setApplicationOpen(true)}
          />
        )}

        {view === 'profile' && (
          <ProfileView
            theme={theme}
            user={user}
            profile={profile}
            premiumStatus={premiumStatus}
            onSaveProfile={handleSaveProfile}
            onSignIn={handleSignIn}
            onOpenActivation={() => {
              setView('settings');
              setSettingsTab('premium');
              setActivationOpen(true);
            }}
            onOpenApply={() => setApplicationOpen(true)}
            onOpenFounder={() => {
              if (premiumStatus.isFounder) setView('founder');
            }}
            onReplayWelcome={() => setWelcomeOpen(true)}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            theme={theme}
            activeTab={settingsTab}
            user={user}
            settings={settings}
            premiumStatus={premiumStatus}
            onTabChange={setSettingsTab}
            onThemeChange={handleSelectTheme}
            onSaveSettings={handleSaveSettings}
            onOpenActivation={() => setActivationOpen(true)}
            onOpenApply={() => setApplicationOpen(true)}
            onOpenFounder={() => {
              if (premiumStatus.isFounder) setView('founder');
            }}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onReplayWelcome={() => setWelcomeOpen(true)}
          />
        )}

        {view === 'founder' && user && premiumStatus.isFounder && (
          <FounderDashboardView
            user={user}
            founderTitle={premiumConfig.founderTitle}
            onRefreshSelf={() => refreshPremiumStatus(user)}
            showToast={showToast}
          />
        )}
      </main>

      <PremiumApplicationModal
        open={applicationOpen}
        user={user}
        profile={profile}
        config={premiumConfig}
        onClose={() => setApplicationOpen(false)}
        onSignIn={handleSignIn}
        onSubmitApplication={handleSubmitApplication}
      />

      <PremiumActivationModal
        open={activationOpen}
        user={user}
        premiumStatus={premiumStatus}
        onClose={() => setActivationOpen(false)}
        onSignIn={handleSignIn}
        onActivate={handleActivatePremium}
        onSuccessComplete={() => {
          setTheme('royal');
          setWelcomeOpen(true);
        }}
      />

      <RoyalWelcomeOverlay
        open={welcomeOpen}
        isPreview={!premiumStatus.isPremium}
        onDismiss={() => setWelcomeOpen(false)}
      />

      <NotificationsDrawer
        open={notificationsOpen}
        theme={theme}
        items={notifications}
        onClose={() => setNotificationsOpen(false)}
        onMarkRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllRead}
        onDelete={handleDeleteNotification}
      />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg text-xs font-medium shadow-lg border ${
            isRoyal
              ? 'bg-stone-900 text-white border-stone-700'
              : 'bg-[#1c2342] text-white border-indigo-400/35'
          }`}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
