import Image from "next/image"

export type Vs50Profile = {
  name: string
  role?: string
  note?: string
  imageUrl?: string
  link?: string
}

function ProfileCard({ profile, number }: { profile?: Vs50Profile; number: number }) {
  const label = String(number).padStart(2, "0")
  if (!profile) {
    return (
      <li className="flex min-h-48 flex-col rounded-lg border border-dashed border-border bg-background p-4">
        <span className="font-mono text-xs text-muted-foreground">{label}</span>
        <p className="mt-auto text-sm font-medium text-muted-foreground">To be announced</p>
      </li>
    )
  }

  const body = (
    <>
      {profile.imageUrl && (
        <div className="relative aspect-square">
          <Image
            src={profile.imageUrl}
            alt={profile.name}
            fill
            sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 20vw"
            className="object-cover"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col p-4">
        <span className="font-mono text-xs text-muted-foreground">{label}</span>
        <p className="mt-2 font-semibold tracking-[-0.01em]">{profile.name}</p>
        {profile.role && <p className="mt-1 text-sm text-muted-foreground">{profile.role}</p>}
        {profile.note && <p className="mt-3 text-sm leading-6">{profile.note}</p>}
      </div>
    </>
  )

  return (
    <li className="flex flex-col overflow-hidden rounded-lg bg-background">
      {profile.link ? (
        <a href={profile.link} target="_blank" rel="noreferrer" className="flex flex-1 flex-col">
          {body}
        </a>
      ) : body}
    </li>
  )
}

/** The VS50 2017 archive grid, separate from the current-year mosaic. */
export function Vs50Grid2017({ profiles, start }: { profiles: (Vs50Profile | undefined)[]; start: number }) {
  return (
    <ol start={start + 1} className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {profiles.map((profile, index) => (
        <ProfileCard key={index} profile={profile} number={start + index + 1} />
      ))}
    </ol>
  )
}
