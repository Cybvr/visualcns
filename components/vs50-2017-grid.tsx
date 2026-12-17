import { Vs50ProfileCard, type Vs50Profile } from "./vs50-profile-card"

/** The VS50 2017 archive grid, separate from the current-year mosaic. */
export function Vs50Grid2017({ profiles, start }: { profiles: (Vs50Profile | undefined)[]; start: number }) {
  return (
    <ol start={start + 1} className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {profiles.map((profile, index) => (
        <Vs50ProfileCard key={index} profile={profile} number={start + index + 1} />
      ))}
    </ol>
  )
}
