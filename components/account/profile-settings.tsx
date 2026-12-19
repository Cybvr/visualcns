"use client"

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { Loader2, LogOut } from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { AccountNav } from "@/components/account/account-nav"
import { uploadToCloudinary } from "@/components/image-dropzone"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { updateUser } from "@/lib/users"
import { cn } from "@/lib/utils"

const CONTACT_FIELDS = [
  { key: "phone", label: "Phone", type: "tel", placeholder: "+234 800 000 0000" },
  { key: "website", label: "Website", type: "url", placeholder: "https://" },
  { key: "linkedIn", label: "LinkedIn", type: "url", placeholder: "linkedin.com/in/" },
  { key: "instagram", label: "Instagram", type: "text", placeholder: "@handle" },
  { key: "x", label: "X", type: "text", placeholder: "@handle" },
] as const

type ContactKey = (typeof CONTACT_FIELDS)[number]["key"]

/** A white rounded card that holds rows. */
const cardClass = "overflow-hidden rounded-3xl border border-border bg-card"

/** Label and value on one line, divided by a hairline. */
export function Row({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    // Size set on the row: the dashboard-body rule makes label and input inherit theirs.
    <div className="flex min-h-14 items-center gap-3 border-b border-border px-4 text-base last:border-b-0">
      <label htmlFor={id} className="w-24 shrink-0 text-muted-foreground">
        {label}
      </label>
      <div className="flex min-w-0 flex-1 items-center">{children}</div>
    </div>
  )
}

export const inlineInput = "h-9 border-0 bg-transparent px-0 shadow-none focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent"

export function ProfileSettings({ showBackLink = true, embedded = false }: { showBackLink?: boolean; embedded?: boolean }) {
  const { user, appUser, signOut } = useAuth()
  const photoInput = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  const [displayName, setDisplayName] = useState("")
  const [photoURL, setPhotoURL] = useState("")
  const [contact, setContact] = useState<Record<ContactKey, string>>({ phone: "", website: "", linkedIn: "", instagram: "", x: "" })
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null)

  useEffect(() => {
    setDisplayName(appUser?.displayName || "")
    setPhotoURL(appUser?.photoURL || "")
    setContact({
      phone: appUser?.phone || "",
      website: appUser?.website || "",
      linkedIn: appUser?.linkedIn || "",
      instagram: appUser?.instagram || "",
      x: appUser?.x || "",
    })
  }, [appUser])

  if (!user) return null

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!appUser?.uid || saving) return

    setSaving(true)
    setNotice(null)
    try {
      await updateUser(appUser.uid, {
        displayName: displayName.trim(),
        photoURL: photoURL.trim(),
        phone: contact.phone.trim(),
        website: contact.website.trim(),
        linkedIn: contact.linkedIn.trim(),
        instagram: contact.instagram.trim(),
        x: contact.x.trim(),
      })
      setNotice({ tone: "success", text: "Profile saved." })
      // The signed-in user is read once at sign-in, so reload to pick the new
      // values up in the sidebar and everywhere else they appear.
      setTimeout(() => window.location.reload(), 600)
    } catch (error) {
      console.error("Error saving profile:", error)
      setNotice({ tone: "error", text: "Couldn't save your profile. Try again." })
    } finally {
      setSaving(false)
    }
  }

  async function choosePhoto(file: File | undefined) {
    if (!file) return
    setUploading(true)
    setNotice(null)
    try {
      setPhotoURL(await uploadToCloudinary(file))
    } catch {
      setNotice({ tone: "error", text: "Couldn't upload that photo. Try another." })
    } finally {
      setUploading(false)
      if (photoInput.current) photoInput.current.value = ""
    }
  }

  const email = appUser?.email || user.email || ""
  const initial = (displayName || email || "?").trim().charAt(0).toUpperCase()

  return (
    <main className={embedded ? "w-full max-w-xl pt-5 pb-10" : "mx-auto w-full max-w-xl px-4 py-9 sm:px-6 lg:mx-0"}>
      {showBackLink && <AccountNav />}

      {/* The photo in the middle, the email under it, and one button to change it. */}
      <div className="mt-4 flex flex-col items-center text-center">
        <span className="flex size-28 items-center justify-center overflow-hidden rounded-full bg-primary text-4xl font-semibold text-primary-foreground">
          {photoURL ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoURL} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
          ) : initial}
        </span>
        {email && <p className="mt-4 text-base text-muted-foreground">{email}</p>}
        <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(event) => void choosePhoto(event.target.files?.[0])} />
        <button
          type="button"
          disabled={uploading}
          onClick={() => photoInput.current?.click()}
          className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-muted px-5 text-base font-medium text-foreground outline-none transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          {uploading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {photoURL ? "Edit photo" : "Add photo"}
        </button>
      </div>

      <form onSubmit={save} className="mt-8 space-y-6">
        <div className={cardClass}>
          <Row id="display-name" label="Full name">
            <Input id="display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} className={inlineInput} />
          </Row>
        </div>

        <section aria-labelledby="profile-contact-heading">
          <h2 id="profile-contact-heading" className="px-4 pb-2 text-base text-foreground">Contact</h2>
          <div className={cardClass}>
            {CONTACT_FIELDS.map((field) => (
              <Row key={field.key} id={`contact-${field.key}`} label={field.label}>
                <Input
                  id={`contact-${field.key}`}
                  type={field.type}
                  value={contact[field.key]}
                  onChange={(event) => setContact((current) => ({ ...current, [field.key]: event.target.value }))}
                  placeholder={field.placeholder}
                  className={inlineInput}
                />
              </Row>
            ))}
          </div>
          <p className="px-4 pt-2 text-sm text-muted-foreground">Shown to the people you work with.</p>
        </section>

        <div className="flex flex-col gap-2">
          <Button type="submit" disabled={saving || uploading} className="h-12 w-full rounded-full text-base">
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            Save changes
          </Button>
          {notice && (
            <p role={notice.tone === "error" ? "alert" : "status"} className={notice.tone === "error" ? "text-center text-sm text-destructive" : "text-center text-sm text-muted-foreground"}>
              {notice.text}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => void signOut()}
          className={cn(cardClass, "flex h-16 w-full items-center gap-4 px-5 text-left text-base text-foreground outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring")}
        >
          <LogOut className="size-5 shrink-0" aria-hidden="true" />
          Sign out
        </button>
      </form>
    </main>
  )
}
