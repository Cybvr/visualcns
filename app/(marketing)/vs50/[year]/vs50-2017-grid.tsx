import Image from "next/image"

const display = "font-[family-name:var(--font-vs50-display)]"
const mono = "font-[family-name:var(--font-vs50-mono)]"

export type Vs50Profile = {
  name: string
  role?: string
  note?: string
  imageUrl?: string
  link?: string
}

type Entry = { profile: Vs50Profile; number: number }

const pad = (n: number) => String(n).padStart(2, "0")
const anchor = (year: number, id: number | "index") => `vs50-${year}-${id}`

// Halftone dot overlay used on every photo
const dots =
  "pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#0a0a0a_38%,transparent_42%)] bg-[length:4px_4px]"

function NameLines({ name }: { name: string }) {
  const [first, ...rest] = name.split(" ")
  return (
    <>
      {first}
      {rest.length > 0 && (
        <>
          <br />
          {rest.join(" ")}
        </>
      )}
    </>
  )
}

/** Splits a note into an optional big lead line and normal body paragraphs. */
function splitNote(note?: string) {
  const paras = (note ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  if (paras.length === 0) return { lead: undefined, body: [] as string[] }
  if (paras[0].length <= 240) return { lead: paras[0], body: paras.slice(1) }
  return { lead: undefined, body: paras }
}

function IndexTile({ profile, number, year }: { profile?: Vs50Profile; number: number; year: number }) {
  if (!profile) {
    return (
      <li className="relative aspect-square border border-dashed border-white/20">
        <span className={`${display} absolute left-1.5 top-0.5 text-lg text-white/40`}>{number}</span>
        <span className="absolute bottom-1.5 left-1.5 text-[10px] uppercase tracking-[0.12em] text-white/40">TBA</span>
      </li>
    )
  }

  return (
    <li>
      <a href={`#${anchor(year, number)}`} className="group relative block aspect-square overflow-hidden bg-[#151515]">
        {profile.imageUrl && (
          <Image
            src={profile.imageUrl}
            alt={profile.name}
            unoptimized
            fill
            sizes="(max-width: 767px) 20vw, 10vw"
            className="object-cover contrast-150 grayscale transition duration-500 group-hover:scale-105 group-hover:contrast-100 group-hover:grayscale-0"
          />
        )}
        <span className={`${dots} opacity-50 transition-opacity duration-300 group-hover:opacity-10`} />
        <span className={`${display} absolute left-1.5 top-0.5 z-10 text-lg`}>{number}</span>
        <span
          className={`${display} absolute inset-x-0 bottom-0 z-10 bg-[#ff3b1f] p-1.5 text-[15px] uppercase leading-[0.95] transition-transform duration-200 group-hover:translate-y-0 group-focus-visible:translate-y-0 ${profile.imageUrl ? "translate-y-full" : ""}`}
        >
          {profile.name}
        </span>
      </a>
    </li>
  )
}

function ProfileSection({ entry, prev, next, flip, year }: { entry: Entry; prev?: Entry; next?: Entry; flip: boolean; year: number }) {
  const { profile, number } = entry
  const { lead, body } = splitNote(profile.note)

  return (
    <article
      id={anchor(year, number)}
      className={`grid grid-cols-1 scroll-mt-4 border-t border-white/10 ${flip ? "md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : "md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"}`}
    >
      <div className={`relative h-[70vh] min-w-0 overflow-hidden bg-[#151515] md:sticky md:top-0 md:h-svh ${flip ? "md:order-2" : ""}`}>
        {profile.imageUrl && (
          <Image
            src={profile.imageUrl}
            alt={profile.name}
            unoptimized
            fill
            sizes="(max-width: 767px) 100vw, 40vw"
            className="object-cover"
          />
        )}
        <span className={`${dots} opacity-15`} />
      </div>

      <div className="min-w-0 px-[5vw] pb-[12vh] pt-[8vh] [overflow-wrap:anywhere]">
        <div
          className={`${display} text-[clamp(90px,11vw,180px)] leading-[0.85] text-transparent [-webkit-text-stroke:2px_#fff]`}
        >
          {pad(number)}
        </div>
        <h3 className={`${display} mt-3.5 text-[clamp(56px,7vw,124px)] uppercase leading-[0.84]`}>
          <NameLines name={profile.name} />
        </h3>
        {profile.role && (
          <p className="mt-5 text-xs uppercase tracking-[0.1em] text-[#ff3b1f]">{profile.role}</p>
        )}

        {lead && (
          <p className={`${display} mt-10 max-w-[28ch] text-[clamp(24px,2.4vw,34px)] uppercase leading-[1.1]`}>
            {lead}
          </p>
        )}
        {body.length > 0 && (
          <div className="mt-9 max-w-[62ch] border-t border-white/15 pt-7">
            {body.map((p, i) => (
              <p key={i} className="mb-[1.3em] text-[15px] leading-[1.8] text-white/80">
                {p}
              </p>
            ))}
          </div>
        )}
        {!lead && body.length === 0 && !profile.link && (
          <p className="mt-10 text-sm uppercase tracking-[0.1em] text-white/40">Bio coming soon</p>
        )}

        <nav className="mt-12 flex flex-wrap gap-7 text-[11px] uppercase tracking-[0.12em] text-white/50">
          {prev && (
            <a href={`#${anchor(year, prev.number)}`} className="hover:text-[#ff3b1f]">
              ← {pad(prev.number)}
            </a>
          )}
          <a href={`#${anchor(year, "index")}`} className="hover:text-[#ff3b1f]">
            Index
          </a>
          {next && (
            <a href={`#${anchor(year, next.number)}`} className="hover:text-[#ff3b1f]">
              {pad(next.number)} →
            </a>
          )}
          {profile.link && (
            <a href={profile.link} target="_blank" rel="noreferrer" className="text-white hover:text-[#ff3b1f]">
              {year === 2019 ? "Read original profile ↗" : "Visit ↗"}
            </a>
          )}
        </nav>
      </div>
    </article>
  )
}

/** The VS50 archive index and profile sections. */
export function Vs50Grid2017({ profiles, start, year }: { profiles: (Vs50Profile | undefined)[]; start: number; year: number }) {
  const entries: Entry[] = profiles.flatMap((profile, index) =>
    profile ? [{ profile, number: start + index + 1 }] : [],
  )
  const first = start + 1
  const last = start + profiles.length

  return (
    <section className={`${mono} bg-[#0a0a0a] text-white`}>
      <div id={anchor(year, "index")} className="scroll-mt-4 px-[4vw] pb-[10vh] pt-[6vh]">
        <div className="mb-4 flex justify-between text-xs uppercase tracking-[0.12em] text-white/50">
          <span>The index</span>
          <span>
            {pad(first)}–{pad(last)}
          </span>
        </div>
        <ol start={first} className="grid grid-cols-5 gap-1 lg:grid-cols-10">
          {profiles.map((profile, index) => (
            <IndexTile key={index} profile={profile} number={start + index + 1} year={year} />
          ))}
        </ol>
      </div>

      {entries.map((entry, i) => (
        <ProfileSection key={entry.number} entry={entry} prev={entries[i - 1]} next={entries[i + 1]} flip={i % 2 === 1} year={year} />
      ))}
    </section>
  )
}
