/**
 * Someone can be on several companies' teams: `companyId` is the first one they were
 * added to and `companyIds` the rest. Access is the same in each, so check it here
 * rather than comparing `companyId` alone. Always check the agency separately.
 */
export type CompanyMember = { companyId?: unknown; companyIds?: unknown } | null | undefined

export function worksAt(person: CompanyMember, companyId: unknown): boolean {
  if (!person || typeof companyId !== "string" || !companyId) return false
  return person.companyId === companyId || (Array.isArray(person.companyIds) && person.companyIds.includes(companyId))
}

/** Resolve a role only after verifying membership in this particular company. */
export function companyTeamRole(accountRole: unknown, primaryContact: boolean, assignment: unknown): "admin" | "member" {
  if (accountRole === "superadmin" || primaryContact) return "admin"
  if (assignment === "admin" || assignment === "member") return assignment
  // Older admin accounts retain administration in companies they explicitly belong to.
  return accountRole === "admin" ? "admin" : "member"
}
