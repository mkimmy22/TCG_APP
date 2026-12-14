import Link from "next/link";

export const APP_NAME = "Kad";

/** Wordmark: two offset card outlines + name. */
export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight" aria-label={`${APP_NAME} home`}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="12" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="1.75" className="text-muted" />
        <rect x="9" y="3" width="12" height="16" rx="2" className="fill-accent-solid" />
      </svg>
      <span className="text-lg">
        {APP_NAME}
        <span className="text-accent">.my</span>
      </span>
    </Link>
  );
}
