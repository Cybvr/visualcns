"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useParams } from "next/navigation"

import { worksAt } from "@/lib/company-membership"
import { useAuth } from "@/components/auth-provider"
import {
  getContractsByCompanyId,
  getInvoicesByCompanyId,
  getPublicContractsByCompanyId,
  getPublicInvoicesByCompanyId,
  type Contract,
  type Invoice,
} from "@/lib/billing"
import { getCompanyDocumentsByCompanyId, getPublicCompanyDocumentsByCompanyId, type CompanyDocument } from "@/lib/company-documents"
import { getOrganization, getOrganizationByRef, getPublicOrganizationBySlug, updateOrganization, type Organization, type PublicTeamMember } from "@/lib/organizations"
import { forgetDevice, readDevice, saveDevice, START_PAGE } from "@/lib/device-cache"
import { getProjectsByCompanyId, getPublicProjectsByCompanyId, type Project } from "@/lib/projects"
import { getUserByCompanyId, getUserByRef, getUsersByCompanyId, type AppUser } from "@/lib/users"

export function clientName(client: AppUser): string {
  return client.company || client.displayName || client.email || "Unnamed company"
}

/** A person with neither a name nor an email is just the placeholder account a new company starts with. */
function hasProfile(person: AppUser): boolean {
  return Boolean(person.displayName?.trim() || person.email?.trim())
}

/** Only what the public page's Team section may show - never the email. */
function toPublicTeam(people: AppUser[]): PublicTeamMember[] {
  return people.map((person) => ({
    uid: person.uid,
    name: person.displayName || "Team member",
    role: person.role || "",
    photoUrl: person.photoURL || "",
  }))
}

function samePublicTeam(a: PublicTeamMember[] | undefined, b: PublicTeamMember[]): boolean {
  return JSON.stringify(a ?? []) === JSON.stringify(b)
}

/** Industry off the organization, category off the projects, joined into one line. */
function buildCategoryLabel(projects: Project[], org: Organization | null): string {
  const category = [...new Set(projects.flatMap((project) => project.category ?? []))].filter(Boolean).join(" & ")
  return [org?.industry, category].filter(Boolean).join(" · ")
}

type CompanyState = {
  loading: boolean
  companyResolved: boolean
  error: string | null
  client: AppUser | null
  organization: Organization | null
  people: AppUser[]
  publicTeam: PublicTeamMember[]
  projects: Project[]
  invoices: Invoice[]
  contracts: Contract[]
  documents: CompanyDocument[]
  workspaceId: string
  name: string
  categoryLabel: string
  reload: () => Promise<void>
}

/** A company's dashboard as this device last showed it. */
type SavedCompany = Pick<CompanyState, "client" | "organization" | "publicTeam" | "projects" | "invoices" | "contracts" | "documents">

const CompanyContext = createContext<CompanyState | null>(null)

/**
 * Loads the company, its organization doc, people, and projects once for the
 * whole `[slug]` route tree, so the view page and the edit page share one
 * fetch instead of each doing their own.
 */
export function CompanyProvider({ children, companyRef, publicView = false }: { children: ReactNode; companyRef?: string; publicView?: boolean }) {
  const { isAdmin, appUser, user, isViewingAs } = useAuth()
  const params = useParams<{ slug?: string; clientSlug?: string }>()
  const ref = companyRef ?? params?.slug ?? params?.clientSlug ?? ""

  // Only the signed-in dashboard is remembered, for each person and company apart.
  const savedKey = publicView && user && appUser && !isViewingAs && ref ? `company:${user.uid}:${ref}` : ""
  const [saved] = useState(() => savedKey ? readDevice<SavedCompany>(savedKey) : null)
  const shown = useRef(Boolean(saved?.client))
  const latestLoad = useRef(0)

  const [client, setClient] = useState<AppUser | null>(saved?.client ?? null)
  const [organization, setOrganization] = useState<Organization | null>(saved?.organization ?? null)
  const [people, setPeople] = useState<AppUser[]>([])
  const [publicTeam, setPublicTeam] = useState<PublicTeamMember[]>(saved?.publicTeam ?? [])
  const [projects, setProjects] = useState<Project[]>(saved?.projects ?? [])
  const [invoices, setInvoices] = useState<Invoice[]>(saved?.invoices ?? [])
  const [contracts, setContracts] = useState<Contract[]>(saved?.contracts ?? [])
  const [documents, setDocuments] = useState<CompanyDocument[]>(saved?.documents ?? [])
  const [loading, setLoading] = useState(!saved?.client)
  const [companyResolved, setCompanyResolved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const thisLoad = ++latestLoad.current
    if (!ref) {
      setError("That company page could not be resolved.")
      setLoading(false)
      return
    }
    setError(null)
    setCompanyResolved(false)
    try {
      // Prefer the organization ref because company URLs use the organization's
      // canonical slug. Fall back to user refs so older /admin/{userSlug}
      // links and raw ids continue to resolve.
      let resolvedOrg = publicView ? await getPublicOrganizationBySlug(ref) : await getOrganizationByRef(ref)
      if (publicView && !resolvedOrg && appUser) {
        const ids = [...new Set([appUser.companyId, ...(appUser.companyIds ?? [])].filter((id): id is string => Boolean(id)))]
        const linked = await Promise.all(ids.map(getOrganization))
        resolvedOrg = linked.find((org) => org && (org.id === ref || org.slug === ref)) ?? null
      }
      if (publicView && resolvedOrg && (isAdmin || worksAt(appUser, resolvedOrg.id))) {
        resolvedOrg = await getOrganization(resolvedOrg.id) ?? resolvedOrg
      }
      const found = publicView
        ? resolvedOrg
          ? ({ uid: resolvedOrg.id, email: resolvedOrg.email || "", displayName: resolvedOrg.name, company: resolvedOrg.name, companyId: resolvedOrg.id, role: "client" } as AppUser)
          : null
        : resolvedOrg
          ? (await getUserByCompanyId(resolvedOrg.id)) ?? ({
              uid: resolvedOrg.id,
              email: resolvedOrg.email || "",
              displayName: resolvedOrg.name,
              company: resolvedOrg.name,
              companyId: resolvedOrg.id,
              role: "client",
            } as AppUser)
          : await getUserByRef(ref)
      if (!found) {
        if (savedKey) forgetDevice(savedKey)
        forgetDevice(START_PAGE)
        setError("That company doesn't exist, or it has been removed.")
        return
      }
      setCompanyResolved(true)
      const workspace = found.companyId || resolvedOrg?.id || found.uid
      // Invoices and contracts are for the company's own people. Visitors to the public page never load them.
      const member = worksAt(appUser, workspace)
      // Campaigns only name things on the Documents page, so the dashboard opens without waiting for them.
      if (publicView) {
        void (isAdmin ? getProjectsByCompanyId(workspace) : getPublicProjectsByCompanyId(workspace))
          .then((rows) => { if (latestLoad.current === thisLoad) setProjects(rows) })
          .catch((projectsError) => console.error("Error loading campaigns:", projectsError))
      }
      const [foundOrg, foundPeople, foundProjects, foundInvoices, foundContracts, foundDocuments] = publicView
        ? await Promise.all([
            Promise.resolve(resolvedOrg),
            Promise.resolve([] as AppUser[]),
            Promise.resolve(null),
            // VisualCNS's own admins also see drafts on the client page, so they can check what the client will get.
            isAdmin ? getInvoicesByCompanyId(workspace, true) : member ? getPublicInvoicesByCompanyId(workspace) : Promise.resolve([]),
            isAdmin ? getContractsByCompanyId(workspace, true) : member ? getPublicContractsByCompanyId(workspace) : Promise.resolve([]),
            isAdmin ? getCompanyDocumentsByCompanyId(workspace, true) : getPublicCompanyDocumentsByCompanyId(workspace),
          ])
        : await Promise.all([
            resolvedOrg?.id === workspace ? Promise.resolve(resolvedOrg) : getOrganization(workspace),
            getUsersByCompanyId(workspace),
            getProjectsByCompanyId(workspace),
            getInvoicesByCompanyId(workspace, true),
            getContractsByCompanyId(workspace, true),
            getCompanyDocumentsByCompanyId(workspace, true),
          ])
      shown.current = true
      setClient(found)
      const profiled = foundPeople.filter(hasProfile)
      setPeople(profiled)
      if (foundProjects) setProjects(foundProjects)
      setInvoices(foundInvoices)
      setContracts(foundContracts)
      setDocuments(foundDocuments)

      const nextPublicTeam = publicView
        ? foundOrg?.publicTeam ?? []
        : isAdmin
        ? toPublicTeam(profiled)
        : foundOrg?.publicTeam ?? []
      setOrganization(foundOrg ? { ...foundOrg, publicTeam: nextPublicTeam } : foundOrg)
      setPublicTeam(nextPublicTeam)

      // Keep the public page's Team section in sync with the client's team
      // members. Projects can select from this same client-level team, but a
      // person should not disappear from the public team just because they are
      // not assigned to a project yet. Only an admin can write here.
      if (isAdmin && !samePublicTeam(foundOrg?.publicTeam, nextPublicTeam)) {
        await updateOrganization(workspace, { publicTeam: nextPublicTeam }).catch(() => {})
      }
    } catch (loadError) {
      console.error("Error loading company:", loadError)
      const refused = (loadError as { code?: string } | null)?.code === "permission-denied"
      if (refused) {
        if (savedKey) forgetDevice(savedKey)
        forgetDevice(START_PAGE)
      }
      // A dropped connection leaves the page as it was.
      if (refused || !shown.current) setError(loadError instanceof Error ? loadError.message : "This company could not be loaded.")
    } finally {
      setLoading(false)
    }
  }, [appUser, isAdmin, publicView, ref, savedKey])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!savedKey || loading || error || !client) return
    saveDevice(savedKey, { client, organization, publicTeam, projects, invoices, contracts, documents } satisfies SavedCompany)
  }, [savedKey, loading, error, client, organization, publicTeam, projects, invoices, contracts, documents])

  const value = useMemo<CompanyState>(() => {
    const workspaceId = client ? client.companyId || client.uid : ""
    return {
      loading,
      companyResolved,
      error,
      client,
      organization,
      people,
      publicTeam,
      projects,
      invoices,
      contracts,
      documents,
      workspaceId,
      name: client ? organization?.name || clientName(client) : "",
      categoryLabel: buildCategoryLabel(projects, organization),
      reload: load,
    }
  }, [loading, companyResolved, error, client, organization, people, publicTeam, projects, invoices, contracts, documents, load])

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>
}

/** Raw state, loading/error included. Use this in the layout, which decides what to render while loading or on error. */
export function useCompanyState(): CompanyState {
  const context = useContext(CompanyContext)
  if (!context) throw new Error("useCompanyState must be used inside a CompanyProvider")
  return context
}

/** For the pages inside the layout, which only ever mount once the company has loaded. */
export function useCompany(): Omit<CompanyState, "client" | "loading" | "error"> & { client: AppUser } {
  const context = useCompanyState()
  if (!context.client) throw new Error("useCompany was called before the company finished loading")
  return { ...context, client: context.client }
}
