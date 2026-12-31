"use client"

import { AdminCreateButton } from "@/components/dashboard/admin-breadcrumb"
import { CrmTabs } from "@/components/dashboard/crm-tabs"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { User as UserIcon } from "lucide-react"
import { useContactActions } from "./use-contact-actions"
import { getUsers, deleteUser, userRoleLabel, type AppUser } from "@/lib/users"
import { getOrganizations } from "@/lib/organizations"
import { CompactListRow, InitialAvatar } from "@/components/dashboard/compact-list-row"
import { DocumentSplitPane } from "@/components/dashboard/document-split-pane"
import { GridCard, thumbnailIcon } from "@/components/dashboard/grid-card"
import type { ItemActions } from "@/components/dashboard/item-menu"
import { FirstRunState } from "@/components/dashboard/empty-state"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { TableFilterBar } from "@/components/dashboard/table-filter-bar"
import { useFilterBar, type SortOption } from "@/components/dashboard/filter-bar"
import { formatTimestamp, tsToMillis } from "@/lib/timestamps"
import { useViewMode, ViewToggle } from "@/components/dashboard/view-toggle"

export default function UsersAdminPage() {
  const router = useRouter()
  const { canViewAs, handleViewAs, emailHref } = useContactActions()
  const [users, setUsers] = useState<AppUser[]>([])
  const [companyNames, setCompanyNames] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const openContact = (id: string) => router.push("/admin/users/" + encodeURIComponent(id))
  const [view, setView] = useViewMode("contacts", "grid")

  // A contact's company lives on the linked organization, keyed by companyId;
  // the user doc's `company` string stays empty. Resolve the org name so the
  // column reflects the company (and any change to it), falling back to the
  // legacy string for older records.
  function companyNameOf(u: AppUser) {
    return (u.companyId && companyNames[u.companyId]) || u.company || ""
  }

  const USER_SORTS: SortOption<AppUser>[] = [
    { value: "name", label: "Name", get: (u) => u.displayName || u.email, ascLabel: "A–Z", descLabel: "Z–A" },
    { value: "email", label: "Email", get: (u) => u.email, ascLabel: "A–Z", descLabel: "Z–A" },
    { value: "role", label: "Role", get: (u) => u.role, ascLabel: "A–Z", descLabel: "Z–A" },
    { value: "company", label: "Company", get: (u) => companyNameOf(u), ascLabel: "A–Z", descLabel: "Z–A" },
    {
      value: "createdAt",
      label: "Date added",
      get: (u) => tsToMillis(u.createdAt),
      ascLabel: "Oldest",
      descLabel: "Newest",
    },
    {
      value: "updatedAt",
      label: "Last modified",
      get: (u) => Math.max(tsToMillis(u.updatedAt), tsToMillis(u.createdAt)),
      ascLabel: "Oldest",
      descLabel: "Newest",
    },
  ]

  function searchUser(u: AppUser) {
    return [u.displayName, u.email, companyNameOf(u), u.role, u.companyId]
  }

  async function fetchUsers() {
    setError(null)
    try {
      const [data, orgs] = await Promise.all([getUsers(), getOrganizations()])
      // Company workspace owner records are intentionally blank placeholders;
      // keep them out of the Contacts list while retaining real contacts.
      setUsers(data.filter((user) => Boolean(user.displayName?.trim() || user.email?.trim())))
      setCompanyNames(Object.fromEntries(orgs.map((org) => [org.id, org.name])))
    } catch (err) {
      console.error("Error fetching users:", err)
      setError(err instanceof Error ? err.message : "Failed to load contacts.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  async function handleDelete(uid: string) {
    await deleteUser(uid)
    setUsers((prev) => prev.filter((u) => u.uid !== uid))
  }

  function contactActions(u: AppUser): ItemActions {
    const name = u.displayName || u.email || "this contact"
    return {
      noun: "contact",
      name,
      onOpen: () => openContact(u.uid),
      extra: <>
        <DropdownMenuItem disabled={!u.email?.trim()} onSelect={() => router.push(emailHref(u))}>Email</DropdownMenuItem>
        {canViewAs(u) && <DropdownMenuItem onSelect={() => handleViewAs(u)}>View as</DropdownMenuItem>}
      </>,
      onDelete: () => handleDelete(u.uid),
      deleteMessage: `You're about to remove ${name}. This can't be undone.`,
    }
  }

  const { results: visibleUsers, bar } = useFilterBar({
    items: users,
    search: searchUser,
    sorts: USER_SORTS,
    defaultSort: "updatedAt",
    defaultDirection: "desc",
  })

  const contactFilter = (
    <TableFilterBar
      {...bar}
      placeholder="Search contacts"
      controls={<ViewToggle view={view} onChange={setView} />}
    />
  )

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-4 pb-12 sm:px-6">
      <CrmTabs action={<AdminCreateButton label="New contact" onClick={() => openContact("new")} />} />
      {error && <p role="alert" className="mb-4 text-destructive">{error}</p>}

      {!loading && users.length === 0 ? (
        <>
          {contactFilter}
          <FirstRunState
            label="Contact"
            title="Let's add your first contact"
            description="Keep the people you work with here, and give them access to their company's page."
          />
        </>
      ) : (
        <DocumentSplitPane
          visibleItems={loading ? [] : visibleUsers}
          loading={loading}
          selectedId={null}
          onClearSelection={() => {}}
          sectionLabel="Contacts"
          filter={contactFilter}
          emptySearchLabel="No contacts match your search."
          getKey={(u) => u.uid}
          content={null}
          singlePane
          view={view}
          gridClassName="lg:grid-cols-3"
          renderGridItem={(u) => (
            <GridCard
              title={u.displayName || u.email || "—"}
              icon={<UserIcon className="size-4 text-muted-foreground" aria-hidden="true" />}
              imageUrl={u.photoURL}
              imageAlt=""
              placeholder={thumbnailIcon(UserIcon)}
              subtitle={u.role ? userRoleLabel(u.role) : "Contact"}
              onClick={() => openContact(u.uid)}
              ariaLabel={`Open ${u.displayName || u.email || "contact"}`}
              menuLabel={`Options for ${u.displayName || u.email || "contact"}`}
              actions={contactActions(u)}
            />
          )}
          renderItem={(u, active) => (
            <CompactListRow
              leading={u.photoURL ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={u.photoURL} alt="" referrerPolicy="no-referrer" className="size-8 rounded-full object-cover max-sm:size-12" />
              ) : (
                <>
                  <InitialAvatar text={u.displayName || u.email || ""} className="sm:hidden" />
                  <span className="flex size-8 items-center justify-center rounded-full bg-muted max-sm:hidden"><UserIcon className="size-4 text-muted-foreground" aria-hidden="true" /></span>
                </>
              )}
              title={u.displayName || u.email || "—"}
              meta={u.role ? userRoleLabel(u.role) : undefined}
              subtitle={`${[u.email, companyNameOf(u)].filter(Boolean).join(" · ") || "—"} · ${formatTimestamp(u.updatedAt ?? u.createdAt)}`}
              mobileSubtitle={[companyNameOf(u), u.displayName ? u.email : undefined].filter(Boolean).join(" · ") || formatTimestamp(u.updatedAt ?? u.createdAt)}
              active={active}
              onClick={() => openContact(u.uid)}
              ariaLabel={`Open ${u.displayName || u.email || "contact"}`}
              menuLabel={`Options for ${u.displayName || u.email || "contact"}`}
              actions={contactActions(u)}
            />
          )}
        />
      )}

    </main>
  )
}
