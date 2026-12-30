/** The first message for Gaia, carried in this tab from the /gaia page to the new company's dashboard. */
const KEY = "gaia-start"

export type GaiaAnswers = { name?: string; website?: string; about?: string; email?: string }

/** Written as the person's own message, so Gaia gives it no more trust than anything they type. */
export function gaiaStartMessage({ name, website, about }: GaiaAnswers) {
  return [
    `My business is called ${name}.`,
    website ? `Our website is ${website}` : about && `What we do: ${about}`,
    "Help me get more customers.",
  ].filter(Boolean).join("\n")
}

export function saveGaiaStart(slug: string, message: string) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ slug, message })) } catch { /* Storage may be off. */ }
}

export function readGaiaStart(slug: string) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || "null")
    return saved?.slug === slug && typeof saved.message === "string" ? saved.message as string : ""
  } catch {
    return ""
  }
}

export function clearGaiaStart() {
  try { sessionStorage.removeItem(KEY) } catch { /* Storage may be off. */ }
}
