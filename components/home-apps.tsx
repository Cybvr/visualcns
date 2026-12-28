"use client"

import Link from "next/link"
import { useState, type ReactNode } from "react"
import { FaSlack } from "react-icons/fa"
import { SiGmail, SiGoogleanalytics, SiGooglecalendar, SiGoogledrive, SiMeta, SiNotion } from "react-icons/si"

import { GoogleBusinessLogo } from "@/components/company/google-business-logo"
import { SocialIcon } from "@/components/company/social-icon"
import { Button } from "@/components/ui/button"

/** `slot` is the line of the sentence an app goes in; `words` come before its name there. */
type App = { name: string; slot: 0 | 1 | 2; words: string; logo: ReactNode }

const LOGO = "size-full"

const APPS: App[] = [
  { name: "Google Analytics", slot: 0, words: "Gaia checks", logo: <SiGoogleanalytics className={`${LOGO} text-[#E37400]`} /> },
  { name: "Google Business", slot: 0, words: "Gaia reads", logo: <GoogleBusinessLogo className={LOGO} /> },
  { name: "Gmail", slot: 2, words: "and sends email from", logo: <SiGmail className={`${LOGO} text-[#EA4335]`} /> },
  { name: "Meta Ads", slot: 0, words: "Gaia checks", logo: <SiMeta className={`${LOGO} text-[#0866FF]`} /> },
  { name: "Google Drive", slot: 0, words: "Gaia opens", logo: <SiGoogledrive className={`${LOGO} text-[#0F9D58]`} /> },
  { name: "Google Calendar", slot: 0, words: "Gaia checks", logo: <SiGooglecalendar className={`${LOGO} text-[#4285F4]`} /> },
  { name: "Instagram", slot: 1, words: "posts to", logo: <SocialIcon platform="instagram" className={LOGO} /> },
  { name: "Facebook", slot: 1, words: "posts to", logo: <SocialIcon platform="facebook" className={LOGO} /> },
  { name: "LinkedIn", slot: 1, words: "posts to", logo: <SocialIcon platform="linkedin" className={LOGO} /> },
  // The tiles are always white, so the X mark stays black in dark mode too.
  { name: "X", slot: 1, words: "posts to", logo: <SocialIcon platform="twitter" className={`${LOGO} dark:text-black`} /> },
  { name: "Slack", slot: 2, words: "and chats in", logo: <FaSlack className={`${LOGO} text-[#611F69]`} /> },
  { name: "Notion", slot: 2, words: "and writes in", logo: <SiNotion className={`${LOGO} text-black`} /> },
]

/** The apps Gaia works with, as one sentence. Tapping an app puts it in its place; tapping one in the sentence moves to the next. */
export function HomeApps() {
  const [names, setNames] = useState(["Google Analytics", "Instagram", "Gmail"])

  function put(app: App) {
    setNames((current) => current.map((name, slot) => (slot === app.slot ? app.name : name)))
  }

  function next(app: App) {
    const choices = APPS.filter((item) => item.slot === app.slot)
    put(choices[(choices.indexOf(app) + 1) % choices.length])
  }

  return (
    <section aria-labelledby="home-apps" className="mx-auto max-w-7xl px-4 py-16 sm:px-8 md:px-20 md:py-24">
      <h2 id="home-apps" className="sr-only">Connect your favorite apps</h2>
      <div className="text-[clamp(1.875rem,5.3vw,4.75rem)] leading-[1.42] tracking-[-0.035em] text-foreground">
        {names.map((name, slot) => {
          const app = APPS.find((item) => item.name === name)!
          return (
            <p key={slot} className="font-medium">
              {app.words}{" "}
              <span className="whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => next(app)}
                  aria-label={`${name}. Change app`}
                  className="rounded-[0.22em] align-middle text-[0.86em] leading-[1.15] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
                >
                  {/* Keyed so a new app drops in, while the button around it keeps the keyboard's place. */}
                  <span
                    key={name}
                    className="home-app-pill my-[0.06em] inline-flex items-center gap-[0.28em] rounded-[0.22em] bg-white py-[0.12em] pl-[0.3em] pr-[0.42em] text-black shadow-[0_0.09em_0_var(--primary)]"
                  >
                    <span className="size-[0.95em] shrink-0" aria-hidden="true">{app.logo}</span>
                    {name}
                  </span>
                </button>
                {slot === 2 ? "." : ","}
              </span>
            </p>
          )
        })}
      </div>

      <p className="mt-10 text-muted-foreground md:mt-14">These are the apps Gaia works with. Tap one to put it in the sentence.</p>
      <ul className="mt-6 grid grid-cols-4 gap-2.5 md:grid-cols-6 md:gap-3 lg:grid-cols-12">
        {APPS.map((app) => {
          const used = names.includes(app.name)
          return (
            <li key={app.name}>
              <button
                type="button"
                aria-pressed={used}
                onClick={() => put(app)}
                className={`flex h-26 w-full flex-col items-center justify-between rounded-md bg-white px-1 pb-2.5 pt-3.5 text-center text-sm leading-tight text-black outline-none transition-[translate,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none ${
                  used ? "-translate-y-2 shadow-[0_0.5rem_0_var(--primary)]" : ""
                }`}
              >
                <span className="size-7" aria-hidden="true">{app.logo}</span>
                {app.name}
              </button>
            </li>
          )
        })}
      </ul>
      <Button asChild size="lg" className="mt-10 rounded-full">
        <Link href="/signup">Get started</Link>
      </Button>
    </section>
  )
}
