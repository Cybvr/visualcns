/** A typed website as a full address: "" when blank, null when it isn't one. */
export function normalizeWebsite(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return ""
  if (/\s/.test(trimmed) || (/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) && !/^https?:\/\//i.test(trimmed))) return null
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
    // An email address parses as a website with a username.
    return /[^.]\.[^.]/.test(url.hostname) && !url.username ? url.toString() : null
  } catch {
    return null
  }
}
