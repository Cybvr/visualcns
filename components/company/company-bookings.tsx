"use client"

import { useCallback, useContext, useEffect, useState, type FormEvent } from "react"
import { CalendarDays, MapPin, Plus } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { MobileDataCard } from "@/components/dashboard/mobile-data-card"
import { SectionBody, SectionCardsContext, SectionHeader } from "@/components/dashboard/section-header"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { bookingTime, type CalendarBooking } from "@/lib/calendar-bookings"

function readableDate(booking: CalendarBooking) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: booking.timeZone,
  }).format(new Date(booking.startsAt))
}

type Draft = { title: string; startsAt: string; durationMinutes: string; location: string; meetingUrl: string }

function newDraft(): Draft {
  const start = new Date(Date.now() + 24 * 60 * 60_000)
  start.setHours(9, 0, 0, 0)
  const local = new Date(start.getTime() - start.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
  return { title: "", startsAt: local, durationMinutes: "60", location: "", meetingUrl: "" }
}

/** A company's own bookings. Members create and cancel them; each goes on the company's Google Calendar when it's connected. */
export function CompanyBookings({ companyId, canCancel = false }: { companyId: string; canCancel?: boolean }) {
  const { user } = useAuth()
  const [bookings, setBookings] = useState<CalendarBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [cancelTarget, setCancelTarget] = useState<CalendarBooking | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  async function createBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !draft || saving) return
    setSaving(true)
    try {
      const token = await user.getIdToken()
      const response = await fetch("/api/calendar/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          companyId,
          startsAt: new Date(draft.startsAt).toISOString(),
          durationMinutes: Number(draft.durationMinutes),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Lagos",
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "The booking couldn’t be saved.")
      setBookings((current) => [...current, result.booking].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)))
      setDraft(null)
      if (result.warning) toast.warning(result.warning)
      else toast.success("Booking created")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The booking couldn’t be saved.")
    } finally {
      setSaving(false)
    }
  }

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return }
    try {
      const token = await user.getIdToken()
      const response = await fetch(`/api/calendar/bookings?companyId=${encodeURIComponent(companyId)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Bookings couldn’t be loaded.")
      const upcoming = (Array.isArray(result.bookings) ? result.bookings : [])
        .filter((booking: CalendarBooking) => booking.status === "scheduled" && Date.parse(booking.startsAt) > Date.now())
      setBookings(upcoming)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Bookings couldn’t be loaded.")
    } finally {
      setLoading(false)
    }
  }, [companyId, user])

  useEffect(() => { void load() }, [load])

  async function cancelBooking() {
    if (!user || !cancelTarget || cancelling) return
    setCancelling(true)
    try {
      const token = await user.getIdToken()
      const response = await fetch("/api/calendar/bookings", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ id: cancelTarget.id, status: "cancelled" }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "The booking couldn’t be cancelled.")
      setBookings((current) => current.filter((booking) => booking.id !== cancelTarget.id))
      toast.success("Booking cancelled")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The booking couldn’t be cancelled.")
    } finally {
      setCancelling(false)
      setCancelTarget(null)
    }
  }

  const cards = useContext(SectionCardsContext)
  if (!loading && bookings.length === 0 && !canCancel) return null
  const newButton = canCancel ? <Button size="sm" variant="secondary" onClick={() => setDraft(newDraft())}><Plus className="size-4" />New booking</Button> : null

  return (
    <section className={cards ? undefined : "mb-8 rounded-lg border border-border bg-card p-4 sm:p-5"}>
      {cards ? <div className="flex items-center justify-between gap-3"><SectionHeader title="Upcoming bookings" />{newButton}</div> : (
        <div className="mb-3 flex items-center gap-2">
          <CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />
          <h2 className="flex-1 font-semibold">Upcoming bookings</h2>
          {newButton}
        </div>
      )}
      <SectionBody>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading bookings…</p>
      ) : bookings.length === 0 ? (
        <p className="text-sm text-muted-foreground">No upcoming bookings.</p>
      ) : (
        <div className="space-y-2">
          {bookings.map((booking) => (
            <MobileDataCard
              key={booking.id}
              surface="muted"
              icon={<CalendarDays className="size-5 text-muted-foreground" aria-hidden="true" />}
              title={booking.title}
              subtitle={`${readableDate(booking)} · ${bookingTime(booking)} · ${booking.durationMinutes} min${booking.projectName ? ` · ${booking.projectName}` : ""}`}
              description={booking.location ? <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{booking.location}</span> : undefined}
              menuLabel={`Actions for ${booking.title}`}
              actions={{
                noun: "booking",
                name: booking.title,
                extra: booking.meetingUrl || canCancel ? <>
                  {booking.meetingUrl && <DropdownMenuItem asChild><a href={booking.meetingUrl} target="_blank" rel="noreferrer">Join meeting</a></DropdownMenuItem>}
                  {canCancel && <DropdownMenuItem onSelect={() => setCancelTarget(booking)}>Cancel booking</DropdownMenuItem>}
                </> : undefined,
              }}
            />
          ))}
        </div>
      )}
      </SectionBody>
      <Dialog open={draft !== null} onOpenChange={(open) => !open && !saving && setDraft(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New booking</DialogTitle>
            <DialogDescription>It goes on your Google Calendar when Calendar is connected in Plugins.</DialogDescription>
          </DialogHeader>
          {draft && (
            <form onSubmit={createBooking} className="space-y-4">
              <div className="space-y-1.5"><Label htmlFor="new-booking-title">Title</Label><Input id="new-booking-title" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} required maxLength={140} /></div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5"><Label htmlFor="new-booking-start">Date and time</Label><Input id="new-booking-start" type="datetime-local" value={draft.startsAt} onChange={(event) => setDraft({ ...draft, startsAt: event.target.value })} required /></div>
                <div className="space-y-1.5"><Label htmlFor="new-booking-duration">Duration</Label><Select value={draft.durationMinutes} onValueChange={(durationMinutes) => setDraft({ ...draft, durationMinutes })}><SelectTrigger id="new-booking-duration"><SelectValue /></SelectTrigger><SelectContent>{[15, 30, 45, 60, 90, 120, 180, 240, 480].map((minutes) => <SelectItem key={minutes} value={String(minutes)}>{minutes < 60 ? `${minutes} minutes` : `${minutes / 60} hour${minutes === 60 ? "" : "s"}`}</SelectItem>)}</SelectContent></Select></div>
              </div>
              <div className="space-y-1.5"><Label htmlFor="new-booking-location">Location</Label><Input id="new-booking-location" value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} maxLength={200} placeholder="Office or address" /></div>
              <div className="space-y-1.5"><Label htmlFor="new-booking-link">Meeting link</Label><Input id="new-booking-link" type="url" value={draft.meetingUrl} onChange={(event) => setDraft({ ...draft, meetingUrl: event.target.value })} placeholder="Leave blank for a Google Meet link" /></div>
              <DialogFooter>
                <Button type="button" variant="outline" disabled={saving} onClick={() => setDraft(null)}>Cancel</Button>
                <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Create booking"}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog open={cancelTarget !== null} onOpenChange={(open) => !open && !cancelling && setCancelTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
            <AlertDialogDescription>{cancelTarget?.title} will be cancelled for your company.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelling}>Keep booking</AlertDialogCancel>
            <AlertDialogAction disabled={cancelling} onClick={(event) => { event.preventDefault(); void cancelBooking() }}>{cancelling ? "Cancelling…" : "Cancel booking"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
