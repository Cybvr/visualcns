import Image from "next/image"

import { cn } from "@/lib/utils"

import styles from "./mosaic-grid.module.css"

type MosaicProfile = {
  name: string
  role?: string
  note?: string
  imageUrl?: string
  link?: string
}

function ProfileCard({ profile, number }: { profile?: MosaicProfile; number: number }) {
  const label = String(number).padStart(2, "0")
  if (!profile) {
    return (
      <li className="flex flex-col bg-background p-2 md:p-3">
        <span className="font-mono text-xs text-muted-foreground">{label}</span>
        <p className="mt-auto text-sm font-medium text-muted-foreground">To be announced</p>
      </li>
    )
  }

  const body = (
    <>
      {profile.imageUrl && (
        <div className="relative aspect-[3/2]">
          <Image
            src={profile.imageUrl}
            alt={profile.name}
            fill
            sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 20vw"
            className="object-cover object-top"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col p-2 md:p-3">
        <span className="font-mono text-xs text-muted-foreground">{label}</span>
        <p className="mt-2 font-semibold tracking-[-0.01em]">{profile.name}</p>
        {profile.role && <p className="mt-1 text-sm text-muted-foreground">{profile.role}</p>}
        {profile.note && <p className="mt-3 text-sm leading-6">{profile.note}</p>}
      </div>
    </>
  )

  return (
    <li className="flex flex-col overflow-hidden bg-background">
      {profile.link ? (
        <a href={profile.link} target="_blank" rel="noreferrer" className="flex flex-1 flex-col">
          {body}
        </a>
      ) : body}
    </li>
  )
}

/** The VS50 2026 mosaic grid. */
export function Vs50MosaicGrid({ profiles, start }: { profiles: (MosaicProfile | undefined)[]; start: number }) {
  return (
    <ol start={start + 1} className={styles.mosaic}>
      {profiles.map((profile, index) => (
        <ProfileCard key={index} profile={profile} number={start + index + 1} />
      ))}
    </ol>
  )
}
