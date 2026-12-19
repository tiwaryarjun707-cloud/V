import { useEffect } from 'react';
import { Crown, X } from 'lucide-react';

interface RoyalWelcomeOverlayProps {
  open: boolean;
  isPreview: boolean;
  onDismiss: () => void;
}

export function RoyalWelcomeOverlay({
  open,
  isPreview,
  onDismiss,
}: RoyalWelcomeOverlayProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onDismiss]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="V Royal Edition"
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-md w-full rounded-2xl bg-[#ffffff] border border-[#d4b978] p-8 text-center shadow-xl text-[#1c1917]"
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mx-auto mb-4 w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center">
          <Crown className="w-6 h-6 text-[#b08a2e]" aria-hidden="true" />
        </div>

        <p className="text-xs font-medium text-[#9a7724] mb-2">
          {isPreview ? 'V Premium · Preview' : 'V Premium · Royal Edition'}
        </p>

        <h2 className="text-xl font-semibold tracking-tight mb-2">
          You are not just a user. You are royalty.
        </h2>

        <p className="text-sm text-stone-600 mb-6 leading-relaxed">
          {isPreview
            ? 'You are previewing the pearl and gold theme. Activate V Premium in Settings to unlock exclusive features.'
            : 'Your V Premium membership is active with access to the Royal Lounge, golden message highlights, and your Crown badge.'}
        </p>

        <button
          type="button"
          onClick={onDismiss}
          className="royal-btn px-6 py-2.5 rounded-lg text-sm font-medium cursor-pointer"
        >
          Continue
        </button>
      </div>
    </div>
  );
}
