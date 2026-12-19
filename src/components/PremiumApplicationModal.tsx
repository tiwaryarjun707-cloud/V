import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  ExternalLink,
  Lock,
  MessageCircle,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { FounderCrownLogo, FounderVerifiedTick } from './FounderBadge';
import type {
  PremiumApplication,
  PremiumConfig,
  PremiumPlanId,
  UserProfile,
} from '../types/vplatform';

export interface ApplyResult {
  ok: boolean;
  error?: string;
  application?: PremiumApplication;
  whatsappUrl?: string;
  whatsappMessage?: string;
}

interface PremiumApplicationModalProps {
  open: boolean;
  user: User | null;
  profile: UserProfile | null;
  config: PremiumConfig;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSubmitApplication: (payload: {
    fullName: string;
    email: string;
    whatsappNumber: string;
    username: string;
    reason: string;
    plan: PremiumPlanId;
  }) => Promise<ApplyResult>;
}

const PARTICLES = [
  { left: '8%', top: '76%', size: 6, delay: '0s', duration: '5.5s' },
  { left: '22%', top: '86%', size: 4, delay: '1.1s', duration: '6.8s' },
  { left: '46%', top: '90%', size: 5, delay: '0.4s', duration: '5.9s' },
  { left: '68%', top: '82%', size: 6, delay: '2.0s', duration: '7.1s' },
  { left: '86%', top: '78%', size: 4, delay: '0.8s', duration: '6.2s' },
  { left: '92%', top: '65%', size: 5, delay: '1.6s', duration: '6.6s' },
];

export function PremiumApplicationModal({
  open,
  user,
  profile,
  config,
  onClose,
  onSignIn,
  onSubmitApplication,
}: PremiumApplicationModalProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [username, setUsername] = useState('');
  const [reason, setReason] = useState('');
  const [plan, setPlan] = useState<PremiumPlanId>('Annual');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{
    application: PremiumApplication;
    whatsappUrl: string;
    whatsappMessage: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setFullName(profile?.displayName || user?.displayName || '');
      setEmail(user?.email || '');
      setUsername(profile?.handle || user?.email?.split('@')[0] || '');
      setErrorMsg(null);
      setCopied(false);
    } else {
      setSubmitted(null);
      setReason('');
      setSubmitting(false);
      setErrorMsg(null);
    }
  }, [open, user, profile]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, submitting]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!user) {
      setErrorMsg('Please sign in with Google before submitting an application.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await onSubmitApplication({
        fullName,
        email,
        whatsappNumber,
        username,
        reason,
        plan,
      });
      if (result.ok && result.application && result.whatsappUrl && result.whatsappMessage) {
        setSubmitted({
          application: result.application,
          whatsappUrl: result.whatsappUrl,
          whatsappMessage: result.whatsappMessage,
        });
      } else {
        setErrorMsg(result.error || 'Could not submit application. Please check your details.');
      }
    } catch {
      setErrorMsg('Unable to reach the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyMessage = async () => {
    if (!submitted) return;
    try {
      await navigator.clipboard.writeText(submitted.whatsappMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setErrorMsg('Clipboard unavailable. Please select and copy the message manually.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Apply for V Premium"
      onClick={() => !submitting && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/65 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-xl my-6 rounded-2xl gold-silver-surface text-[#1c1917] overflow-hidden"
      >
        {/* Subtle floating golden particles */}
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

        <button
          type="button"
          onClick={onClose}
          aria-label="Close application modal"
          className="relative z-10 float-right mt-4 mr-4 w-8 h-8 rounded-full flex items-center justify-center text-stone-500 hover:text-stone-900 hover:bg-stone-900/5 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative z-10 p-6 sm:p-7">
          {submitted ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-100 via-amber-50 to-slate-200 border border-amber-400/70 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6 text-[#9a7116]" aria-hidden="true" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold gold-badge-pill mb-1.5">
                    <span>Application {submitted.application.id}</span>
                    <span>· Pending Approval</span>
                  </div>
                  <h2 className="text-xl font-semibold tracking-tight text-stone-900">
                    Application Submitted
                  </h2>
                  <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                    Your request has been saved securely for the <strong>{config.founderTitle}</strong>.
                    Premium stays <strong>locked</strong> until approved.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-amber-300/70 bg-white/90 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-stone-800 inline-flex items-center gap-1.5">
                    <MessageCircle className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    <span>Notify {config.founderTitle} on WhatsApp</span>
                  </span>
                  <span className="text-stone-500 tabular-nums">{config.founderWhatsAppDisplay}</span>
                </div>
                <pre className="text-[11px] leading-relaxed text-stone-700 bg-stone-50 border border-stone-200 rounded-lg p-3 whitespace-pre-wrap max-h-44 overflow-y-auto font-sans">
                  {submitted.whatsappMessage}
                </pre>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <a
                    href={submitted.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="gold-luxury-btn flex-1 py-2.5 px-4 rounded-xl text-sm inline-flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    <span>Open WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="px-4 py-2.5 rounded-xl text-sm font-medium border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy Message</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/90 px-4 py-3 text-xs text-stone-600 leading-relaxed">
                <strong>WhatsApp unavailable?</strong> No problem — your application is already submitted
                in-app and queued for the {config.founderTitle} to review. Submitting via WhatsApp alone
                never activates Premium automatically.
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 rounded-lg text-sm font-medium bg-stone-900 text-white hover:bg-stone-800 cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-3 mb-5 pr-8">
                <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-100 via-white to-slate-200 border border-amber-400/70 shadow-sm flex items-center justify-center shrink-0">
                  <FounderCrownLogo className="w-8 h-8" />
                  <span className="absolute -bottom-1 -right-1 rounded-full bg-white p-0.5 shadow-sm">
                    <FounderVerifiedTick className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-stone-900">
                    Apply for Premium
                  </h2>
                  <p className="text-xs text-stone-600 inline-flex items-center gap-1">
                    <span>Reviewed personally by the {config.founderTitle}</span>
                    <FounderVerifiedTick className="w-3.5 h-3.5" />
                  </p>
                </div>
              </div>

              {!user ? (
                <div className="rounded-xl border border-amber-300/70 bg-white/85 p-6 text-center space-y-3">
                  <Lock className="w-5 h-5 text-[#9a7116] mx-auto" aria-hidden="true" />
                  <p className="text-sm text-stone-700">
                    Sign in with Google first so your application can be linked securely to your account.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="gold-luxury-btn px-6 py-2.5 rounded-xl text-sm cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="app-full-name" className="block text-xs font-semibold text-stone-700 mb-1">
                        Full Name
                      </label>
                      <input
                        id="app-full-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Your full name"
                        maxLength={80}
                        className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 focus:outline-none focus:border-[#b08a2e] focus:ring-2 focus:ring-amber-300/35"
                      />
                    </div>
                    <div>
                      <label htmlFor="app-email" className="block text-xs font-semibold text-stone-700 mb-1">
                        Email Address
                      </label>
                      <input
                        id="app-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        maxLength={120}
                        className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 focus:outline-none focus:border-[#b08a2e] focus:ring-2 focus:ring-amber-300/35"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="app-whatsapp" className="block text-xs font-semibold text-stone-700 mb-1">
                        WhatsApp Number
                      </label>
                      <input
                        id="app-whatsapp"
                        type="tel"
                        required
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder="+91 9876543210"
                        maxLength={20}
                        className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 focus:outline-none focus:border-[#b08a2e] focus:ring-2 focus:ring-amber-300/35"
                      />
                    </div>
                    <div>
                      <label htmlFor="app-username" className="block text-xs font-semibold text-stone-700 mb-1">
                        Username
                      </label>
                      <input
                        id="app-username"
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="your_username"
                        maxLength={32}
                        className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 focus:outline-none focus:border-[#b08a2e] focus:ring-2 focus:ring-amber-300/35"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-stone-700 mb-1.5">
                      Preferred Premium Plan
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {config.plans.map((p) => {
                        const selected = plan === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setPlan(p.id)}
                            className={`rounded-xl px-2.5 py-2.5 text-center border text-xs transition-all cursor-pointer ${
                              selected
                                ? 'bg-gradient-to-b from-amber-50 to-amber-100/70 border-[#b08a2e] text-stone-900 shadow-sm ring-1 ring-[#d4af37]'
                                : 'bg-white border-stone-200 text-stone-600 hover:border-stone-300'
                            }`}
                          >
                            <span className="block font-semibold">{p.id}</span>
                            <span className="block text-[10px] text-stone-500 mt-0.5">
                              {p.durationDays ? `${p.durationDays}d` : 'Permanent'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="app-reason" className="block text-xs font-semibold text-stone-700 mb-1">
                      Why do you want Premium?
                    </label>
                    <textarea
                      id="app-reason"
                      rows={3}
                      required
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Tell the Supreme Founder why you would like V Premium access…"
                      maxLength={800}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 focus:outline-none focus:border-[#b08a2e] focus:ring-2 focus:ring-amber-300/35 resize-none"
                    />
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-600" aria-hidden="true" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <span className="text-[11px] text-stone-500">
                      WhatsApp handoff: {config.founderWhatsAppDisplay}
                    </span>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="gold-luxury-btn px-6 py-2.5 rounded-xl text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <Crown className="w-4 h-4" aria-hidden="true" />
                      <span>{submitting ? 'Submitting…' : 'Submit Application'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
