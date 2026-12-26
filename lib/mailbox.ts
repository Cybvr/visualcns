// Reserved UI scope. A recipient or document company is never a mailbox owner.
export const PLATFORM_MAIL = "@platform"

export function companyMailbox(id: string) {
  if (!id || id !== id.trim() || id === PLATFORM_MAIL || id.includes("/") || id === "." || id === "..") {
    throw new Error("Invalid company mailbox")
  }
  return id
}

export function mailCollection(owner: string, collection: string) {
  const root = owner === PLATFORM_MAIL ? "platformMail/shared" : `companyMail/${companyMailbox(owner)}`
  return `${root}/${collection}`
}
