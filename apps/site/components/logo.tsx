/** `app/icon.svg` 去掉深色底，放在浅色和深色页面上都看得清：一份制度，荧光笔划出了要找的那一条。 */
export function Logo() {
  return (
    <>
      <svg viewBox="5 5 22 22" className="size-6 shrink-0" aria-hidden="true">
        <path fill="currentColor" d="M9 7.5A1.5 1.5 0 0 1 10.5 6h8l5.5 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 9 24.5z" />
        <rect x="5.5" y="14" width="15" height="6" rx="1.5" fill="#ffc61a" />
      </svg>
      <span className="wordmark">明规</span>
    </>
  );
}
