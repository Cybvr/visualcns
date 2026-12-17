"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import Image from "next/image"
import { Inter_Tight } from "next/font/google"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

import styles from "./mosaic-grid.module.css"

const font = Inter_Tight({ subsets: ["latin"], weight: ["400", "600", "900"], variable: "--vs-font" })

type MosaicProfile = {
  name: string
  role?: string
  note?: string
  imageUrl?: string
  link?: string
}

const pad = (n: number) => String(n).padStart(2, "0")

type Size = "big" | "wide" | "small"

/** Photos take four squares. Enough of the rest go double width for the rows to fill up (12 suits 2, 4 and 6 columns). */
function tileSizes(profiles: (MosaicProfile | undefined)[]): Size[] {
  const sizes = Array.from(profiles, (profile): Size => (profile?.imageUrl ? "big" : "small"))
  const small = sizes.flatMap((size, i) => (size === "small" ? [i] : []))
  const squares = small.length + (sizes.length - small.length) * 4
  const wide = [12, 6, 2].map((n) => (n - (squares % n)) % n).find((count) => count <= small.length) ?? 0
  for (let i = 0; i < wide; i++) sizes[small[Math.floor((i * small.length) / wide)]] = "wide"
  return sizes
}

/** First paragraph is the lead, the rest is body. Paragraphs are split on blank lines. */
function splitNote(note?: string) {
  const paras = (note ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  return { lead: paras[0], rest: paras.slice(1) }
}

function BioPanel({
  profile,
  number,
  notchLeft,
  prevNumber,
  nextNumber,
  onPrev,
  onNext,
  onClose,
}: {
  profile: MosaicProfile
  number: number
  notchLeft: number
  prevNumber?: number
  nextNumber?: number
  onPrev: () => void
  onNext: () => void
  onClose: () => void
}) {
  const { lead, rest } = splitNote(profile.note)

  return (
    <li className={styles.panel} aria-live="polite">
      <span className={styles.notch} style={{ left: notchLeft }} aria-hidden />
      <div className={styles.inner}>
        <div className={styles.head}>
          {/* The span carries the weight: the site forces headings to 500. */}
          <h3 className="min-w-0">
            <span className={styles.title}>{profile.name}</span>
          </h3>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className={styles.rule} />
        <div className={styles.meta}>
          <b>No. {pad(number)}</b>
          {profile.role && <span>{profile.role}</span>}
        </div>

        {lead && <p className={styles.lead}>{lead}</p>}
        {rest.length > 0 && (
          <div className={styles.body}>
            {rest.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        )}

        <nav className={styles.nav}>
          {prevNumber !== undefined && (
            <button type="button" onClick={onPrev}>
              ← {pad(prevNumber)}
            </button>
          )}
          {nextNumber !== undefined && (
            <button type="button" onClick={onNext}>
              {pad(nextNumber)} →
            </button>
          )}
          {profile.link && (
            <a href={profile.link} target="_blank" rel="noreferrer">
              Visit ↗
            </a>
          )}
        </nav>
      </div>
    </li>
  )
}

/** The VS50 2026 mosaic. Clicking a face opens the bio under that part of the mosaic. */
function Vs50MosaicGrid({ profiles, start }: { profiles: (MosaicProfile | undefined)[]; start: number }) {
  const [open, setOpen] = useState<number | null>(null) // index into profiles
  const [notchLeft, setNotchLeft] = useState(0)
  const cells = useRef<(HTMLLIElement | null)[]>([])

  const filled = profiles.flatMap((p, i) => (p ? [i] : []))
  const numberOf = (i: number) => start + i + 1
  const sizes = tileSizes(profiles)

  // Point the notch at the middle of the clicked tile.
  const measure = useCallback(() => {
    const el = open === null ? null : cells.current[open]
    if (!el) return
    setNotchLeft(el.offsetLeft - (cells.current[0]?.offsetLeft ?? 0) + el.offsetWidth / 2)
  }, [open])

  useLayoutEffect(measure, [measure])

  useEffect(() => {
    window.addEventListener("resize", measure)
    return () => window.removeEventListener("resize", measure)
  }, [measure])

  // Esc closes
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  // Open from a shared link like #vs50-21
  useEffect(() => {
    const m = window.location.hash.match(/^#vs50-(\d+)$/)
    if (!m) return
    const i = Number(m[1]) - start - 1
    if (profiles[i]) setOpen(i)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Keep the clicked face in view and the URL shareable
  useEffect(() => {
    if (open === null) {
      // Each category has its own grid, so only clear a link to someone in this one.
      const linked = Number(window.location.hash.match(/^#vs50-(\d+)$/)?.[1])
      if (linked > start && linked <= start + profiles.length) history.replaceState(null, "", window.location.pathname + window.location.search)
      return
    }
    history.replaceState(null, "", `#vs50-${numberOf(open)}`)
    const r = cells.current[open]?.getBoundingClientRect()
    if (r && (r.top < 0 || r.top > window.innerHeight * 0.5)) {
      window.scrollTo({ top: window.scrollY + r.top - 24, behavior: "smooth" })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const pos = open === null ? -1 : filled.indexOf(open)
  const prev = pos > 0 ? filled[pos - 1] : undefined
  const next = pos >= 0 && pos < filled.length - 1 ? filled[pos + 1] : undefined
  const openProfile = open === null ? undefined : profiles[open]

  return (
    <ol start={start + 1} className={cn(font.variable, styles.grid, open !== null && styles.hasOpen)}>
      {/* Empty slots arrive from the server as array holes, which map() skips; Array.from fills them in. */}
      {Array.from(profiles, (profile, index) => {
        const number = numberOf(index)
        const cell = (
          <li
            key={index}
            ref={(el) => { cells.current[index] = el }}
            id={`vs50-${number}`}
            className={cn(styles.cell, styles[sizes[index]])}
          >
            {profile ? (
              <button
                type="button"
                className={cn(styles.tile, !profile.imageUrl && styles.plain, open === index && styles.active)}
                aria-expanded={open === index}
                onClick={() => setOpen(open === index ? null : index)}
              >
                {profile.imageUrl && (
                  <Image
                    src={profile.imageUrl}
                    alt={profile.name}
                    fill
                    sizes="(max-width: 639px) 92vw, (max-width: 1023px) 45vw, 420px"
                  />
                )}
                <span className={styles.caption}>
                  <span className={styles.number}>{pad(number)}</span>
                  <span className={styles.name}>{profile.name}</span>
                  {!profile.imageUrl && profile.role && <span className={styles.role}>{profile.role}</span>}
                </span>
              </button>
            ) : (
              <div className={styles.tba}>
                {pad(number)}
                <br />
                To be announced
              </div>
            )}
          </li>
        )

        if (openProfile && open === index) {
          return [
            cell,
            <BioPanel
              key={`panel-${open}`}
              profile={openProfile}
              number={numberOf(open)}
              notchLeft={notchLeft}
              prevNumber={prev !== undefined ? numberOf(prev) : undefined}
              nextNumber={next !== undefined ? numberOf(next) : undefined}
              onPrev={() => prev !== undefined && setOpen(prev)}
              onNext={() => next !== undefined && setOpen(next)}
              onClose={() => setOpen(null)}
            />,
          ]
        }
        return cell
      })}
    </ol>
  )
}

type MosaicGroup = { slug?: string; title?: string; description?: string; profiles: (MosaicProfile | undefined)[] }

/** Everyone in one mosaic, with a tab to show a single category. Numbers stay the same in every tab. */
export function Vs50MosaicTabs({ groups }: { groups: MosaicGroup[] }) {
  const [tab, setTab] = useState("all")

  let count = 0
  const tabs = groups.map((group) => {
    const start = count
    count += group.profiles.length
    return { value: group.slug ?? "", title: group.title, description: group.description, profiles: group.profiles, start }
  })
  const everyone = {
    value: "all",
    title: "All",
    description: undefined,
    // Array.from keeps the empty slots, which flatMap would drop.
    profiles: groups.flatMap((group) => Array.from(group.profiles)),
    start: 0,
  }
  const views = [everyone, ...tabs]

  function changeTab(value: string) {
    // The open bio closes with its tab, so its link goes too.
    if (window.location.hash.startsWith("#vs50-")) {
      history.replaceState(null, "", window.location.pathname + window.location.search)
    }
    setTab(value)
  }

  return (
    <Tabs value={tab} onValueChange={changeTab} className="gap-6">
      <div className="overflow-x-auto border-b border-border">
        <TabsList variant="line" aria-label="Filter by category" className="h-auto! gap-5 p-0">
          {views.map(({ value, title }) => (
            <TabsTrigger key={value} value={value} className="h-auto flex-none px-0 pb-2 pt-1 after:bottom-0!">
              {title}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {views.map(({ value, description, profiles, start }) => (
        <TabsContent key={value} value={value}>
          {description && <p className="mb-6 max-w-2xl text-muted-foreground">{description}</p>}
          <Vs50MosaicGrid profiles={profiles} start={start} />
        </TabsContent>
      ))}
    </Tabs>
  )
}
