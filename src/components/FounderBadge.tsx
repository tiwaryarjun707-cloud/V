import { useId } from 'react';

interface SizeProps {
  className?: string;
}

/**
 * Custom sculpted gold-foil crown emblem for the Supreme Founder.
 * Uses scoped gradient IDs so multiple instances render cleanly on the same page.
 */
export function FounderCrownLogo({ className = 'w-5 h-5' }: SizeProps) {
  const uid = useId();
  const goldGradId = `${uid}-gold`;
  const rimGradId = `${uid}-rim`;

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={goldGradId} x1="4" y1="6" x2="28" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF6C9" />
          <stop offset="35%" stopColor="#F4C74C" />
          <stop offset="72%" stopColor="#C8931E" />
          <stop offset="100%" stopColor="#8F610C" />
        </linearGradient>
        <linearGradient id={rimGradId} x1="4" y1="22" x2="28" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6B234" />
          <stop offset="50%" stopColor="#FFF2B2" />
          <stop offset="100%" stopColor="#B88116" />
        </linearGradient>
      </defs>
      {/* Crown silhouette */}
      <path
        d="M4.5 22.5L2.8 11.2C2.7 10.4 3.6 9.9 4.2 10.4L10.3 15.2L15.2 6.8C15.55 6.2 16.45 6.2 16.8 6.8L21.7 15.2L27.8 10.4C28.4 9.9 29.3 10.4 29.2 11.2L27.5 22.5H4.5Z"
        fill={`url(#${goldGradId})`}
        stroke="#7C520A"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Base royal band */}
      <rect
        x="4.5"
        y="22.2"
        width="23"
        height="4.3"
        rx="1.6"
        fill={`url(#${rimGradId})`}
        stroke="#7C520A"
        strokeWidth="1.2"
      />
      {/* Jewels along band & crest tips */}
      <circle cx="16" cy="18.2" r="1.9" fill="#1D9BF0" stroke="#FFF9E6" strokeWidth="0.9" />
      <circle cx="10.2" cy="19.1" r="1.15" fill="#FFF7D6" stroke="#9E6E10" strokeWidth="0.5" />
      <circle cx="21.8" cy="19.1" r="1.15" fill="#FFF7D6" stroke="#9E6E10" strokeWidth="0.5" />
      <circle cx="16" cy="5.6" r="1.6" fill="#FDE68A" stroke="#8F610C" strokeWidth="0.9" />
      <circle cx="3.1" cy="9.7" r="1.35" fill="#FDE68A" stroke="#8F610C" strokeWidth="0.8" />
      <circle cx="28.9" cy="9.7" r="1.35" fill="#FDE68A" stroke="#8F610C" strokeWidth="0.8" />
    </svg>
  );
}

/**
 * Verified Founder Blue Tick — glossy scalloped sky-blue seal with crisp white checkmark.
 */
export function FounderVerifiedTick({
  className = 'w-4 h-4',
  title = 'Verified Supreme Founder',
}: {
  className?: string;
  title?: string;
}) {
  const uid = useId();
  const blueGradId = `${uid}-blue`;

  return (
    <span
      className="inline-flex items-center justify-center shrink-0 align-middle"
      title={title}
      aria-label={title}
      role="img"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={blueGradId} x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="45%" stopColor="#1D9BF0" />
            <stop offset="100%" stopColor="#0284C7" />
          </linearGradient>
        </defs>
        <path
          d="M12 1.8L14.5 3.6L17.6 3.5L18.7 6.4L21.3 8.1L20.7 11.1L22 14L19.9 16.2L19.5 19.3L16.5 20L14.4 22.3L11.5 21.2L8.6 22.3L6.5 20L3.5 19.3L3.1 16.2L1 14L2.3 11.1L1.7 8.1L4.3 6.4L5.4 3.5L8.5 3.6L11 1.8C11.3 1.58 11.7 1.58 12 1.8Z"
          fill={`url(#${blueGradId})`}
          stroke="#FFFFFF"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <path
          d="M7.6 12.2L10.4 15L16.4 9"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/**
 * Combined gold crown emblem + Supreme Founder label + verified blue tick pill.
 */
export function FounderPillBadge({
  label = 'Supreme Founder',
  className = '',
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold gold-badge-pill ${className}`}
    >
      <FounderCrownLogo className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
      <FounderVerifiedTick className="w-3.5 h-3.5" />
    </span>
  );
}
