/** The mark: a box, a circle and the orange line that joins them — what the app is for. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="7" fill="var(--navy)" />
      <rect x="6" y="7" width="9" height="7" rx="1.5" fill="none" stroke="var(--navy-ink)" strokeWidth="2" />
      <circle cx="22" cy="23" r="4" fill="none" stroke="var(--navy-ink)" strokeWidth="2" />
      <path d="M15 12.5c4 0 7 2.5 7 6.5" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
