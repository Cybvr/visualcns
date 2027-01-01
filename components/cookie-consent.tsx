"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import Script from "next/script"

import { MetaPixel } from "@/components/meta-pixel"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { CONSENT_COOKIE, CONSENT_MAX_AGE, parseConsent, readConsentCookie, serializeConsent, type CookieConsent as Consent } from "@/lib/cookie-consent"

const CHANGED = "vcns-consent-changed"
const OPEN = "vcns-consent-open"
const GA_ID = "G-XMQJPMYVSW"

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange)
  return () => window.removeEventListener(CHANGED, onChange)
}

/** Removes the cookies a refused service left behind, on this host and its parent domain. */
function clearCookies(refused: RegExp) {
  const labels = window.location.hostname.split(".")
  const domains = labels.map((_, index) => labels.slice(index).join(".")).filter((domain) => domain.includes("."))
  for (const part of document.cookie.split("; ")) {
    const name = part.split("=")[0]
    if (!refused.test(name)) continue
    document.cookie = `${name}=; path=/; max-age=0`
    for (const domain of domains) document.cookie = `${name}=; path=/; domain=${domain}; max-age=0`
  }
}

function save(next: Consent) {
  const before = parseConsent(readConsentCookie())
  const secure = window.location.protocol === "https:" ? "; secure" : ""
  document.cookie = `${CONSENT_COOKIE}=${serializeConsent(next)}; path=/; max-age=${CONSENT_MAX_AGE}; samesite=lax${secure}`
  if (!next.analytics) clearCookies(/^_ga(_|$)/)
  if (!next.ads) clearCookies(/^_fb[pc]$/)
  // A script that already loaded can only be stopped by loading the page without it.
  if ((before?.analytics && !next.analytics) || (before?.ads && !next.ads)) window.location.reload()
  else window.dispatchEvent(new Event(CHANGED))
}

/** Asks about cookies on the public site. Google Analytics and the Meta Pixel load only after a yes. */
export function CookieConsent() {
  // null while rendering on the server, so the banner never shows before the cookie is read.
  const saved = useSyncExternalStore<string | null>(subscribe, readConsentCookie, () => null)
  const consent = parseConsent(saved ?? undefined)
  const [reopened, setReopened] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [draft, setDraft] = useState<Consent>({ analytics: false, ads: false })

  useEffect(() => {
    const open = () => {
      setDraft(parseConsent(readConsentCookie()) ?? { analytics: false, ads: false })
      setChoosing(true)
      setReopened(true)
    }
    window.addEventListener(OPEN, open)
    return () => window.removeEventListener(OPEN, open)
  }, [])

  function choose(next: Consent) {
    save(next)
    setReopened(false)
    setChoosing(false)
  }

  const showing = saved !== null && (!consent || reopened)

  return (
    <>
      {consent?.analytics && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
          <Script id="google-analytics" strategy="afterInteractive">{`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_ID}');
          `}</Script>
        </>
      )}
      {consent?.ads && <MetaPixel />}
      {showing && (
        <section
          aria-label="Cookies"
          className="fixed inset-x-4 bottom-4 z-40 rounded-xl border border-border bg-background p-5 text-foreground shadow-lg sm:left-auto sm:w-96"
        >
          <p className="text-sm">
            We’d like to use cookies to count visits and measure our ads.{" "}
            <Link href="/cookies" className="underline underline-offset-4">Cookie Policy</Link>
          </p>
          {choosing && (
            <div className="mt-4 flex flex-col gap-3 text-sm">
              <label className="flex items-center justify-between gap-4">
                Analytics
                <Switch checked={draft.analytics} onCheckedChange={(analytics) => setDraft((current) => ({ ...current, analytics }))} />
              </label>
              <label className="flex items-center justify-between gap-4">
                Ads
                <Switch checked={draft.ads} onCheckedChange={(ads) => setDraft((current) => ({ ...current, ads }))} />
              </label>
            </div>
          )}
          {/* Saying no takes the same one click, and looks the same, as saying yes. */}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => choose({ analytics: false, ads: false })}>Reject all</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => choose({ analytics: true, ads: true })}>Accept all</Button>
            {choosing
              ? <Button type="button" variant="outline" size="sm" onClick={() => choose(draft)}>Save</Button>
              : <Button type="button" variant="ghost" size="sm" onClick={() => setChoosing(true)}>Choose</Button>}
          </div>
        </section>
      )}
    </>
  )
}

/** Opens the cookie choices again, so a yes can be taken back. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN))}>Cookie settings</button>
}
