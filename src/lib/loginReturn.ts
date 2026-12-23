import type { MouseEvent } from 'react'

// Pages that make no sense to land on right after signing in.
const AUTH_PAGES = /^\/(login|register|verify-email)(\/|$)/

/**
 * Turns a `callbackUrl` from the address bar into a path that is safe to open after sign-in.
 * Anything that is not a page on this site becomes `/`.
 *
 * The parsed URL is checked, not the raw text: the parser drops tabs and newlines and reads
 * `\` as `/`, so `/\evil.example` looks local but is not.
 */
export function safeReturnPath(raw: string | null): string {
  if (!raw || typeof window === 'undefined') return '/'
  try {
    const url = new URL(raw, window.location.origin)
    if (url.origin !== window.location.origin) return '/'
    if (url.pathname.startsWith('//') || AUTH_PAGES.test(url.pathname)) return '/'
    return url.pathname + url.search + url.hash
  } catch {
    return '/'
  }
}

/** The login page address that brings the person back to the page they are on now. */
export function loginHref(): string {
  const { pathname, search, hash } = window.location
  return `/login?callbackUrl=${encodeURIComponent(pathname + search + hash)}`
}

/**
 * Click handler for sign-in links, both `<a>` and `Link`. The link stays plain `/login` in the
 * HTML, so search engines do not see a new address per page.
 */
export function keepPlace(e: MouseEvent<HTMLAnchorElement>) {
  // Ctrl, Cmd or Shift click: the browser opens the updated address in a new tab or window.
  e.currentTarget.href = loginHref()
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  // Navigate here, because `Link` would go to its original href.
  e.preventDefault()
  window.location.assign(e.currentTarget.href)
}
