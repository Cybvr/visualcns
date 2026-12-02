"use client"

import Link from "next/link"
import { useCallback, useEffect, useState, type ComponentType, type FormEvent } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Clock, ExternalLink, Globe, Link2, Loader2, MapPin, Pencil, Phone, Star } from "lucide-react"
import { toast } from "sonner"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
export type ListingLink = { label: string; href: string; icon: ComponentType<{ className?: string }> }

/** `links` are the company's own pages (Sites, Brand Kit), shown first in the pill row. */
export function GoogleBusinessCard({ companyId, companyName = "", links = [] }: { companyId: string; companyName?: string; links?: ListingLink[] }) {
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

  if (connection) {
    return <ChooseLocation companyId={companyId} connection={connection} onDone={() => { clearConnection(); void load() }} />
  }

  // The layout always shows. Only what comes from Google waits: placeholders while
  // loading, a note on what will appear here until the listing is connected.
  const profile = !loading ? info?.profile ?? null : null
  const configured = Boolean(info?.configured)
  const reconnect = Boolean(info?.accountId) && (info?.status === "disconnected" || !info?.profile)
  const notice = !configured
    ? "Your agency needs to add its SocialAPI key in Agency settings before Google Business can connect."
    : reconnect ? "Google needs you to connect this listing again." : "Connect your Google Business Profile to see and edit your listing here."
  const status = profile ? openNow(profile) : null
  const copyReviewLink = () => profile && navigator.clipboard?.writeText(profile.reviewUri).then(() => toast.success("Review link copied.")).catch(() => {})
  const tabEmpty = (what: string) => loading ? <TabSkeleton /> : <Empty>{`Connect Google Business to see your ${what} here.`}</Empty>

  return (
    <section aria-label="Google Business" aria-busy={loading} className="flex flex-col gap-4">
      {/* The listing's name and status sit on the page, as on Google Maps; the rest is in the card. */}
      <div className="flex flex-col gap-1">
        {profile ? (
          <>
            <h2 className="text-2xl font-semibold leading-tight">{profile.name}</h2>
            <div className="flex flex-col gap-1 text-sm text-muted-foreground">
              {profile.rating !== null && (
                <div className="flex items-center gap-1.5">
                  <span>{profile.rating.toFixed(1)}</span>
                  <Stars rating={profile.rating} />
                  {profile.reviewCount !== null && <span>({profile.reviewCount})</span>}
                </div>
              )}
              {profile.category && <p>{profile.category}</p>}
              {status && (
                <p>
                  <span className={status.open ? "font-medium text-green-600 dark:text-green-500" : "font-medium text-red-600 dark:text-red-500"}>{status.open ? "Open" : "Closed"}</span>
                  {status.text !== "Closed" && <> · {status.text}</>}
                </p>
              )}
              {profile.pendingEdits && <Badge variant="secondary" className="mt-1">Edits waiting for Google</Badge>}
            </div>
          </>
        ) : loading ? (
          <div className="flex flex-col gap-2" aria-hidden="true">
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-36" />
          </div>
        ) : (
          <>
            <h2 className="text-2xl font-semibold leading-tight">{companyName || "Google Business"}</h2>
            <p className="text-sm text-muted-foreground">{notice}</p>
          </>
        )}
      </div>

          {/* Action pills, as on Google Maps: swipe sideways on a phone. */}
          <div className="scrollbar-none -mx-3 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0">
            {links.map(({ label, href, icon: Icon }, index) => (
              <Button key={label} size="lg" variant={index === 0 ? "default" : "outline"} className="shrink-0" asChild>
                <Link href={href}><Icon /> {label}</Link>
              </Button>
            ))}
            {profile ? (
              <>
                {info?.canEdit && <Button size="lg" variant="outline" className="shrink-0" onClick={() => setEditing(true)}><Pencil /> Edit</Button>}
                {profile.mapsUri && (
                  <Button size="lg" variant="outline" className="shrink-0" asChild>
                    <a href={profile.mapsUri} target="_blank" rel="noreferrer"><ExternalLink /> View on Google</a>
                  </Button>
                )}
                {profile.reviewUri && <Button size="lg" variant="outline" className="shrink-0" onClick={copyReviewLink}><Link2 /> Review link</Button>}
                {profile.phone && (
                  <Button size="lg" variant="outline" className="shrink-0" asChild>
                    <a href={`tel:${profile.phone.replace(/\s+/g, "")}`}><Phone /> Call</a>
                  </Button>
                )}
              </>
            ) : loading ? (
              [28, 32, 24].map((width) => <Skeleton key={width} className="h-10 shrink-0 rounded-full" style={{ width: `${width * 4}px` }} aria-hidden="true" />)
            ) : (
              <Button size="lg" variant="outline" className="shrink-0" onClick={() => void connect()} disabled={connecting || !configured}>
                {connecting && <Loader2 className="animate-spin" />}
                {reconnect ? "Connect again" : "Connect Google Business"}
              </Button>
            )}
          </div>

          {profile ? (
            profile.photos.length > 0 && (
              <div className="scrollbar-none -mx-3 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0">
                {profile.photos.slice(0, 6).map((photo, index) => (
                  <img key={photo.id || photo.url} src={photo.url} alt={photo.category ? photo.category.toLowerCase() : ""} className={index === 0 ? "h-48 w-64 shrink-0 rounded-xl object-cover" : "h-48 w-36 shrink-0 rounded-xl object-cover"} />
                ))}
              </div>
            )
          ) : (
            <div className="flex gap-2 overflow-hidden" aria-hidden="true">
              {["w-64", "w-36", "w-36"].map((width, index) => (
                <div key={index} className={loading ? `h-48 ${width} shrink-0 animate-pulse rounded-xl bg-accent` : `h-48 ${width} shrink-0 rounded-xl bg-muted`} />
              ))}
            </div>
          )}

          <Tabs defaultValue="overview" className="gap-0">
            <TabsList className={TAB_LIST}>
              <TabsTrigger value="overview" className={TAB}>Overview</TabsTrigger>
              <TabsTrigger value="reviews" className={TAB}>Reviews</TabsTrigger>
              <TabsTrigger value="photos" className={TAB}>Photos</TabsTrigger>
              <TabsTrigger value="updates" className={TAB}>Updates</TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="pt-4">{profile ? <Overview profile={profile} /> : tabEmpty("address, phone and opening hours")}</TabsContent>
            <TabsContent value="reviews" className="pt-4">{profile ? <Reviews profile={profile} /> : tabEmpty("latest reviews")}</TabsContent>
            <TabsContent value="photos" className="pt-4">{profile ? <Photos profile={profile} /> : tabEmpty("listing photos")}</TabsContent>
            <TabsContent value="updates" className="pt-4">{profile ? <Updates profile={profile} /> : tabEmpty("Google posts")}</TabsContent>
          </Tabs>

      {editing && profile && <EditListing companyId={companyId} profile={profile} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); void load() }} />}
    </section>
  )
}

function TabSkeleton() {
  return (
    <div className="flex flex-col gap-3 py-1" aria-hidden="true">
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  )
}

/* Underlined tabs, as on Google Maps. */
const TAB_LIST = "scrollbar-none h-auto w-full justify-start gap-6 overflow-x-auto rounded-none border-b border-border bg-transparent p-0"
const TAB = "h-auto flex-none rounded-none border-0 border-b-2 border-transparent px-0 pb-2.5 pt-1 text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none dark:data-[state=active]:border-primary dark:data-[state=active]:bg-transparent dark:data-[state=active]:text-primary"

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex text-yellow-500" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={n <= Math.round(rating) ? "size-4 fill-current" : "size-4"} aria-hidden="true" />)}
    </span>
  )
}

const shortDate = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
}

function Empty({ children }: { children: string }) {
  return <p className="py-4 text-sm text-muted-foreground">{children}</p>
}

function Overview({ profile }: { profile: GoogleBusinessProfile }) {
  const rows = [
    { icon: MapPin, value: profile.address },
    { icon: Phone, value: profile.phone },
    { icon: Globe, value: profile.website.replace(/^https?:\/\//, "").replace(/\/$/, "") },
  ].filter((row) => row.value)
  return (
    <div className="flex flex-col gap-4 text-sm">
      {profile.description && <p className="leading-relaxed text-muted-foreground">{profile.description}</p>}
      {rows.map(({ icon: Icon, value }) => (
        <div key={value} className="flex items-start gap-3">
          <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 break-words">{value}</span>
        </div>
      ))}
      {profile.hours.length > 0 && (
        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <dl className="grid flex-1 grid-cols-[6rem_1fr] gap-y-1">
            {WEEK.map((day) => {
              const periods = profile.hours.filter((period) => period.open_day === day)
              return (
                <div key={day} className="contents">
                  <dt className="text-muted-foreground">{dayLabel(day)}</dt>
                  <dd>{periods.length ? periods.map((period) => `${clock(period.open_time || "00:00")} – ${clock(period.close_time || "24:00")}`).join(", ") : "Closed"}</dd>
                </div>
              )
            })}
          </dl>
        </div>
      )}
      {!profile.description && !rows.length && !profile.hours.length && <Empty>No details on this listing yet.</Empty>}
    </div>
  )
}

function Reviews({ profile }: { profile: GoogleBusinessProfile }) {
  if (!profile.reviews.length) return <Empty>No reviews yet.</Empty>
  return (
    <ul className="flex flex-col divide-y divide-border">
      {profile.reviews.map((review) => (
        <li key={review.id} className="flex flex-col gap-2 py-4 first:pt-0">
          <div className="flex items-center gap-3">
            <Avatar className="size-8">
              {review.avatar && <AvatarImage src={review.avatar} alt="" />}
              <AvatarFallback>{review.author.slice(0, 1).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{review.author}</p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Stars rating={review.rating} />
                <span>{shortDate(review.createdAt)}</span>
              </div>
            </div>
          </div>
          {review.text && <p className="text-sm leading-relaxed">{review.text}</p>}
          {review.reply && (
            <div className="rounded-lg bg-muted p-3 text-sm">
              <p className="text-xs font-medium text-muted-foreground">Your reply</p>
              <p className="mt-1 leading-relaxed">{review.reply}</p>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

function Photos({ profile }: { profile: GoogleBusinessProfile }) {
  if (!profile.photos.length) return <Empty>No photos on this listing yet.</Empty>
  return (
    <div className="grid grid-cols-3 gap-2">
      {profile.photos.map((photo) => (
        <img key={photo.id || photo.url} src={photo.url} alt={photo.category ? photo.category.toLowerCase() : ""} className="aspect-square w-full rounded-lg object-cover" />
      ))}
    </div>
  )
}

function Updates({ profile }: { profile: GoogleBusinessProfile }) {
  if (!profile.posts.length) return <Empty>No posts yet. Posts you publish to Google from Posts show here.</Empty>
  return (
    <ul className="flex flex-col divide-y divide-border">
      {profile.posts.map((post) => (
        <li key={post.id} className="flex flex-col gap-2 py-4 first:pt-0">
          {post.image && <img src={post.image} alt="" className="aspect-video w-full rounded-lg object-cover" />}
          <p className="whitespace-pre-line text-sm leading-relaxed">{post.text}</p>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{shortDate(post.publishedAt)}</span>
            {post.url && <a href={post.url} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">View on Google</a>}
          </div>
        </li>
      ))}
    </ul>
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
