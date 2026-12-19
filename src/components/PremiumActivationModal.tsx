import { useState, useEffect, useRef } from 'react';
import { Crown, Eye, EyeOff, Lock, ShieldCheck, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { PremiumStatus } from '../types/vplatform';

interface PremiumActivationModalProps {
  open: boolean;
  user: User | null;
  premiumStatus: PremiumStatus;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onActivate: (code: string) => Promise<{ ok: boolean; error?: string; message?: string }>;
  onSuccessComplete: () => void;
}

export function PremiumActivationModal({
  open,
  user,
  premiumStatus,
  onClose,
  onSignIn,
  onActivate,
  onSuccessComplete,
}: PremiumActivationModalProps) {
  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successPhase, setSuccessPhase] = useState(false);
  const wasPremiumOnOpenRef = useRef(false);

  useEffect(() => {
    if (open) {
      wasPremiumOnOpenRef.current = premiumStatus.isPremium;
    } else {
      setCode('');
      setErrorMsg(null);
      setSuccessPhase(false);
      setSubmitting(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        if (successPhase) {
          onSuccessComplete();
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, onSuccessComplete, submitting, successPhase]);

  if (!open) return null;

  const isUnlimited =
    premiumStatus.unlimitedAttempts !== false &&
    (premiumStatus.attemptsRemaining === null || premiumStatus.maxAttempts === null);
  const isLocked = Boolean(
    !isUnlimited &&
      premiumStatus.lockedUntil &&
      new Date(premiumStatus.lockedUntil).getTime() > Date.now()
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      setErrorMsg('Please sign in first so your account can be verified.');
      return;
    }

    if (!code.trim()) {
      setErrorMsg('Please enter your activation code.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await onActivate(code);
      if (result.ok) {
        setSuccessPhase(true);
        setCode('');
      } else {
        setErrorMsg(result.error || 'Invalid Premium Code');
      }
    } catch {
      setErrorMsg('Unable to reach verification server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleModalClose = () => {
    if (submitting) return;
    if (successPhase) {
      onSuccessComplete();
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Activate V Premium Code"
      onClick={handleModalClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl vault-gold-surface p-7 text-stone-100"
      >
        <button
          type="button"
          onClick={handleModalClose}
          aria-label="Close activation modal"
          className="absolute top-4 right-4 w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-100 hover:bg-white/5 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {successPhase ? (
          <div className="text-center py-4">
            <div className="mx-auto mb-4 w-14 h-14 rounded-full bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-amber-400" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-semibold gold-shimmer-text mb-2">
              WELCOME TO V PREMIUM
            </h2>
            <p className="text-sm text-stone-300 mb-6 leading-relaxed">
              Your V Royal Crown badge is active and saved to your account.
            </p>
            <button
              type="button"
              onClick={() => {
                onSuccessComplete();
                onClose();
              }}
              className="royal-btn px-6 py-2.5 rounded-lg text-sm font-medium cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/12 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Crown className="w-5 h-5 text-amber-400" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-semibold gold-shimmer-text">
                  Activate V Premium
                </h2>
                <p className="text-xs text-stone-400">
                  Enter your code to verify your account.
                </p>
              </div>
            </div>

            {!user ? (
              <div className="rounded-xl border border-amber-500/25 bg-white/[0.03] p-5 text-center space-y-3">
                <Lock className="w-5 h-5 text-amber-400 mx-auto" aria-hidden="true" />
                <p className="text-sm text-stone-300">
                  Sign in with Google first to activate V Premium on your account.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="royal-btn w-full py-2.5 rounded-lg text-sm font-medium cursor-pointer"
                >
                  Sign in with Google
                </button>
              </div>
            ) : premiumStatus.isPremium && wasPremiumOnOpenRef.current ? (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-center space-y-2">
                <ShieldCheck className="w-6 h-6 text-amber-400 mx-auto" aria-hidden="true" />
                <p className="text-sm font-medium text-amber-100">V Premium is already active</p>
                <p className="text-xs text-stone-400">Badge: {premiumStatus.badge || 'V Royal Crown'}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="premium-code-input"
                    className="block text-xs font-medium text-stone-300 mb-1.5"
                  >
                    Activation Code
                  </label>
                  <div className="flex items-center rounded-lg border border-amber-500/35 bg-black/50 transition-colors vault-input-glow">
                    <input
                      id="premium-code-input"
                      name="v-activation-code"
                      type={showCode ? 'text' : 'password'}
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Enter code"
                      autoComplete="one-time-code"
                      spellCheck={false}
                      autoCapitalize="none"
                      disabled={submitting || isLocked}
                      className="w-full bg-transparent px-3.5 py-2.5 text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none disabled:opacity-50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCode((v) => !v)}
                      aria-label={showCode ? 'Hide activation code' : 'Show activation code'}
                      className="px-3 text-stone-400 hover:text-stone-200 cursor-pointer"
                    >
                      {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-lg border border-red-500/35 bg-red-950/50 px-3 py-2 text-xs text-red-200"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-300" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] text-stone-400 tabular-nums">
                  <span>Verified on server</span>
                  <span>
                    {isUnlimited
                      ? 'Unlimited attempts'
                      : isLocked
                      ? 'Temporarily locked'
                      : `${premiumStatus.attemptsRemaining} / ${premiumStatus.maxAttempts} attempts left`}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || isLocked}
                  className="royal-btn w-full py-2.5 rounded-lg text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Verifying…' : 'Activate Premium'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
