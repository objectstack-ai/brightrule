/**
 * The drawing of `app/icon.svg`: a page with one bright line, which is also 日, the left half of 明.
 * With its tile, or without it, in the colour of the text, so that it stands on a light and on a dark page.
 */
export function Mark({ tile, className }: { tile?: boolean; className?: string }) {
  return (
    <svg viewBox={tile ? '0 0 32 32' : '6 4 20 24'} className={className} aria-hidden="true">
      {tile && <rect width="32" height="32" rx="7" fill="#0e5f4f" />}
      <rect x="8" y="6" width="16" height="20" fill="none" stroke={tile ? '#fff' : 'currentColor'} strokeWidth="4" strokeLinejoin="round" />
      <rect x="10" y="14" width="12" height="4" fill="var(--color-bright)" />
    </svg>
  );
}

export function Logo() {
  return (
    <>
      <Mark className="h-5 shrink-0" />
      <span className="text-base font-bold">明规</span>
      <span className="wordmark text-sm text-fd-muted-foreground">BrightRule</span>
    </>
  );
}
