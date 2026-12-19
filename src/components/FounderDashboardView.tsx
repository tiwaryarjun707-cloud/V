import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  RefreshCw,
  Shield,
  ShieldOff,
  UserPlus,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  FounderDashboardPayload,
  PremiumApplication,
  PremiumPlanId,
} from '../types/vplatform';
import { FounderCrownLogo, FounderPillBadge, FounderVerifiedTick } from './FounderBadge';

interface FounderDashboardViewProps {
  user: User;
  founderTitle: string;
  onRefreshSelf: () => Promise<void>;
  showToast: (msg: string) => void;
}

type AdminTab = 'pending' | 'all' | 'members';

const DURATION_OPTIONS: { label: string; days: number | null; plan: PremiumPlanId }[] = [
  { label: '30 Days (Monthly)', days: 30, plan: 'Monthly' },
  { label: '90 Days (Quarterly)', days: 90, plan: 'Quarterly' },
  { label: '365 Days (Annual)', days: 365, plan: 'Annual' },
  { label: 'Lifetime', days: null, plan: 'Lifetime' },
];

const PARTICLES = [
  { left: '6%', top: '80%', size: 5, delay: '0s', duration: '6.2s' },
  { left: '19%', top: '88%', size: 6, delay: '1.2s', duration: '7.0s' },
  { left: '38%', top: '84%', size: 4, delay: '0.5s', duration: '5.8s' },
  { left: '58%', top: '90%', size: 5, delay: '1.8s', duration: '6.6s' },
  { left: '79%', top: '82%', size: 6, delay: '0.9s', duration: '7.2s' },
  { left: '93%', top: '76%', size: 4, delay: '2.1s', duration: '6.0s' },
];

function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'Lifetime';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function FounderDashboardView({
  user,
  founderTitle,
  onRefreshSelf,
  showToast,
}: FounderDashboardViewProps) {
  const [tab, setTab] = useState<AdminTab>('pending');
  const [dashboard, setDashboard] = useState<FounderDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Manual Grant state
  const [grantIdentifier, setGrantIdentifier] = useState('');
  const [grantDurationKey, setGrantDurationKey] = useState('365');
  const [grantNote, setGrantNote] = useState('');

  // Per-row duration overrides
  const [durationSelections, setDurationSelections] = useState<Record<string, string>>({});
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  const authedFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      const token = await user.getIdToken();
      const resp = await fetch(url, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(init?.headers || {}),
        },
      });
      const text = await resp.text();
      let data: Record<string, unknown> = {};
      try {
        data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        data = {};
      }
      return { resp, data };
    },
    [user]
  );

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { resp, data } = await authedFetch('/api/founder/applications');
      if (!resp.ok) {
        setErrorMsg(
          typeof data.error === 'string'
            ? data.error
            : 'Unable to load Supreme Founder Dashboard.'
        );
        setDashboard(null);
        return;
      }
      setDashboard(data as unknown as FounderDashboardPayload);
    } catch {
      setErrorMsg('Network error loading dashboard.');
    } finally {
      setLoading(false);
    }
  }, [authedFetch]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const parseDurationChoice = (key: string): { plan: PremiumPlanId; durationDays: number | null } => {
    if (key === 'lifetime') return { plan: 'Lifetime', durationDays: null };
    const found = DURATION_OPTIONS.find((d) => String(d.days) === key);
    if (found) return { plan: found.plan, durationDays: found.days };
    return { plan: 'Annual', durationDays: 365 };
  };

  const handleApprove = async (app: PremiumApplication) => {
    setBusyId(app.id);
    try {
      const choiceKey =
        durationSelections[app.id] ||
        (app.durationDays === null ? 'lifetime' : String(app.durationDays || 365));
      const { plan, durationDays } = parseDurationChoice(choiceKey);
      const { resp, data } = await authedFetch(`/api/founder/applications/${app.id}/approve`, {
        method: 'POST',
        body: JSON.stringify({ plan, durationDays, note: noteInputs[app.id] || '' }),
      });
      if (!resp.ok) {
        showToast(typeof data.error === 'string' ? data.error : 'Approval failed.');
        return;
      }
      if (data.dashboard) setDashboard(data.dashboard as FounderDashboardPayload);
      showToast(`Approved ${app.fullName} — Premium Activated.`);
      await onRefreshSelf();
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (app: PremiumApplication) => {
    setBusyId(app.id);
    try {
      const { resp, data } = await authedFetch(`/api/founder/applications/${app.id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ note: noteInputs[app.id] || '' }),
      });
      if (!resp.ok) {
        showToast(typeof data.error === 'string' ? data.error : 'Reject failed.');
        return;
      }
      if (data.dashboard) setDashboard(data.dashboard as FounderDashboardPayload);
      showToast(`Rejected application ${app.id}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleManualGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantIdentifier.trim()) {
      showToast('Enter an email address or UID.');
      return;
    }
    setBusyId('manual-grant');
    try {
      const { plan, durationDays } = parseDurationChoice(grantDurationKey);
      const { resp, data } = await authedFetch('/api/founder/users/grant', {
        method: 'POST',
        body: JSON.stringify({
          emailOrUid: grantIdentifier.trim(),
          plan,
          durationDays,
          note: grantNote.trim(),
        }),
      });
      if (!resp.ok) {
        showToast(typeof data.error === 'string' ? data.error : 'Grant failed.');
        return;
      }
      if (data.dashboard) setDashboard(data.dashboard as FounderDashboardPayload);
      setGrantIdentifier('');
      setGrantNote('');
      showToast(
        data.mode === 'pre_approved'
          ? 'Email pre-approved. Premium activates on sign-in.'
          : 'Premium manually activated.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (uid: string, email: string) => {
    setBusyId(`revoke-${uid}`);
    try {
      const { resp, data } = await authedFetch(`/api/founder/users/${uid}/revoke`, {
        method: 'POST',
      });
      if (!resp.ok) {
        showToast(typeof data.error === 'string' ? data.error : 'Could not remove access.');
        return;
      }
      if (data.dashboard) setDashboard(data.dashboard as FounderDashboardPayload);
      showToast(`Removed Premium access from ${email}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateDuration = async (uid: string) => {
    const key = durationSelections[`member-${uid}`] || '365';
    const { plan, durationDays } = parseDurationChoice(key);
    setBusyId(`dur-${uid}`);
    try {
      const { resp, data } = await authedFetch(`/api/founder/users/${uid}/duration`, {
        method: 'PATCH',
        body: JSON.stringify({ plan, durationDays }),
      });
      if (!resp.ok) {
        showToast(typeof data.error === 'string' ? data.error : 'Could not update duration.');
        return;
      }
      if (data.dashboard) setDashboard(data.dashboard as FounderDashboardPayload);
      showToast(`Updated membership duration to ${plan}.`);
    } finally {
      setBusyId(null);
    }
  };

  const visibleApps = dashboard
    ? tab === 'pending'
      ? dashboard.applications.filter((a) => a.status === 'pending')
      : dashboard.applications
    : [];

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 py-8 space-y-6 text-[#1c1917]">
      {/* Luxury Supreme Founder Banner */}
      <section className="relative rounded-2xl gold-silver-surface p-6 sm:p-7 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="golden-particle"
              style={{
                left: p.left,
                top: p.top,
                width: `${p.size}px`,
                height: `${p.size}px`,
                animationDelay: p.delay,
                animationDuration: p.duration,
              }}
            />
          ))}
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-100 via-white to-slate-200 border border-amber-400/80 shadow-md flex items-center justify-center shrink-0">
              <FounderCrownLogo className="w-9 h-9" />
              <span className="absolute -bottom-1 -right-1 rounded-full bg-white p-0.5 shadow-sm">
                <FounderVerifiedTick className="w-4 h-4" />
              </span>
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold gold-badge-pill mb-1">
                <Shield className="w-3 h-3" aria-hidden="true" />
                <span>Backend Verified Authority</span>
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-stone-900 inline-flex items-center gap-2">
                <span>{founderTitle} Dashboard</span>
                <FounderVerifiedTick className="w-5 h-5" />
              </h1>
              <p className="text-xs text-stone-600 mt-0.5">
                Approve applications, grant or revoke Premium, and manage membership durations.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="px-4 py-2 rounded-xl text-xs font-semibold border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {errorMsg}
        </div>
      )}

      {/* Live Metrics */}
      {dashboard && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
          <div className="silver-gold-card rounded-xl p-4">
            <p className="text-xs text-stone-500">Pending Review</p>
            <p className="text-2xl font-semibold text-[#9a7116] mt-1">
              {dashboard.summary.pendingCount}
            </p>
          </div>
          <div className="silver-gold-card rounded-xl p-4">
            <p className="text-xs text-stone-500">Approved</p>
            <p className="text-2xl font-semibold text-emerald-700 mt-1">
              {dashboard.summary.approvedCount}
            </p>
          </div>
          <div className="silver-gold-card rounded-xl p-4">
            <p className="text-xs text-stone-500">Rejected</p>
            <p className="text-2xl font-semibold text-stone-700 mt-1">
              {dashboard.summary.rejectedCount}
            </p>
          </div>
          <div className="silver-gold-card rounded-xl p-4">
            <p className="text-xs text-stone-500">Active Premium</p>
            <p className="text-2xl font-semibold text-stone-900 mt-1">
              {dashboard.summary.activePremiumMembers}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-3">
        {[
          { id: 'pending' as AdminTab, label: `Pending (${dashboard?.summary.pendingCount ?? 0})` },
          { id: 'all' as AdminTab, label: `All Applications (${dashboard?.summary.totalApplications ?? 0})` },
          { id: 'members' as AdminTab, label: `Members & Access (${dashboard?.summary.totalAccounts ?? 0})` },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? 'gold-luxury-btn'
                  : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-50'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Applications Tab */}
      {(tab === 'pending' || tab === 'all') && (
        <div className="space-y-4">
          {loading && !dashboard ? (
            <div className="silver-gold-card rounded-xl p-10 text-center text-sm text-stone-500">
              Loading applications…
            </div>
          ) : visibleApps.length === 0 ? (
            <div className="silver-gold-card rounded-xl p-10 text-center">
              <Clock className="w-7 h-7 text-[#b08a2e] mx-auto mb-2 opacity-75" />
              <p className="text-sm font-medium text-stone-800">
                {tab === 'pending' ? 'No pending applications' : 'No applications submitted yet'}
              </p>
              <p className="text-xs text-stone-500 mt-1">
                New applications from &ldquo;Apply for Premium&rdquo; appear here immediately.
              </p>
            </div>
          ) : (
            visibleApps.map((app) => {
              const selectedDur =
                durationSelections[app.id] ||
                (app.durationDays === null ? 'lifetime' : String(app.durationDays || 365));
              const waDigits = app.whatsappNumber.replace(/[^\d]/g, '');
              return (
                <article key={app.id} className="silver-gold-card rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h3 className="text-base font-semibold text-stone-900">{app.fullName}</h3>
                        <span className="text-xs text-stone-500">@{app.username}</span>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                            app.status === 'approved'
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : app.status === 'rejected'
                              ? 'bg-red-50 border-red-200 text-red-700'
                              : 'bg-amber-50 border-amber-300 text-amber-800'
                          }`}
                        >
                          {app.status === 'approved'
                            ? 'Approved'
                            : app.status === 'rejected'
                            ? 'Rejected'
                            : 'Pending'}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600">
                        {app.email} · Plan: <strong>{app.plan}</strong> · ID: {app.id}
                      </p>
                      <p className="text-[11px] text-stone-500 mt-0.5 tabular-nums">
                        Submitted {formatDate(app.createdAt)}
                        {waDigits && (
                          <>
                            {' · '}
                            <a
                              href={`https://wa.me/${waDigits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-emerald-700 hover:underline inline-flex items-center gap-0.5 font-medium"
                            >
                              <span>WhatsApp: {app.whatsappNumber}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-stone-700 bg-stone-50 border border-stone-200/80 rounded-xl p-3.5 leading-relaxed">
                    {app.reason}
                  </p>

                  {app.adminNote && (
                    <p className="text-xs text-stone-500">
                      <strong>Founder Note:</strong> {app.adminNote}
                    </p>
                  )}

                  {app.status === 'pending' && (
                    <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 pt-1">
                      <select
                        aria-label={`Duration for ${app.fullName}`}
                        value={selectedDur}
                        onChange={(e) =>
                          setDurationSelections((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                        className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-800 focus:outline-none focus:border-[#b08a2e]"
                      >
                        {DURATION_OPTIONS.map((opt) => (
                          <option
                            key={opt.label}
                            value={opt.days === null ? 'lifetime' : String(opt.days)}
                          >
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        value={noteInputs[app.id] || ''}
                        onChange={(e) =>
                          setNoteInputs((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                        placeholder="Optional note…"
                        maxLength={200}
                        className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-800 focus:outline-none focus:border-[#b08a2e]"
                      />

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === app.id}
                          onClick={() => handleApprove(app)}
                          className="gold-luxury-btn px-4 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === app.id}
                          onClick={() => handleReject(app)}
                          className="px-4 py-2 rounded-lg text-xs font-semibold border border-red-300 bg-white text-red-700 hover:bg-red-50 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Members & Access Tab */}
      {tab === 'members' && dashboard && (
        <div className="space-y-6">
          {/* Manual Grant Form */}
          <form onSubmit={handleManualGrant} className="silver-gold-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#9a7116]" />
              <h2 className="text-sm font-semibold text-stone-900">
                Manually Activate Premium
              </h2>
            </div>
            <p className="text-xs text-stone-500">
              Grant Premium to an existing user by email/UID, or pre-approve a new email before they sign in.
            </p>
            <div className="grid sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={grantIdentifier}
                onChange={(e) => setGrantIdentifier(e.target.value)}
                placeholder="user@example.com or UID"
                className="sm:col-span-5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-[#b08a2e]"
              />
              <select
                aria-label="Manual grant duration"
                value={grantDurationKey}
                onChange={(e) => setGrantDurationKey(e.target.value)}
                className="sm:col-span-3 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-800 focus:outline-none focus:border-[#b08a2e]"
              >
                {DURATION_OPTIONS.map((opt) => (
                  <option
                    key={opt.label}
                    value={opt.days === null ? 'lifetime' : String(opt.days)}
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={grantNote}
                onChange={(e) => setGrantNote(e.target.value)}
                placeholder="Note (optional)"
                className="sm:col-span-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-[#b08a2e]"
              />
              <button
                type="submit"
                disabled={busyId === 'manual-grant'}
                className="sm:col-span-2 gold-luxury-btn py-2 px-3 rounded-lg text-xs cursor-pointer disabled:opacity-50"
              >
                Activate
              </button>
            </div>
          </form>

          {/* Pre-approved email grants */}
          {dashboard.pendingGrants.length > 0 && (
            <div className="silver-gold-card rounded-2xl p-5 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Pre-approved Emails (Waiting for Sign-In)
              </h3>
              <div className="divide-y divide-stone-200">
                {dashboard.pendingGrants.map((g) => (
                  <div key={g.email} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-stone-800">{g.email}</span>
                    <span className="text-stone-500">
                      {g.plan} · {g.durationDays ? `${g.durationDays} days` : 'Lifetime'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Member Roster */}
          <div className="silver-gold-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-100/90 text-stone-600 border-b border-stone-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Member</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Expires</th>
                    <th className="px-4 py-3 font-semibold">Duration &amp; Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200/80">
                  {dashboard.accounts.map((acc) => (
                    <tr key={acc.uid} className="hover:bg-amber-50/35">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-stone-900 inline-flex items-center gap-1.5">
                          <span>{acc.displayName}</span>
                          {acc.isFounder && <FounderVerifiedTick className="w-3.5 h-3.5" />}
                        </p>
                        <p className="text-[11px] text-stone-500">{acc.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        {acc.isFounder ? (
                          <FounderPillBadge label={founderTitle} />
                        ) : acc.isPremium ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 border border-amber-300 text-amber-900">
                            <Crown className="w-3 h-3 text-[#b08a2e]" />
                            <span>{acc.membershipPlan || 'Premium'}</span>
                          </span>
                        ) : (
                          <span className="text-stone-500">V Local</span>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-stone-600">
                        {acc.isFounder ? 'Permanent' : acc.isPremium ? formatDate(acc.expiresAt) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {acc.isFounder ? (
                          <span className="text-[11px] text-stone-400">Protected</span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Change duration for ${acc.email}`}
                              value={durationSelections[`member-${acc.uid}`] || '365'}
                              onChange={(e) =>
                                setDurationSelections((prev) => ({
                                  ...prev,
                                  [`member-${acc.uid}`]: e.target.value,
                                }))
                              }
                              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] text-stone-800"
                            >
                              {DURATION_OPTIONS.map((opt) => (
                                <option
                                  key={opt.label}
                                  value={opt.days === null ? 'lifetime' : String(opt.days)}
                                >
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={busyId === `dur-${acc.uid}`}
                              onClick={() => handleUpdateDuration(acc.uid)}
                              className="gold-luxury-btn px-2.5 py-1 rounded-lg text-[11px] cursor-pointer disabled:opacity-50"
                            >
                              {acc.isPremium ? 'Update' : 'Activate'}
                            </button>
                            {acc.isPremium && (
                              <button
                                type="button"
                                disabled={busyId === `revoke-${acc.uid}`}
                                onClick={() => handleRevoke(acc.uid, acc.email)}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-red-300 text-red-700 bg-white hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <ShieldOff className="w-3 h-3" />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
