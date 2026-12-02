"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ExternalLink, Link2, Loader2, Pencil, Star } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import type { GoogleBusinessInfo, GoogleBusinessProfile, GoogleHoursPeriod, GoogleLocationChoice } from "@/lib/social"
import { useSocialRequest } from "@/lib/social-client"

const DAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"]
const WEEK = [...DAYS.slice(1), DAYS[0]]
const dayLabel = (day: string) => day[0] + day.slice(1).toLowerCase()

const minutes = (time: string) => {
  const [h, m] = time.split(":").map(Number)
  return (h || 0) * 60 + (m || 0)
}

function clock(time: string) {
  const total = minutes(time) % (24 * 60)
  const h = Math.floor(total / 60)
  const m = total % 60
  const suffix = h < 12 ? "am" : "pm"
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${suffix}`
}

/** "Open · Closes 6:30 pm", worked out from the weekly hours in the viewer's time. */
function openNow(profile: GoogleBusinessProfile, now = new Date()) {
  if (profile.openStatus === "CLOSED_PERMANENTLY") return { open: false, text: "Permanently closed" }
  if (profile.openStatus === "CLOSED_TEMPORARILY") return { open: false, text: "Temporarily closed" }
  if (!profile.hours.length) return null
  const today = DAYS[now.getDay()]
  const time = now.getHours() * 60 + now.getMinutes()
  const current = profile.hours.find((period) => {
    if (period.open_day !== today) return false
    const close = period.close_day === today ? minutes(period.close_time || "24:00") : 24 * 60
    return minutes(period.open_time) <= time && time < close
  })
  if (current) return { open: true, text: `Closes ${clock(current.close_time || "24:00")}` }
  for (let offset = 0; offset < 7; offset++) {
    const day = DAYS[(now.getDay() + offset) % 7]
    const next = profile.hours
      .filter((period) => period.open_day === day && (offset > 0 || minutes(period.open_time) > time))
      .sort((a, b) => minutes(a.open_time) - minutes(b.open_time))[0]
    if (next) return { open: false, text: `Opens ${clock(next.open_time)}${offset === 0 ? "" : offset === 1 ? " tomorrow" : ` ${dayLabel(day).slice(0, 3)}`}` }
  }
  return { open: false, text: "Closed" }
}

/** A company's Google Business Profile on Home: the listing as people see it on Google, with editing. */
export function GoogleBusinessCard({ companyId }: { companyId: string }) {
  const request = useSocialRequest()
  const [info, setInfo] = useState<GoogleBusinessInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [connecting, setConnecting] = useState(false)
  const [editing, setEditing] = useState(false)
  const pathname = usePathname() ?? "/"
  const router = useRouter()
  const searchParams = useSearchParams()
  const connection = searchParams.get("connection") || ""

  const load = useCallback(async () => {
    try {
      setInfo(await request<GoogleBusinessInfo>(`google?companyId=${encodeURIComponent(companyId)}`))
    } catch {
      setInfo(null)
    } finally {
      setLoading(false)
    }
  }, [companyId, request])

  useEffect(() => { void load() }, [load])

  async function connect() {
    setConnecting(true)
    try {
      const { url } = await request<{ url: string }>("connect", { method: "POST", body: { companyId, platform: "google", returnTo: pathname } })
      window.location.assign(url)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't start connecting.")
      setConnecting(false)
    }
  }

  function clearConnection() {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("connection")
    params.delete("social")
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  if (loading) return <Card className="h-40 animate-pulse" aria-hidden="true" />
  if (!info?.configured) return null

  if (connection) {
    return <ChooseLocation companyId={companyId} connection={connection} onDone={() => { clearConnection(); void load() }} />
  }

  if (!info.accountId || info.status === "disconnected" || !info.profile) {
    const reconnect = Boolean(info.accountId)
    return (
      <Card>
        <CardHeader>
          <CardTitle>Google Business</CardTitle>
          <CardDescription>
            {reconnect ? "Google needs you to connect this listing again." : "Connect your Google Business Profile to see and edit your listing here."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => void connect()} disabled={connecting}>
            {connecting && <Loader2 className="animate-spin" />}
            {reconnect ? "Connect again" : "Connect Google Business"}
          </Button>
        </CardContent>
      </Card>
    )
  }

  const profile = info.profile
  const status = openNow(profile)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl leading-tight">{profile.name}</CardTitle>
        <div className="flex flex-col gap-1 text-sm text-muted-foreground">
          {profile.rating !== null && (
            <div className="flex items-center gap-1.5">
              <span>{profile.rating.toFixed(1)}</span>
              <span className="flex text-primary" aria-label={`${profile.rating.toFixed(1)} out of 5 stars`}>
                {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={n <= Math.round(profile.rating ?? 0) ? "size-4 fill-current" : "size-4"} aria-hidden="true" />)}
              </span>
              {profile.reviewCount !== null && <span>({profile.reviewCount})</span>}
            </div>
          )}
          {profile.category && <p>{profile.category}</p>}
          {status && (
            <p>
              <span className={status.open ? "font-medium text-primary" : "font-medium text-destructive"}>{status.open ? "Open" : "Closed"}</span>
              {status.text !== "Closed" && <> · {status.text}</>}
            </p>
          )}
          {profile.pendingEdits && <Badge variant="secondary" className="mt-1">Edits waiting for Google</Badge>}
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {info.canEdit && <Button onClick={() => setEditing(true)}><Pencil /> Edit listing</Button>}
        {profile.mapsUri && (
          <Button variant="outline" asChild>
            <a href={profile.mapsUri} target="_blank" rel="noreferrer"><ExternalLink /> View on Google</a>
          </Button>
        )}
        {profile.reviewUri && (
          <Button
            variant="outline"
            onClick={() => navigator.clipboard?.writeText(profile.reviewUri).then(() => toast.success("Review link copied.")).catch(() => {})}
          >
            <Link2 /> Copy review link
          </Button>
        )}
      </CardContent>
      {editing && <EditListing companyId={companyId} profile={profile} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); void load() }} />}
    </Card>
  )
}

function ChooseLocation({ companyId, connection, onDone }: { companyId: string; connection: string; onDone: () => void }) {
  const request = useSocialRequest()
  const [choices, setChoices] = useState<GoogleLocationChoice[] | null>(null)
  const [error, setError] = useState("")
  const [picking, setPicking] = useState("")

  useEffect(() => {
    request<{ choices: GoogleLocationChoice[] }>(`google/pending?companyId=${encodeURIComponent(companyId)}&connection=${encodeURIComponent(connection)}`)
      .then((result) => setChoices(result.choices))
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Couldn't load your businesses."))
  }, [companyId, connection, request])

  async function pick(locationId: string) {
    setPicking(locationId)
    try {
      await request("google/pending", { method: "POST", body: { companyId, connection, locationId } })
      toast.success("Google Business connected.")
      onDone()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't connect that business.")
      setPicking("")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pick your business</CardTitle>
        <CardDescription>{error || "Your Google account manages more than one business. Pick the one for this company."}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {!choices && !error && <Loader2 className="size-5 animate-spin text-muted-foreground" />}
        {choices?.map((choice) => (
          <Button key={choice.id} variant="outline" className="h-auto justify-start py-3 text-left" disabled={Boolean(picking)} onClick={() => void pick(choice.id)}>
            {picking === choice.id && <Loader2 className="animate-spin" />}
            <span className="flex min-w-0 flex-col items-start">
              <span className="truncate">{choice.name}</span>
              {choice.description && <span className="truncate text-xs text-muted-foreground">{choice.description}</span>}
            </span>
          </Button>
        ))}
        {error && <Button variant="outline" className="self-start" onClick={onDone}>Close</Button>}
      </CardContent>
    </Card>
  )
}

type DayHours = { open: boolean; from: string; to: string }

function toWeek(periods: GoogleHoursPeriod[]): Record<string, DayHours> {
  return Object.fromEntries(WEEK.map((day) => {
    const period = periods.find((item) => item.open_day === day)
    return [day, period ? { open: true, from: period.open_time || "00:00", to: period.close_time || "24:00" } : { open: false, from: "09:00", to: "17:00" }]
  }))
}

function EditListing({ companyId, profile, onClose, onSaved }: { companyId: string; profile: GoogleBusinessProfile; onClose: () => void; onSaved: () => void }) {
  const request = useSocialRequest()
  const [name, setName] = useState(profile.name)
  const [description, setDescription] = useState(profile.description)
  const [phone, setPhone] = useState(profile.phone)
  const [website, setWebsite] = useState(profile.website)
  const [week, setWeek] = useState(() => toWeek(profile.hours))
  const [hoursChanged, setHoursChanged] = useState(false)
  const [saving, setSaving] = useState(false)
  // Days with split hours (e.g. lunch closing) are shown as one range; saving hours would merge them.
  const splitHours = WEEK.some((day) => profile.hours.filter((period) => period.open_day === day).length > 1)

  function setDay(day: string, change: Partial<DayHours>) {
    setWeek((current) => ({ ...current, [day]: { ...current[day], ...change } }))
    setHoursChanged(true)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    // Only what changed goes to Google; an empty field sent would clear it there.
    const changes: Record<string, unknown> = {}
    if (name.trim() && name !== profile.name) changes.name = name
    if (description !== profile.description) changes.description = description
    if (phone.trim() && phone !== profile.phone) changes.phone = phone
    if (website !== profile.website) changes.website = website
    if (hoursChanged) {
      changes.hours = WEEK.filter((day) => week[day].open).map((day) => {
        const { from, to } = week[day]
        const overnight = to === "24:00" ? false : to <= from
        const closeDay = overnight ? DAYS[(DAYS.indexOf(day) + 1) % 7] : day
        return { open_day: day, open_time: from, close_day: closeDay, close_time: to }
      })
    }
    if (!Object.keys(changes).length) return onClose()
    setSaving(true)
    try {
      await request("google", { method: "PUT", body: { companyId, changes } })
      toast.success("Sent to Google. Changes go live once Google approves them.")
      onSaved()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't save the listing.")
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Google listing</DialogTitle>
          <DialogDescription>Google checks every change before it shows on Search and Maps.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="gbp-name">Business name</Label>
            <Input id="gbp-name" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="gbp-description">Description</Label>
            <Textarea id="gbp-description" rows={3} maxLength={750} value={description} onChange={(event) => setDescription(event.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="gbp-phone">Phone</Label>
            <Input id="gbp-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="gbp-website">Website</Label>
            <Input id="gbp-website" type="url" value={website} onChange={(event) => setWebsite(event.target.value)} />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Opening hours</legend>
            {splitHours && <p className="text-xs text-muted-foreground">Some days have split hours. Changing hours here saves one range per day.</p>}
            {WEEK.map((day) => (
              <div key={day} className="grid grid-cols-[5.5rem_auto_1fr] items-center gap-3">
                <Label htmlFor={`gbp-${day}`}>{dayLabel(day)}</Label>
                <Switch id={`gbp-${day}`} checked={week[day].open} onCheckedChange={(open) => setDay(day, { open })} />
                {week[day].open ? (
                  <div className="flex items-center gap-2">
                    <Input type="time" aria-label={`${dayLabel(day)} opens`} value={week[day].from} onChange={(event) => setDay(day, { from: event.target.value })} />
                    <Input type="time" aria-label={`${dayLabel(day)} closes`} value={week[day].to === "24:00" ? "23:59" : week[day].to} onChange={(event) => setDay(day, { to: event.target.value })} />
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">Closed</span>
                )}
              </div>
            ))}
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" />}Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
