"use client"

import { useState } from "react"
import { SectionBody, SectionHeader } from "@/components/dashboard/section-header"
import { User as UserIcon } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { CollectionView } from "@/components/dashboard/collection-view"
import { useCompanyPage } from "@/components/company/company-page-context"
import { SectionAddButton } from "@/components/company/section-add-button"
import { TeamMembersPanel, useTeamSeats, type TeamMember } from "@/components/company/team-seats"

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

export function TeamSection() {
  const { company, people, allContacts, admin, canManageTeam } = useCompanyPage()
  const { user, role } = useAuth()
  const teamSeats = useTeamSeats(company.id, canManageTeam)
  const [editingRole, setEditingRole] = useState<string | null>(null)
  const [removing, setRemoving] = useState<TeamMember | null>(null)
  const [busyRemoving, setBusyRemoving] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [contactIds, setContactIds] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const members = teamSeats.info?.members ?? []

  function canRemove(person: TeamMember) {
    if (!canManageTeam || person.id === user?.uid) return false
    // Removing an admin ends their access to every company, so only the superadmin can.
    return person.role === "client" || (role === "superadmin" && person.role === "admin")
  }

  function roleLabel(person: TeamMember) {
    if (role === "superadmin" && person.role === "superadmin") return "Superadmin"
    return person.companyRole === "admin" ? "Admin" : "Member"
  }

  async function changeCompanyRole(person: TeamMember, companyRole: string) {
    setEditingRole(person.id)
    try {
      await teamSeats.call("PATCH", { userId: person.id, companyRole })
      await teamSeats.reload()
      toast.success(`Company role updated for ${person.name}.`)
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Could not update this company role.")
    } finally {
      setEditingRole(null)
    }
  }

  async function confirmRemove() {
    if (!removing || busyRemoving) return
    setBusyRemoving(true)
    try {
      await teamSeats.removePerson(removing.id)
      toast.success(`${removing.name} removed from the team.`)
      setRemoving(null)
      void admin?.reload()
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Could not remove this member.")
    } finally {
      setBusyRemoving(false)
    }
  }

  const availableContacts = (allContacts ?? []).filter((person) => !people.some((current) => current.id === person.id))
  const matchingContacts = availableContacts.filter((person) => {
    const search = query.trim().toLowerCase()
    return !search || [person.name, person.subtitle, person.email, person.phone].filter(Boolean).join(" ").toLowerCase().includes(search)
  })

  function openDialog() {
    setContactIds([])
    setQuery("")
    setError(null)
    setDialogOpen(true)
  }

  async function saveMembers() {
    if (!admin?.onAddExistingContact || !contactIds.length || saving) return
    setSaving(true)
    setError(null)
    try {
      for (const contactId of contactIds) {
        const contact = availableContacts.find((person) => person.id === contactId)
        if (!contact) continue
        if (contact.email?.trim() && contact.role === "client") {
          await teamSeats.call("POST", { name: contact.name, email: contact.email })
        } else {
          await admin.onAddExistingContact(contactId)
        }
      }
      await admin.reload()
      await teamSeats.reload()
      setDialogOpen(false)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not add the team members.")
      void admin.reload()
      void teamSeats.reload()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-5">
      <SectionHeader title={`Team members${teamSeats.info ? (teamSeats.info.limit === null ? ` · ${teamSeats.info.seats} seats` : ` · ${teamSeats.info.seats} of ${teamSeats.info.limit} seats`) : ""}`}>
        {admin?.onAddExistingContact && <SectionAddButton label="Add team members" onClick={openDialog} />}
      </SectionHeader>
      <SectionBody>
      {canManageTeam && teamSeats.info && (
        <TeamMembersPanel info={teamSeats.info} call={teamSeats.call} onChange={() => { void teamSeats.reload(); void admin?.reload() }} />
      )}

      {teamSeats.loadError ? <Button variant="outline" onClick={() => void teamSeats.reload()}>Couldn’t load team members. Retry</Button> : <CollectionView
        className="mt-4"
        items={members}
        getKey={(person) => person.id}
        keepTableOnMobile
        loading={canManageTeam && !teamSeats.info && !teamSeats.loadError}
        viewKey="company-team"
        fixedView="list"
        defaultDirection="asc"
        searchFields={(person) => [person.name, person.email, roleLabel(person)]}
        searchPlaceholder="Search team members"
        empty={{
          icon: UserIcon,
          title: "No team members yet",
          description: admin?.onAddExistingContact ? "Add an existing contact or enter an email address above." : canManageTeam ? "Enter an email address above to add someone." : undefined,
        }}
        columns={[
          { header: "Name", cell: (person) => <span className="font-medium">{person.name}{person.id === user?.uid && <span className="ml-2 text-muted-foreground">(you)</span>}</span> },
          { header: "Email", cell: (person) => person.email || "No email on file" },
          { header: "Role", cell: (person) => teamSeats.info?.canEditRoles && person.id !== user?.uid && !person.roleLocked ? (
            <select
              aria-label={`Company role for ${person.name}`}
              className="rounded-md border border-input bg-background px-2 py-1 text-sm"
              value={person.companyRole}
              disabled={editingRole !== null}
              onChange={(event) => void changeCompanyRole(person, event.target.value)}
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          ) : roleLabel(person) },
          ...(members.some(canRemove) ? [{
            header: "Actions", align: "right" as const, cell: (person: TeamMember) => canRemove(person) && (
              <Button variant="ghost" size="sm" className="text-destructive" aria-label={`Remove ${person.name}`} onClick={() => setRemoving(person)}>Remove</Button>
            ),
          }] : []),
        ]}
        card={(person) => ({ title: person.name })}
      />}
      </SectionBody>

      <AlertDialog open={Boolean(removing)} onOpenChange={(open) => { if (!open && !busyRemoving) setRemoving(null) }}>
        <AlertDialogContent className="light-surface text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removing?.name} from {company.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing?.role === "admin"
                ? "They'll no longer have access to your account."
                : "They'll no longer have access to this company."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="dark:bg-muted dark:hover:bg-accent" disabled={busyRemoving}>Cancel</AlertDialogCancel>
            <AlertDialogAction className={buttonVariants({ variant: "destructive", className: "dark:bg-destructive dark:hover:bg-destructive/90" })} disabled={busyRemoving} onClick={(event) => { event.preventDefault(); void confirmRemove() }}>{busyRemoving ? "Removing…" : "Remove"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {admin && (
        <Dialog
          open={dialogOpen}
          onOpenChange={(open) => {
            if (!saving) setDialogOpen(open)
          }}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Add team members</DialogTitle>
              <DialogDescription className="sr-only">Select one or more existing contacts to add to this client&apos;s team.</DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <Input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search contacts"
                aria-label="Search contacts"
              />
              {matchingContacts.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">
                  {availableContacts.length ? "No contacts match your search." : "No unassigned contacts available."}
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto rounded-xl border border-border p-2">
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {matchingContacts.map((person) => (
                      <label key={person.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-muted">
                        <Checkbox
                          checked={contactIds.includes(person.id)}
                          disabled={saving}
                          onChange={(event) => {
                            const checked = event.currentTarget.checked
                            setContactIds((current) => checked
                              ? [...current, person.id]
                              : current.filter((id) => id !== person.id))
                          }}
                          aria-label={`Add ${person.name} to the client team`}
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{person.name}</span>
                          {person.email && <span className="block truncate text-xs text-muted-foreground">{person.email}</span>}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</Button>
              <Button type="button" onClick={() => void saveMembers()} disabled={saving || contactIds.length === 0}>
                {saving ? "Adding…" : `Add team members${contactIds.length > 0 ? ` (${contactIds.length})` : ""}`}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
