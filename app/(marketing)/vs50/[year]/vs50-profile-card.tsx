import Image from "next/image"

import { cn } from "@/lib/utils"

export type Vs50Profile = {
  name: string
  role?: string
  note?: string
  imageUrl?: string
  link?: string
}

export function Vs50ProfileCard({ profile, number, mosaic }: { profile?: Vs50Profile; number: number; mosaic?: boolean }) {
  const label = String(number).padStart(2, "0")
  if (!profile) {
    return (
      <li className={cn(
        "flex flex-col bg-background",
        mosaic ? "p-2 md:p-3" : "min-h-48 rounded-lg border border-dashed border-border p-4",
      )}>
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
      <div className={cn("flex flex-1 flex-col", mosaic ? "p-2 md:p-3" : "p-4")}>
        <span className="font-mono text-xs text-muted-foreground">{label}</span>
        <p className="mt-2 font-semibold tracking-[-0.01em]">{profile.name}</p>
        {profile.role && <p className="mt-1 text-sm text-muted-foreground">{profile.role}</p>}
        {profile.note && <p className="mt-3 text-sm leading-6">{profile.note}</p>}
      </div>
    </>
  )

  return (
    <li className={cn("flex flex-col overflow-hidden bg-background", !mosaic && "rounded-lg")}>
      {profile.link ? (
        <a href={profile.link} target="_blank" rel="noreferrer" className="flex flex-1 flex-col">
          {body}
        </a>
      ) : body}
    </li>
  )
}
