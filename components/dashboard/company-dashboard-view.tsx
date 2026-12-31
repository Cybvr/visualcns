"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { useAuth } from "@/components/auth-provider"
import { CompanyPage } from "@/components/company/company-page"
import { CompanyProfileSettings } from "@/components/dashboard/company-profile-settings"
import { useCompany } from "@/components/dashboard/company-context"
import { updateOrganization } from "@/lib/organizations"
import { addUserToCompany, deleteUser, getUsers, type AppUser } from "@/lib/users"

/** The client page with all its tabs, as its own route or inside the clients split pane. */
export function CompanyDashboardView({ embedded, keepParams, onBack }: { embedded?: boolean; keepParams?: Record<string, string>; onBack?: () => void } = {}) {
  const router = useRouter()
  const { viewAsUser, isAdmin } = useAuth()
  const [allContacts, setAllContacts] = useState<AppUser[]>([])
  const goToCompanies = useCallback(() => router.push("/admin/companies"), [router])

  useEffect(() => {
    if (!isAdmin) return
    getUsers()
      .then(setAllContacts)
      .catch(() => setAllContacts([]))
  }, [isAdmin])
  const {
    client,
    workspaceId,
    name,
    categoryLabel,
    organization,
    people,
    projects,
    invoices,
    contracts,
    documents,
    reload,
  } = useCompany()

  return (
    <CompanyPage
      company={{
        id: workspaceId,
        name,
        slug: organization?.slug || workspaceId,
        logoUrl: organization?.logoUrl || client.photoURL,
        categoryLabel,
        industry: organization?.industry,
        location: organization?.location,
        address: organization?.address,
        phone: organization?.phone,
        website: organization?.website,
        description: organization?.description,
        targetCustomers: organization?.targetCustomers,
        companySize: organization?.companySize,
        timeZone: organization?.timeZone,
        country: organization?.country,
        source: organization?.source,
        linkedIn: organization?.linkedIn,
        tags: organization?.tags,
        primaryContactId: organization?.primaryContactId,
        media: organization?.media,
        links: organization?.links,
        publicTeam: organization?.publicTeam,
      }}
      people={people.map((person) => ({
        id: person.uid,
        name: person.displayName || person.email || "Unnamed person",
        subtitle: person.email || "No email address",
        email: person.email,
        phone: person.phone,
        role: person.role || "client",
        photoUrl: person.photoURL,
        adminUser: person,
      }))}
      allContacts={allContacts.map((person) => ({
        id: person.uid,
        name: person.displayName || person.company || person.email || person.phone || "Unnamed person",
        subtitle: [person.email, person.phone, person.company].filter(Boolean).join(" · ") || "No contact details",
        email: person.email,
        phone: person.phone,
        role: person.role || "client",
        photoUrl: person.photoURL,
        adminUser: person,
      }))}
      projects={projects}
      invoices={invoices}
      contracts={contracts}
      documents={documents}
      admin={
        isAdmin
          ? {
              sharePath: `/dashboard/${encodeURIComponent(organization?.slug || workspaceId)}`,
              onViewWorkspace: (person) => {
                const canViewClient = (person.role === "client" || person.role === "admin") && Boolean(person.companyId)
                const canViewAdmin = person.role === "superadmin"
                if (!canViewClient && !canViewAdmin) return
                viewAsUser(person)
                const clientWorkspace = organization?.slug || person.companyId
                router.push(canViewClient ? `/dashboard/${encodeURIComponent(clientWorkspace as string)}` : "/admin/overview")
              },
              onMediaChange: async (media) => {
                await updateOrganization(workspaceId, { media })
                await reload()
              },
              onUpdateCompany: async (patch) => {
                await updateOrganization(workspaceId, patch)
                await reload()
              },
              onSelectPrimaryContact: async (contactId) => {
                const contact = allContacts.find((person) => person.uid === contactId)
                // Add the contact to this company without changing their own workspace.
                if (contact && contact.companyId !== workspaceId && !contact.companyIds?.includes(workspaceId)) {
                  await addUserToCompany(contactId, workspaceId)
                }
                await updateOrganization(workspaceId, { primaryContactId: contactId })
                await reload()
              },
              onAddExistingContact: async (contactId) => {
                const contact = allContacts.find((person) => person.uid === contactId)
                if (!contact || contact.companyId === workspaceId || contact.companyIds?.includes(workspaceId)) return
                await addUserToCompany(contactId, workspaceId)
                setAllContacts((current) => current.map((person) => person.uid === contactId ? { ...person, companyIds: [...(person.companyIds ?? []), workspaceId] } : person))
                await reload()
              },
              reload,
              onDeleteClient: async () => {
                await deleteUser(client.uid)
                router.push("/admin/companies")
              },
              profileSettings: (extra) => <CompanyProfileSettings extra={extra} />,
            }
          : undefined
      }
      embedded={embedded}
      onBack={onBack ?? goToCompanies}
      keepParams={keepParams}
    />
  )
}
