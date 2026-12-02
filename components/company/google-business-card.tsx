"use client"

import Link from "next/link"
import { useCallback, useEffect, useRef, useState, type ComponentType, type FormEvent, type ReactNode } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, Building2, ChevronRight, Clock, ExternalLink, FileText, Globe, Link2, Linkedin, Loader2, MapPin, MessageCircle, Navigation, Pencil, Phone, Shapes, Star, Store, Tags, Users } from "lucide-react"
import { toast } from "sonner"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { GoogleBusinessLogo } from "@/components/company/google-business-logo"
import { Badge } from "@/components/ui/badge"
import { CompanyLinks } from "@/components/company/company-links"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { INDUSTRIES } from "@/lib/industries"
import { COMPANY_SIZES, type CompanyLink } from "@/lib/organizations"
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

/** The company's own details, saved in the app. They come first; Google fills what's missing. */
/** The company's details as the listing reads them. */
export function companyAbout(company: Omit<CompanyAbout, "name"> & { name: string }): CompanyAbout {
  const { name, description, industry, location, address, phone, website, linkedIn, companySize, tags, links } = company
  return { name, description, industry, location, address, phone, website, linkedIn, companySize, tags, links }
}

export type CompanyAbout = {
  name: string
  description?: string
  industry?: string
  location?: string
  address?: string
  phone?: string
  website?: string
  linkedIn?: string
  companySize?: string
  tags?: string[]
  links?: CompanyLink[]
}
export type AboutPatch = Partial<Omit<CompanyAbout, "name">> & { name?: string }

const isWhatsApp = (link: CompanyLink) => /wa\.me|whatsapp/i.test(`${link.url} ${link.label}`)
const href = (url: string) => (/^(https?:|mailto:|tel:)/i.test(url) ? url : `https://${url}`)

/**
 * `links` are the company's own pages (Sites, Brand Kit), shown first in the pill row.
 * `onSaveAbout` saves the company's details in the app; without it the details are read only.
 * `promo` sits at the end of the Overview tab.
 */
export function GoogleBusinessCard({ companyId, about, links = [], onSaveAbout, promo }: { companyId: string; about: CompanyAbout; links?: ListingLink[]; onSaveAbout?: (patch: AboutPatch) => Promise<void>; promo?: ReactNode }) {
  const companyName = about.name
  const request = useSocialRequest()
  const [info, setInfo] = useState<GoogleBusinessInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [connecting, setConnecting] = useState(false)
  const [editing, setEditing] = useState(false)
  const pathname = usePathname() ?? "/"
  const router = useRouter()
  const searchParams = useSearchParams()
  const connection = searchParams.get("connection") || ""
  const pillsRef = useRef<HTMLDivElement>(null)
  const [pinned, setPinned] = useState(false)

  // Once the pill row scrolls off the top, it pins to the bottom of the screen, as on Google Maps.
  useEffect(() => {
    const row = pillsRef.current
    if (!row || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(([entry]) => setPinned(!entry.isIntersecting && entry.boundingClientRect.top < 0))
    observer.observe(row)
    return () => observer.disconnect()
  }, [connection])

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
    params.delete("social_reason")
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
  // Said once, and only when the pill alone can't explain it.
  const notice = !configured
    ? "Your agency needs to add its SocialAPI key in Agency settings before Google Business can connect."
    : reconnect ? "Google needs you to connect this listing again." : ""
  const status = profile ? openNow(profile) : null
  const copyReviewLink = () => profile && navigator.clipboard?.writeText(profile.reviewUri).then(() => toast.success("Review link copied.")).catch(() => {})
  const tabEmpty = (what: string) => loading ? <TabSkeleton /> : <Empty>{`No ${what} yet.`}</Empty>
  const canEditGoogle = Boolean(profile && info?.canEdit)
  const canEdit = Boolean(onSaveAbout) || canEditGoogle
  const phone = about.phone || profile?.phone || ""

  const pills = (
    <>
      {links.map(({ label, href, icon: Icon }, index) => (
        <Button key={label} size="lg" variant={index === 0 ? "default" : "outline"} className="shrink-0" asChild>
          <Link href={href}><Icon /> {label}</Link>
        </Button>
      ))}
      {profile ? (
        <>
          {profile.mapsUri && (
            <Button size="lg" variant="outline" className="shrink-0" asChild>
              <a href={profile.mapsUri} target="_blank" rel="noreferrer"><ExternalLink /> View on Google</a>
            </Button>
          )}
          {profile.reviewUri && <Button size="lg" variant="outline" className="shrink-0" onClick={copyReviewLink}><Link2 /> Review link</Button>}
        </>
      ) : loading ? (
        [28, 32].map((width) => <Skeleton key={width} className="h-10 shrink-0 rounded-full" style={{ width: `${width * 4}px` }} aria-hidden="true" />)
      ) : (
        <Button size="lg" variant="outline" className="shrink-0" onClick={() => void connect()} disabled={connecting || !configured}>
          {connecting ? <Loader2 className="animate-spin" /> : <GoogleBusinessLogo className="size-5" />}
          My Business
        </Button>
      )}
      {phone && (
        <Button size="lg" variant="outline" className="shrink-0" asChild>
          <a href={`tel:${phone.replace(/\s+/g, "")}`}><Phone /> Call</a>
        </Button>
      )}
    </>
  )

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
            {notice && <p className="text-sm text-muted-foreground">{notice}</p>}
          </>
        )}
      </div>

      {/* Action pills, as on Google Maps: swipe sideways on a phone. */}
      <div ref={pillsRef} className="scrollbar-none -mx-3 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0">{pills}</div>
      {pinned && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
          <div className="scrollbar-none mx-auto flex max-w-5xl gap-2 overflow-x-auto px-3">{pills}</div>
        </div>
      )}

          {profile ? (
            profile.photos.length > 0 && (
              <div className="scrollbar-none -mx-3 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0">
                {profile.photos.slice(0, 6).map((photo, index) => (
                  <img key={photo.id || photo.url} src={photo.url} alt={photo.category ? photo.category.toLowerCase() : ""} className={index === 0 ? "h-48 w-64 shrink-0 rounded-xl object-cover" : "h-48 w-36 shrink-0 rounded-xl object-cover"} />
                ))}
              </div>
            )
          ) : loading && (
            <div className="flex gap-2 overflow-hidden" aria-hidden="true">
              {["w-64", "w-36", "w-36"].map((width, index) => <Skeleton key={index} className={`h-48 ${width} shrink-0 rounded-xl`} />)}
            </div>
          )}

          <Tabs defaultValue="overview" className="gap-0">
            <TabsList className={TAB_LIST}>
              <TabsTrigger value="overview" className={TAB}>Overview</TabsTrigger>
              <TabsTrigger value="services" className={TAB}>Services</TabsTrigger>
              <TabsTrigger value="reviews" className={TAB}>Reviews</TabsTrigger>
              <TabsTrigger value="photos" className={TAB}>Photos</TabsTrigger>
              <TabsTrigger value="updates" className={TAB}>Updates</TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="pt-4"><Overview about={about} profile={profile} loading={loading} onEdit={canEdit ? () => setEditing(true) : undefined} promo={promo} /></TabsContent>
            <TabsContent value="services" className="pt-4"><Services about={about} profile={profile} /></TabsContent>
            <TabsContent value="reviews" className="pt-4">{profile ? <Reviews profile={profile} /> : tabEmpty("reviews")}</TabsContent>
            <TabsContent value="photos" className="pt-4">{profile ? <Photos profile={profile} /> : tabEmpty("photos")}</TabsContent>
            <TabsContent value="updates" className="pt-4">{profile ? <Updates profile={profile} /> : tabEmpty("posts")}</TabsContent>
          </Tabs>

      {editing && <EditListing companyId={companyId} about={about} profile={canEditGoogle ? profile : null} onSaveAbout={onSaveAbout} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); void load() }} />}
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

const plainUrl = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "")

/** The company's details first, Google's where the app has none, laid out like the About block on Google Maps. */
function Overview({ about, profile, loading, onEdit, promo }: { about: CompanyAbout; profile: GoogleBusinessProfile | null; loading: boolean; onEdit?: () => void; promo?: ReactNode }) {
  const description = about.description || profile?.description || ""
  const website = about.website || profile?.website || ""
  const phone = about.phone || profile?.phone || ""
  const links = about.links ?? []
  // Every detail saved on the company, in the order Google Maps lists them.
  const rows = [
    { key: "address", icon: MapPin, value: about.address || profile?.address || "", href: profile?.mapsUri || "" },
    { key: "location", icon: Navigation, value: about.location && about.location !== about.address ? about.location : "", href: "" },
    { key: "phone", icon: Phone, value: phone, href: phone ? `tel:${phone.replace(/\s+/g, "")}` : "" },
    { key: "website", icon: Globe, value: plainUrl(website), href: website ? href(website) : "" },
    ...links.map((link) => ({ key: link.id, icon: isWhatsApp(link) ? MessageCircle : Link2, value: isWhatsApp(link) ? "WhatsApp" : link.label || plainUrl(link.url), href: href(link.url) })),
    { key: "linkedin", icon: Linkedin, value: about.linkedIn ? "LinkedIn" : "", href: about.linkedIn ? href(about.linkedIn) : "" },
    { key: "industry", icon: Building2, value: about.industry || "", href: "" },
    { key: "size", icon: Users, value: about.companySize ? `${about.companySize} employees` : "", href: "" },
  ].filter((row) => row.value)
  return (
    <div className="flex flex-col gap-6 text-sm">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">About</h3>
          {onEdit && <Button variant="ghost" size="sm" className="text-primary" onClick={onEdit}><Pencil /> Edit</Button>}
        </div>
        {description && <p className="leading-relaxed text-muted-foreground">{description}</p>}
        {rows.length > 0 && (
          <div className="flex flex-col gap-0.5 overflow-hidden rounded-2xl">
            {rows.map(({ key, icon: Icon, value, href: target }) => {
              const body = <><Icon className="size-5 shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">{value}</span></>
              return target ? (
                <a key={key} href={target} target={target.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="flex items-center gap-4 bg-muted px-4 py-3.5 transition-colors hover:bg-accent">{body}</a>
              ) : (
                <div key={key} className="flex items-center gap-4 bg-muted px-4 py-3.5">{body}</div>
              )
            })}
          </div>
        )}
        {profile && profile.hours.length > 0 && (
          <div className="flex items-start gap-4 rounded-2xl bg-muted px-4 py-3.5">
            <Clock className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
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
        {loading && !rows.length && <TabSkeleton />}
        {!loading && !description && !rows.length && <Empty>No details yet.</Empty>}
      </div>
      {promo}
    </div>
  )
}

/** The company's industry as the heading and its tags as the services, from the app. */
function Services({ about, profile }: { about: CompanyAbout; profile: GoogleBusinessProfile | null }) {
  const heading = about.industry || profile?.category || ""
  const items = about.tags ?? []
  if (!heading && !items.length) return <Empty>No services yet.</Empty>
  return (
    <div className="flex flex-col gap-2">
      {heading && <h3 className="text-xl font-semibold">{heading}</h3>}
      {items.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border">
          {items.map((item) => <li key={item} className="py-4 text-base">{item}</li>)}
        </ul>
      ) : <Empty>No services yet.</Empty>}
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

type Field = "name" | "industry" | "location" | "address" | "hours" | "phone" | "website" | "linkedIn" | "companySize" | "description" | "tags" | "links"
type TextField = Exclude<Field, "hours" | "tags" | "links">

/**
 * "Edit", laid out like Google's edit sheet: a list of details, each opening on its own.
 * Saves to the company in the app, and to Google too when the listing is connected.
 */
function EditListing({ companyId, about, profile, onSaveAbout, onClose, onSaved }: { companyId: string; about: CompanyAbout; profile: GoogleBusinessProfile | null; onSaveAbout?: (patch: AboutPatch) => Promise<void>; onClose: () => void; onSaved: () => void }) {
  const request = useSocialRequest()
  const [field, setField] = useState<Field | null>(null)
  const [value, setValue] = useState("")
  const [week, setWeek] = useState(() => toWeek(profile?.hours ?? []))
  const [saving, setSaving] = useState(false)
  const splitHours = Boolean(profile) && WEEK.some((day) => profile!.hours.filter((period) => period.open_day === day).length > 1)

  const [links, setLinks] = useState<CompanyLink[]>(about.links ?? [])
  const current: Record<TextField, string> = {
    name: about.name || profile?.name || "",
    industry: about.industry || "",
    location: about.location || "",
    address: about.address || profile?.address || "",
    phone: about.phone || profile?.phone || "",
    website: about.website || profile?.website || "",
    linkedIn: about.linkedIn || "",
    companySize: about.companySize || "",
    description: about.description || profile?.description || "",
  }
  const tagText = (about.tags ?? []).join(", ")
  const status = profile ? openNow(profile) : null
  const rows: { key: Field; icon: ComponentType<{ className?: string }>; label: string; value: string; app: boolean; google: boolean }[] = [
    { key: "name", icon: Store, label: "Business name", value: current.name, app: true, google: true },
    { key: "industry", icon: Shapes, label: "Industry", value: current.industry, app: true, google: false },
    { key: "address", icon: MapPin, label: "Address", value: current.address, app: true, google: false },
    { key: "location", icon: Navigation, label: "Location", value: current.location, app: true, google: false },
    { key: "hours", icon: Clock, label: "Hours", value: status ? `${status.open ? "Open" : "Closed"}${status.text !== "Closed" ? ` · ${status.text}` : ""}` : "", app: false, google: true },
    { key: "phone", icon: Phone, label: "Phone", value: current.phone, app: true, google: true },
    { key: "website", icon: Globe, label: "Website", value: current.website, app: true, google: true },
    { key: "linkedIn", icon: Linkedin, label: "LinkedIn", value: current.linkedIn, app: true, google: false },
    { key: "links", icon: Link2, label: "Links", value: links.length ? links.map((link) => (isWhatsApp(link) ? "WhatsApp" : link.label)).join(", ") : "", app: true, google: false },
    { key: "companySize", icon: Users, label: "Company size", value: current.companySize ? `${current.companySize} employees` : "", app: true, google: false },
    { key: "description", icon: FileText, label: "Description", value: current.description, app: true, google: true },
    { key: "tags", icon: Tags, label: "Services", value: tagText, app: true, google: false },
  ]
  // A row shows when something can save it: the app for company details, Google for hours.
  const visible = rows.filter((row) => (row.app && onSaveAbout) || (row.google && profile))
  const active = rows.find((row) => row.key === field)

  function open(key: Field) {
    setField(key)
    if (key === "tags") setValue(tagText)
    else if (key !== "hours" && key !== "links") setValue(current[key])
  }

  function setDay(day: string, change: Partial<DayHours>) {
    setWeek((now) => ({ ...now, [day]: { ...now[day], ...change } }))
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!active) return
    setSaving(true)
    try {
      if (active.key === "hours") {
        const hours = WEEK.filter((day) => week[day].open).map((day) => {
          const { from, to } = week[day]
          const overnight = to === "24:00" ? false : to <= from
          return { open_day: day, open_time: from, close_day: overnight ? DAYS[(DAYS.indexOf(day) + 1) % 7] : day, close_time: to }
        })
        await request("google", { method: "PUT", body: { companyId, changes: { hours } } })
        toast.success("Sent to Google. Hours change once Google approves them.")
      } else if (active.key === "tags") {
        const tags = [...new Set(value.split(",").map((tag) => tag.trim()).filter(Boolean))]
        if (tags.join(", ") !== tagText && onSaveAbout) await onSaveAbout({ tags })
        toast.success("Saved.")
      } else if (active.key !== "links") {
        const next = value.trim()
        if (active.key === "name" && !next) throw new Error("Add the business name.")
        if (next !== current[active.key]) {
          if (onSaveAbout) await onSaveAbout({ [active.key]: next })
          // The app is the source; Google gets the same change when it has the field.
          if (profile && active.google) {
            await request("google", { method: "PUT", body: { companyId, changes: { [active.key]: next } } }).catch(() => {
              toast.error("Saved here, but Google didn't take the change.")
            })
          }
          toast.success("Saved.")
        }
      }
      setField(null)
      onSaved()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't save.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {active && <Button type="button" variant="ghost" size="icon" className="-ml-2 size-8" onClick={() => setField(null)} aria-label="Back"><ArrowLeft /></Button>}
            {active ? active.label : "Edit"}
          </DialogTitle>
          <DialogDescription className="sr-only">{active ? `Change the ${active.label.toLowerCase()}.` : "Pick a detail to change."}</DialogDescription>
        </DialogHeader>

        {!active ? (
          <div className="flex flex-col gap-0.5 overflow-hidden rounded-2xl">
            {visible.map(({ key, icon: Icon, label, value: shown }) => (
              <button key={key} type="button" onClick={() => open(key)} className="flex items-center gap-4 bg-muted px-4 py-3.5 text-left text-sm transition-colors hover:bg-accent">
                <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
                <span className={shown ? "min-w-0 flex-1 truncate" : "min-w-0 flex-1 truncate text-muted-foreground"}>{shown || `Add ${label.toLowerCase()}`}</span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : active.key === "links" ? (
          // Links save as they're added or removed, so this view has its own form.
          <div className="flex flex-col gap-4">
            <CompanyLinks links={links} onSave={onSaveAbout ? async (next) => { await onSaveAbout({ links: next }); setLinks(next); onSaved() } : undefined} />
            <DialogFooter><Button type="button" variant="outline" onClick={() => setField(null)}>Back</Button></DialogFooter>
          </div>
        ) : (
          <form onSubmit={save} className="flex flex-col gap-4">
            {active.key === "hours" ? (
              <fieldset className="flex flex-col gap-2">
                <legend className="sr-only">Opening hours</legend>
                {splitHours && <p className="text-xs text-muted-foreground">Some days have split hours. Saving keeps one range per day.</p>}
                {WEEK.map((day) => (
                  <div key={day} className="grid grid-cols-[5.5rem_auto_1fr] items-center gap-3">
                    <Label htmlFor={`gbp-${day}`}>{dayLabel(day)}</Label>
                    <Switch id={`gbp-${day}`} checked={week[day].open} onCheckedChange={(isOpen) => setDay(day, { open: isOpen })} />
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
            ) : active.key === "industry" || active.key === "companySize" ? (
              <Select value={value || undefined} onValueChange={setValue}>
                <SelectTrigger aria-label={active.label} className="w-full"><SelectValue placeholder={`Pick ${active.label.toLowerCase()}`} /></SelectTrigger>
                <SelectContent>
                  {(active.key === "industry" ? INDUSTRIES : COMPANY_SIZES).map((option) => (
                    <SelectItem key={option} value={option}>{active.key === "companySize" ? `${option} employees` : option}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : active.key === "tags" ? (
              <div className="flex flex-col gap-2">
                <Input aria-label={active.label} value={value} onChange={(event) => setValue(event.target.value)} placeholder="Legal advice, Real estate" autoFocus />
                <p className="text-xs text-muted-foreground">Separate services with commas.</p>
              </div>
            ) : active.key === "description" ? (
              <Textarea aria-label={active.label} rows={5} maxLength={750} value={value} onChange={(event) => setValue(event.target.value)} autoFocus />
            ) : (
              <Input aria-label={active.label} type={active.key === "phone" ? "tel" : active.key === "website" || active.key === "linkedIn" ? "url" : "text"} value={value} onChange={(event) => setValue(event.target.value)} autoFocus />
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setField(null)}>Back</Button>
              <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" />}Save</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
