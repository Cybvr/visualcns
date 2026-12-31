/** Hours from GMT right now, e.g. "GMT+1". Summer time counts while it's on. */
function offset(zone: string) {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" }).formatToParts(new Date()).find((part) => part.type === "timeZoneName")?.value || "GMT"
  } catch {
    return "GMT"
  }
}

function minutes(value: string) {
  const [, sign, hours, rest] = /^GMT([+-])(\d+)(?::(\d+))?/.exec(value) ?? []
  return sign ? (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(rest || 0)) : 0
}

/** "(GMT+1) Africa/Lagos" */
export const timeZoneLabel = (zone: string) => `(${offset(zone)}) ${zone.replace(/_/g, " ")}`

/** Every time zone from west to east, with the ones in `first` on top. */
export function timeZoneOptions(first: (string | undefined)[] = []) {
  const top = [...new Set(first.filter((zone): zone is string => Boolean(zone)))]
  const rest = Intl.supportedValuesOf("timeZone").filter((zone) => !top.includes(zone))
    .map((zone) => ({ zone, at: minutes(offset(zone)) }))
    .sort((a, b) => a.at - b.at || a.zone.localeCompare(b.zone))
  return [...top, ...rest.map((item) => item.zone)].map((zone) => ({ value: zone, label: timeZoneLabel(zone) }))
}
