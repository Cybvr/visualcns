/** What a visitor allowed. Saved in one cookie so the server can read it too. */
export type CookieConsent = { analytics: boolean; ads: boolean }

export const CONSENT_COOKIE = "vcns_consent"
/** Six months, then we ask again. */
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 180

/** null means they haven't chosen yet, which counts as no. */
export function parseConsent(value: string | undefined): CookieConsent | null {
  const match = /^analytics:([01])\.ads:([01])$/.exec(value || "")
  return match ? { analytics: match[1] === "1", ads: match[2] === "1" } : null
}

export function serializeConsent(consent: CookieConsent) {
  return `analytics:${consent.analytics ? 1 : 0}.ads:${consent.ads ? 1 : 0}`
}

/** The saved choice as text, or "" when there is none. Browser only. */
export function readConsentCookie() {
  return document.cookie.split("; ").find((part) => part.startsWith(`${CONSENT_COOKIE}=`))?.slice(CONSENT_COOKIE.length + 1) || ""
}
