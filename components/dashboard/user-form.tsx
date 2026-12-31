"use client"

import type React from "react"
import { useCallback, useEffect, useState } from "react"
import { ImageDropzone } from "@/components/image-dropzone"
import { SettingsGroup, SettingsRow, settingsInputClass } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Camera, Loader2, User as UserIcon } from "lucide-react"
import { createOrganization, getOrganizations, type Organization } from "@/lib/organizations"
import { findOrCreateCompany } from "@/lib/companies"
import { createUser, updateUser, type AppUser, type UserRole } from "@/lib/users"

type FormState = {
  email: string
  displayName: string
  company: string
  companyId: string
  photoURL: string
  role: UserRole
}

/** Sentinel companyId meaning "the user is typing a brand-new company name". */
const NEW_COMPANY = "__new__"

const EMPTY_FORM: FormState = {
  email: "",
  displayName: "",
  company: "",
  companyId: "",
  photoURL: "",
  role: "client",
}

interface UserFormProps {
  detailPage?: boolean
  user?: AppUser | null
  fixedRole?: UserRole
  subjectNoun?: "user" | "client" | "company" | "contact"
  /**
   * Set when creating a person for a company that already exists: the new
   * user joins this workspace instead of getting one of its own, and no new
   * organization doc is created.
   */
  workspaceId?: string
  workspaceName?: string
  onSaved: (uid: string) => void
  onCancel: () => void
}

function initialForm(user?: AppUser | null, fixedRole?: UserRole): FormState {
  if (!user) return { ...EMPTY_FORM, role: fixedRole ?? EMPTY_FORM.role }
  return {
    email: user.email ?? "",
    displayName: user.displayName ?? "",
    company: user.company ?? "",
    companyId: user.companyId ?? "",
    photoURL: user.photoURL ?? "",
    role: fixedRole ?? (user.role === "superadmin" || user.role === "admin" ? user.role : "client"),
  }
}

export function UserForm({ detailPage = false, user, fixedRole, subjectNoun = "user", workspaceId, workspaceName, onSaved, onCancel }: UserFormProps) {
  const isEdit = Boolean(user)
  const joiningExisting = Boolean(workspaceId) && !isEdit
  const subjectLabel = subjectNoun === "company" ? "Company" : subjectNoun === "client" ? "Client" : subjectNoun === "contact" ? "Contact" : "User"
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState(() => initialForm(user, fixedRole))
  const [editingPhoto, setEditingPhoto] = useState(false)
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [newCompanyName, setNewCompanyName] = useState("")

  const pickCompany = !detailPage && !joiningExisting && subjectNoun !== "company"

  useEffect(() => {
    if (!pickCompany) return
    let active = true
    getOrganizations()
      .then((orgs) => { if (active) setOrganizations(orgs) })
      .catch(() => { if (active) setOrganizations([]) })
    return () => { active = false }
  }, [pickCompany])

  const resetForm = useCallback(() => {
    setForm(initialForm(user, fixedRole))
    setEditingPhoto(false)
    setNewCompanyName("")
    setError(null)
  }, [user, fixedRole])

  useEffect(resetForm, [resetForm])

  // Companies a contact was added to from a client page, besides their own workspace.
  const linkedCompanies = (user?.companyIds ?? [])
    .filter((id) => id && id !== form.companyId)
    .map((id) => organizations.find((org) => org.id === id)?.name)
    .filter((name): name is string => Boolean(name))

  function set<K extends keyof FormState>(field: K, value: FormState[K]) {
    setError(null)
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    setError(null)
    setSaving(true)
    try {
      // No manual UID needed: reuse the existing doc id on edit, or mint one on
      // create. The workspace (companyId) defaults to the uid so every account
      // gets its own space automatically, unless it's joining one that
      // already exists.
      const uid = isEdit && user ? user.uid : crypto.randomUUID()
      const chosenCompanyId = form.companyId.trim()
      // Resolve the workspace this person belongs to. If a contact names a new
      // company, create that company record first, then save the contact as a
      // separate user linked to its workspace.
      let companyId: string
      let createOrg = false
      let newCompany = ""
      if (joiningExisting) {
        // Joining a workspace that already exists always wins: the person is a
        // member of that company, never a company record of their own.
        companyId = workspaceId as string
      } else if (subjectNoun === "company") {
        companyId = (isEdit && user?.companyId) || uid
        createOrg = !isEdit
      } else if (chosenCompanyId === NEW_COMPANY) {
        // Contacts create a real company/workspace first, rather than turning
        // the contact into the company record. Other user/client flows retain
        // their existing behavior of creating the workspace alongside the user.
        newCompany = newCompanyName.trim()
        if (!newCompany) {
          setError("Enter a name for the new company.")
          setSaving(false)
          return
        }
        if (subjectNoun === "contact") {
          const company = await findOrCreateCompany({ name: newCompany })
          companyId = company.id
        } else {
          companyId = crypto.randomUUID()
          createOrg = true
        }
      } else {
        // user/client/contact: the chosen company, or empty for a standalone contact
        companyId = chosenCompanyId
      }
      const payload = {
        email: form.email.trim(),
        displayName: form.displayName.trim(),
        // A person linked to a company doesn't carry its name themselves;
        // that lives on the organization doc.
        company: !joiningExisting && subjectNoun === "company" ? form.company.trim() : "",
        companyId,
        photoURL: form.photoURL.trim(),
        role: fixedRole ?? form.role,
      }
      if (createOrg) {
        // Seed the organization doc so the company shows up right away, without
        // needing the companies-page migration button.
        await createOrganization(companyId, {
          name: newCompany || payload.company || payload.displayName || payload.email || "Unnamed company",
          logoUrl: subjectNoun === "company" ? payload.photoURL : "",
          industry: "",
        })
      }
      if (isEdit && user) {
        const { displayName, email, photoURL } = payload
        await updateUser(user.uid, detailPage ? { displayName, email, photoURL } : payload)
        onSaved(user.uid)
      } else {
        await createUser(uid, payload)
        onSaved(uid)
      }
    } catch (err) {
      console.error("Error saving user:", err)
      setError(err instanceof Error ? err.message : `Failed to save ${subjectNoun}.`)
    } finally {
      setSaving(false)
    }
  }

  const rolePicker = (
    <Select value={form.role} onValueChange={(v) => set("role", v as UserRole)}>
      <SelectTrigger id="role" className="w-full">
        <SelectValue placeholder="Select a role" />
      </SelectTrigger>
      <SelectContent>
        {/* Only offered when the person already is one, so the role shows instead of a blank box. */}
        {form.role === "superadmin" && <SelectItem value="superadmin">Super admin</SelectItem>}
        {user?.role === "admin" && <SelectItem value="admin">Admin</SelectItem>}
        <SelectItem value="client">Client</SelectItem>
      </SelectContent>
    </Select>
  )
  const companyPicker = (
    <Select value={form.companyId || "none"} onValueChange={(v) => set("companyId", v === "none" ? "" : v)}>
      <SelectTrigger id="company" className="w-full">
        <SelectValue placeholder="Select a company" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">No company</SelectItem>
        {[...organizations].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })).map((org) => (
          <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
        ))}
        {/* A workspace that isn't in the company list (an older record) still shows rather than a blank box. */}
        {form.companyId && form.companyId !== NEW_COMPANY && !organizations.some((org) => org.id === form.companyId) && (
          <SelectItem value={form.companyId}>{user?.company || "Current workspace"}</SelectItem>
        )}
        <SelectItem value={NEW_COMPANY}>+ Add new company</SelectItem>
      </SelectContent>
    </Select>
  )

  if (detailPage) {
    const dirty = !user || form.displayName !== (user.displayName ?? "") || form.email !== (user.email ?? "")
      || form.photoURL !== (user.photoURL ?? "")
    return (
      <form onSubmit={handleSubmit} className="mx-auto w-full max-w-3xl pb-6">
        <fieldset className="min-w-0 space-y-6" disabled={saving}>
          <ImageDropzone compact label="Profile picture" caption={form.displayName || form.email || "Add photo"} value={form.photoURL} onChange={(url) => set("photoURL", url)} />
          <SettingsGroup title="Details">
            <SettingsRow label="Name" htmlFor="displayName">
              <input id="displayName" className={settingsInputClass} value={form.displayName} onChange={(e) => set("displayName", e.target.value)} placeholder="Full name" />
            </SettingsRow>
            <SettingsRow label="Email" htmlFor="email">
              <input id="email" type="email" required className={settingsInputClass} value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="name@company.com" />
            </SettingsRow>
          </SettingsGroup>
        </fieldset>
        {(dirty || error) && (
          <div className="sticky bottom-0 z-10 mt-4 flex flex-wrap items-center justify-end gap-2 border-t bg-card py-3">
            {error && <p role="alert" className="mr-auto text-destructive">{error}</p>}
            <Button type="button" variant="outline" onClick={isEdit ? resetForm : onCancel} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving || !dirty}>{saving ? "Saving…" : isEdit ? "Save changes" : "Create contact"}</Button>
          </div>
        )}
      </form>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4">
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setEditingPhoto((v) => !v)}
            className="group relative size-20 overflow-hidden rounded-full border border-border bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label="Change picture"
          >
            {form.photoURL ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.photoURL} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <span className="flex h-full w-full items-center justify-center">
                <UserIcon className="h-8 w-8 text-muted-foreground" />
              </span>
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
              <Camera className="h-5 w-5 text-white" />
            </span>
          </button>
          <button
            type="button"
            onClick={() => setEditingPhoto((v) => !v)}
            className="text-primary hover:underline"
          >
            Change picture
          </button>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="displayName">Name</Label>
          <Input
            id="displayName"
            value={form.displayName}
            onChange={(e) => set("displayName", e.target.value)}
            placeholder="Jane Doe"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            placeholder="jane@company.com"
            required
          />
        </div>

        {editingPhoto && (
          <div className="space-y-1.5">
            <Label htmlFor="photoURL">Picture URL</Label>
            <Input
              id="photoURL"
              value={form.photoURL}
              onChange={(e) => set("photoURL", e.target.value)}
              placeholder="https://..."
            />
          </div>
        )}

        {joiningExisting ? (
          <p className="text-muted-foreground">
            Joining <span className="text-foreground">{workspaceName || "this company"}</span>&apos;s
            workspace.
          </p>
        ) : (
          <div className="space-y-4">
            {!fixedRole && (
              <div className="space-y-1.5">
                <Label htmlFor="role">Role</Label>
                {rolePicker}
              </div>
            )}
            {subjectNoun === "company" ? (
              <div className="space-y-1.5">
                <Label htmlFor="company">Company name</Label>
                <Input
                  id="company"
                  value={form.company}
                  onChange={(e) => set("company", e.target.value)}
                  placeholder="Acme Inc."
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="company">Company</Label>
                {companyPicker}
                {linkedCompanies.length > 0 && (
                  <p className="surface-caption text-muted-foreground">
                    {form.companyId ? "Also on" : "Added to"} {linkedCompanies.join(", ")}
                  </p>
                )}
                {form.companyId === NEW_COMPANY && (
                  <Input
                    autoFocus
                    value={newCompanyName}
                    onChange={(e) => setNewCompanyName(e.target.value)}
                    placeholder="New company name"
                  />
                )}
              </div>
            )}
          </div>
        )}

        {error && <p className="text-destructive">{error}</p>}
      </div>

      <div className="flex justify-end gap-3 border-t border-border p-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isEdit ? "Save Changes" : joiningExisting ? "Add Person" : `Create ${subjectLabel}`}
        </Button>
      </div>
    </form>
  )
}
