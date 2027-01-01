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
import { addCustomer, EMPTY_CUSTOMER, watchCustomers, type Customer } from "@/lib/customers"

function readableDate(booking: CalendarBooking) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: booking.timeZone,
  }).format(new Date(booking.startsAt))
}

const NEW_CUSTOMER = "new"

type Draft = { customerId: string; customerName: string; customerEmail: string; customerPhone: string; title: string; startsAt: string; durationMinutes: string; location: string; meetingUrl: string }

function newDraft(): Draft {
  const start = new Date(Date.now() + 24 * 60 * 60_000)
  start.setHours(9, 0, 0, 0)
  const local = new Date(start.getTime() - start.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
  return { customerId: "", customerName: "", customerEmail: "", customerPhone: "", title: "", startsAt: local, durationMinutes: "60", location: "", meetingUrl: "" }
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
  const [customers, setCustomers] = useState<Customer[]>([])
  const creating = draft !== null

  useEffect(() => {
    if (!creating) return
    return watchCustomers(companyId, setCustomers, (error) => {
      console.error("Couldn't load customers", error)
      toast.error("Your customers couldn’t be loaded.")
    })
  }, [companyId, creating])

  async function createBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !draft || saving) return
    if (!draft.customerId) { toast.error("Choose a customer."); return }
    setSaving(true)
    try {
      let customerId = draft.customerId
      if (customerId === NEW_CUSTOMER) {
        if (!draft.customerName.trim()) throw new Error("Add the customer’s name.")
        customerId = await addCustomer({ companyId, uid: user.uid }, { ...EMPTY_CUSTOMER, name: draft.customerName, email: draft.customerEmail, phone: draft.customerPhone, source: "Booking" })
        // If the booking fails, trying again uses this customer instead of adding another.
        setDraft((current) => current && { ...current, customerId })
      }
      const token = await user.getIdToken()
      const response = await fetch("/api/calendar/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title,
          location: draft.location,
          meetingUrl: draft.meetingUrl,
          customerId,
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
          <h2 className="flex-1">Upcoming bookings</h2>
          {newButton}
        </div>
      )}
      <SectionBody>
      {loading ? (
        <p className="text-muted-foreground">Loading bookings…</p>
      ) : bookings.length === 0 ? (
        <p className="text-muted-foreground">No upcoming bookings.</p>
      ) : (
        <div className="space-y-2">
          {bookings.map((booking) => (
            <MobileDataCard
              key={booking.id}
              surface="muted"
              icon={<CalendarDays className="size-5 text-muted-foreground" aria-hidden="true" />}
              title={booking.title}
              subtitle={`${booking.customerName ? `${booking.customerName} · ` : ""}${readableDate(booking)} · ${bookingTime(booking)} · ${booking.durationMinutes} min${booking.projectName ? ` · ${booking.projectName}` : ""}`}
              description={booking.location ? <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{booking.location}</span> : undefined}
              menuLabel={`Actions for ${booking.title}`}
              actions={{
                noun: "booking",
                name: booking.title,
                extra: booking.meetingUrl || booking.customerPhone || booking.customerEmail || canCancel ? <>
                  {booking.customerPhone && <DropdownMenuItem asChild><a href={`tel:${booking.customerPhone.replace(/[^+\d]/g, "")}`}>Call customer</a></DropdownMenuItem>}
                  {booking.customerEmail && <DropdownMenuItem asChild><a href={`mailto:${booking.customerEmail}`}>Email customer</a></DropdownMenuItem>}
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
              <div className="space-y-1.5">
                <Label htmlFor="new-booking-customer">Customer</Label>
                <Select value={draft.customerId} onValueChange={(customerId) => setDraft({ ...draft, customerId })}>
                  <SelectTrigger id="new-booking-customer"><SelectValue placeholder="Choose a customer" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NEW_CUSTOMER}>New customer</SelectItem>
                    {[...customers].sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email)).map((customer) => <SelectItem key={customer.id} value={customer.id}>{customer.name || customer.email || customer.phone || "Customer"}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {draft.customerId === NEW_CUSTOMER && <>
                <div className="space-y-1.5"><Label htmlFor="new-booking-customer-name">Customer name</Label><Input id="new-booking-customer-name" value={draft.customerName} onChange={(event) => setDraft({ ...draft, customerName: event.target.value })} required maxLength={200} /></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5"><Label htmlFor="new-booking-customer-phone">Phone</Label><Input id="new-booking-customer-phone" type="tel" value={draft.customerPhone} onChange={(event) => setDraft({ ...draft, customerPhone: event.target.value })} maxLength={50} /></div>
                  <div className="space-y-1.5"><Label htmlFor="new-booking-customer-email">Email</Label><Input id="new-booking-customer-email" type="email" value={draft.customerEmail} onChange={(event) => setDraft({ ...draft, customerEmail: event.target.value })} maxLength={200} /></div>
                </div>
              </>}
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
