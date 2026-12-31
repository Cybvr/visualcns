import { forgetDevice, START_PAGE } from "@/lib/device-cache"

/*
 * Several sign-ins kept in one browser, one of them open at a time. Each has a slot, and
 * Firebase keeps a separate session for every slot (see lib/firebase.ts), so moving to
 * another account needs no password. The first account's slot is the empty one, which is
 * where everybody signed in before there could be more than one.
 * Only names and pictures for the list are kept here, never a password or token.
 */
export type SavedAccount = { slot: string; uid: string; email: string; name: string; photoURL: string; /** Goes when this tab closes: they chose not to stay signed in. */ sessionOnly?: boolean }

const ACCOUNTS = "vcns-accounts"
const ACTIVE = "vcns-account"
const ADDING = "vcns-adding-account"

function readList(storage: Storage): SavedAccount[] {
  const list: unknown = JSON.parse(storage.getItem(ACCOUNTS) || "[]")
  return Array.isArray(list) ? list.filter((item) => typeof item?.slot === "string" && typeof item?.uid === "string") : []
}

export function savedAccounts(): SavedAccount[] {
  try { return [...readList(window.localStorage), ...readList(window.sessionStorage)] } catch { return [] }
}

/** The slot this page opened with. It stays the same until the page loads again. */
export const accountSlot = openSlot()

function openSlot() {
  if (typeof window === "undefined") return ""
  try {
    const adding = window.sessionStorage.getItem(ADDING)
    if (adding && /^\/(login|signup)\/?$/.test(window.location.pathname)) return adding
    // They left the sign-in page without adding one.
    window.sessionStorage.removeItem(ADDING)
    const accounts = savedAccounts()
    // Each tab stays on its own account; a new tab opens the one used last.
    const last = window.sessionStorage.getItem(ACTIVE) ?? window.localStorage.getItem(ACTIVE) ?? ""
    const slot = !accounts.length || accounts.some((item) => item.slot === last) ? last : accounts[0].slot
    window.sessionStorage.setItem(ACTIVE, slot)
    return slot
  } catch {
    return ""
  }
}

/** The sign-in page is open to add another account, and nobody has signed in on it yet. */
export function isAddingAccount() {
  try { return Boolean(accountSlot) && window.sessionStorage.getItem(ADDING) === accountSlot } catch { return false }
}

function setActive(slot: string, sessionOnly?: boolean) {
  window.sessionStorage.setItem(ACTIVE, slot)
  if (!sessionOnly) window.localStorage.setItem(ACTIVE, slot)
}

/** Lists whoever is signed in on this page. Gives the other slot when they were already in the list. */
export function claimAccount(account: Omit<SavedAccount, "slot">): SavedAccount | null {
  try {
    const accounts = savedAccounts()
    const listed = accounts.some((item) => item.slot === accountSlot)
    const duplicate = !listed && accounts.find((item) => item.uid === account.uid)
    if (duplicate) return duplicate
    const entry: SavedAccount = { ...account, slot: accountSlot }
    for (const storage of [window.localStorage, window.sessionStorage]) {
      const list = readList(storage)
      const at = list.findIndex((item) => item.slot === accountSlot)
      const belongs = (storage === window.sessionStorage) === Boolean(entry.sessionOnly)
      if (belongs) list.splice(at < 0 ? list.length : at, at < 0 ? 0 : 1, entry)
      else if (at >= 0) list.splice(at, 1)
      else continue
      storage.setItem(ACCOUNTS, JSON.stringify(list))
    }
    if (!listed) {
      window.sessionStorage.removeItem(ADDING)
      forgetDevice(START_PAGE)
      setActive(accountSlot, entry.sessionOnly)
    }
  } catch { /* Storage is blocked, so this browser keeps one account. */ }
  return null
}

export function forgetAccount(slot: string) {
  try {
    for (const storage of [window.localStorage, window.sessionStorage]) {
      const list = readList(storage)
      if (list.some((item) => item.slot === slot)) storage.setItem(ACCOUNTS, JSON.stringify(list.filter((item) => item.slot !== slot)))
    }
  } catch { /* Storage is blocked, so nothing was saved. */ }
}

/** Opens another account. A full load, so nothing from the last one stays in memory. */
export function switchAccount(account: SavedAccount) {
  try {
    window.sessionStorage.removeItem(ADDING)
    window.sessionStorage.removeItem("viewAsUid")
    forgetDevice(START_PAGE)
    setActive(account.slot, account.sessionOnly)
  } catch { /* Storage is blocked, so there is no other account. */ }
  window.location.assign("/dashboard")
}

/** Opens the sign-in page with a free slot. The account that is open now stays signed in. */
export function addAccount() {
  try {
    window.sessionStorage.removeItem("viewAsUid")
    window.sessionStorage.setItem(ADDING, `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`)
  } catch { /* Storage is blocked: the sign-in page opens the account they are in. */ }
  window.location.assign("/login")
}

/** Back to the account that was open. */
export function cancelAddingAccount() {
  try { window.sessionStorage.removeItem(ADDING) } catch { /* Nothing was started. */ }
  window.location.replace("/dashboard")
}
