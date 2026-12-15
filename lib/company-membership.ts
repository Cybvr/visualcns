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
