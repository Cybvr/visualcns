"use client"

import { useEffect, useState } from "react"
import { AdminDetailPage } from "@/components/dashboard/admin-detail-page"
import { AdminBreadcrumb } from "@/components/dashboard/admin-breadcrumb"
import { useParams, useRouter } from "next/navigation"
import { Loader2, Trash2, User as UserIcon } from "lucide-react"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { UserForm } from "@/components/dashboard/user-form"
import { useHideHeader, useRecordTitle } from "@/components/dashboard/page-title-context"
import { getUser, deleteUser, type AppUser } from "@/lib/users"
import { useContactActions } from "../use-contact-actions"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

export default function ContactPage() {
  const { id } = useParams<{ id: string }>()
  return <Contact key={id} id={id} />
}

function Contact({ id }: { id: string }) {
  const router = useRouter()
  const isNew = id === "new"
  const { canViewAs, handleViewAs, emailHref } = useContactActions()
  const [selectedUser, setSelectedUser] = useState<AppUser | null>(null)
  const [loading, setLoading] = useState(!isNew)
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<AppUser | null>(null)
  const title = isNew ? "New contact" : selectedUser?.displayName || selectedUser?.email || "Contact"
  useRecordTitle(title)
  useHideHeader(true)

  useEffect(() => {
    if (isNew) return
    let active = true
    getUser(id).then((contact) => {
      if (!active) return
      setSelectedUser(contact)
      if (!contact) setError("Contact not found.")
    }).catch(() => {
      if (active) setError("Could not load this contact.")
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [id, isNew, revision])

  async function handleDelete(uid: string) {
    setDeleting(uid)
    try {
      await deleteUser(uid)
      router.replace("/admin/users")
    } catch {
      setError("Could not delete this contact.")
      setPendingDelete(null)
      setDeleting(null)
    }
  }

  function handleSaved(uid: string) {
    if (uid !== id) router.replace("/admin/users/" + encodeURIComponent(uid))
    else setRevision((value) => value + 1)
  }

  return (
    <AdminDetailPage header={
      <AdminBreadcrumb
        parent="Contacts"
        title={title}
        action={selectedUser?.email?.trim() && (
          <Button onClick={() => router.push(emailHref(selectedUser))}>Send Email</Button>
        )}
        more={selectedUser && (
          <>
            {canViewAs(selectedUser) && (
              <DropdownMenuItem onSelect={() => handleViewAs(selectedUser)}><UserIcon />View as</DropdownMenuItem>
            )}
            <DropdownMenuItem variant="destructive" onSelect={() => setPendingDelete(selectedUser)}>
              <Trash2 />Delete contact
            </DropdownMenuItem>
          </>
        )}
      />
    }>
      <h1 className="sr-only">{title}</h1>
      {error && <p role="alert" className="mb-4 text-destructive">{error}</p>}
      {loading && <p role="status">Loading contact…</p>}
      {(isNew || selectedUser) && (
        <UserForm detailPage user={selectedUser} subjectNoun="contact" onSaved={handleSaved} onCancel={() => router.push("/admin/users")} />
      )}
      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && !deleting && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove contact?</AlertDialogTitle>
            <AlertDialogDescription>
              You&apos;re about to remove {pendingDelete?.displayName || pendingDelete?.email || "this contact"}. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting !== null}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting !== null}
              onClick={(event) => {
                event.preventDefault()
                if (pendingDelete) void handleDelete(pendingDelete.uid)
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? <Loader2 className="size-4 animate-spin" /> : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminDetailPage>
  )
}
