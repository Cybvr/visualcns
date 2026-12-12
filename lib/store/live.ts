/**
 * Live Firestore source for a company's store. Mirrors lib/customers.ts: every
 * record is scoped by agencyId + companyId, so each company has its own store.
 *
 * Collections (all new — none duplicate the CRM `customers` or services `orders`):
 *   storeProducts/{id}      a company's catalog; published ones are world-readable
 *   storeOrders/{ORD-id}    sales records (private); doc id is the order number
 *   storeCustomers/{id}     buyers & subscribers (private)
 *   storePayouts/{id}       payout history (private)
 *   storeSettings/{companyId}  public store profile shown on the storefront
 *   storeFinance/{companyId}   wallet + bank account (private)
 */

import { collection, deleteDoc, deleteField, doc, getDoc, onSnapshot, query, setDoc, Timestamp, updateDoc, where, writeBatch, type DocumentData } from "firebase/firestore"

import { db } from "../firebase"
import { tsToMillis } from "../tasks"
import { LEGACY_DEMO_IDS, SAMPLE_CUSTOMER, SAMPLE_ORDER, SAMPLE_PAYOUT, SAMPLE_PRODUCT } from "./data"
import type { StoreBankAccount, StoreCustomer, StoreCustomerType, StoreInfo, StoreOrder, StorePayout, StoreProduct, StoreWallet } from "./types"

/** Which company's store to read or write. uid is the writer, for audit fields. */
export type StoreScope = { agencyId: string; companyId: string; uid?: string }

export const PRODUCTS = "storeProducts"
export const ORDERS = "storeOrders"
export const CUSTOMERS = "storeCustomers"
export const PAYOUTS = "storePayouts"
export const SETTINGS = "storeSettings"
export const FINANCE = "storeFinance"

const str = (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback)
const num = (value: unknown, fallback = 0) => (typeof value === "number" && Number.isFinite(value) ? value : fallback)
const scopeOf = (scope: StoreScope) => ({ agencyId: scope.agencyId, companyId: scope.companyId })

function toProduct(id: string, data: DocumentData): StoreProduct {
  return {
    id,
    title: str(data.title, "Untitled"),
    category: str(data.category, "Digital"),
    type: str(data.type, "Digital Product"),
    status: data.status === "Published" || data.status === "Unlisted" ? data.status : "Draft",
    price: num(data.price),
    compareAt: typeof data.compareAt === "number" ? data.compareAt : undefined,
    sales: num(data.sales),
    image: str(data.image, "/placeholder.svg"),
    included: Array.isArray(data.included) ? data.included.filter((item): item is string => typeof item === "string") : [],
    tags: Array.isArray(data.tags) ? data.tags.filter((item): item is string => typeof item === "string") : [],
  }
}

function toOrder(id: string, data: DocumentData): StoreOrder {
  const items = Array.isArray(data.items)
    ? data.items
        .filter((item): item is DocumentData => Boolean(item) && typeof item === "object")
        .map((item) => ({ productId: str(item.productId), quantity: num(item.quantity, 1), price: num(item.price) }))
    : undefined
  return {
    id,
    productId: str(data.productId),
    buyerName: str(data.buyerName),
    buyerEmail: str(data.buyerEmail),
    amount: num(data.amount),
    feeRate: num(data.feeRate, 0),
    status: data.status === "Pending" || data.status === "Refunded" ? data.status : "Paid",
    paymentMethod: str(data.paymentMethod),
    access: str(data.access),
    createdAt: tsToMillis(data.createdAt) || num(data.createdAtMs),
    items,
    fulfillment: data.fulfillment === "Fulfilled" ? "Fulfilled" : "Unfulfilled",
    channel: str(data.channel),
    tags: Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === "string") : [],
    note: str(data.note),
  }
}

function toCustomer(id: string, data: DocumentData): StoreCustomer {
  return {
    id,
    name: str(data.name),
    email: str(data.email),
    type: data.type === "Subscriber" ? "Subscriber" : "One-time",
    spent: num(data.spent),
    orders: num(data.orders),
  }
}

function toPayout(id: string, data: DocumentData): StorePayout {
  return {
    id,
    date: tsToMillis(data.date) || num(data.dateMs),
    bankLabel: str(data.bankLabel),
    amount: num(data.amount),
    status: data.status === "Pending" ? "Pending" : "Paid",
  }
}

function toStoreInfo(data: DocumentData): StoreInfo {
  return {
    url: str(data.url),
    sellerName: str(data.sellerName, "S"),
    storeName: str(data.storeName, "Store"),
    bio: str(data.bio),
    verified: data.verified === true,
  }
}

function toWallet(data: DocumentData): StoreWallet {
  return { available: num(data.available), pending: num(data.pending) }
}

function toBank(data: DocumentData): StoreBankAccount {
  return {
    bankName: str(data.bankName),
    last4: str(data.last4),
    currency: str(data.currency, "USD"),
    verified: data.verified === true,
    isDefault: data.isDefault !== false,
    accountHolder: str(data.accountHolder),
    routing: str(data.routing),
    autoPayoutWeekly: data.autoPayoutWeekly === true,
  }
}

// ---- Live subscriptions -------------------------------------------------

/** A company's products, newest first. publicOnly restricts to Published, which anonymous buyers may read. */
export function watchProducts(scope: StoreScope, publicOnly: boolean, onChange: (items: StoreProduct[]) => void, onError: (error: Error) => void) {
  const base = collection(db, PRODUCTS)
  const q = publicOnly
    ? query(base, where("companyId", "==", scope.companyId), where("status", "==", "Published"))
    : query(base, where("agencyId", "==", scope.agencyId), where("companyId", "==", scope.companyId))
  return onSnapshot(
    q,
    (snap) => onChange(snap.docs.map((d) => toProduct(d.id, d.data())).sort((a, b) => a.title.localeCompare(b.title))),
    onError,
  )
}

export function watchOrders(scope: StoreScope, onChange: (items: StoreOrder[]) => void, onError: (error: Error) => void) {
  const q = query(collection(db, ORDERS), where("agencyId", "==", scope.agencyId), where("companyId", "==", scope.companyId))
  return onSnapshot(q, (snap) => onChange(snap.docs.map((d) => toOrder(d.id, d.data())).sort((a, b) => b.createdAt - a.createdAt)), onError)
}

export function watchCustomers(scope: StoreScope, onChange: (items: StoreCustomer[]) => void, onError: (error: Error) => void) {
  const q = query(collection(db, CUSTOMERS), where("agencyId", "==", scope.agencyId), where("companyId", "==", scope.companyId))
  return onSnapshot(q, (snap) => onChange(snap.docs.map((d) => toCustomer(d.id, d.data())).sort((a, b) => b.spent - a.spent)), onError)
}

export function watchPayouts(scope: StoreScope, onChange: (items: StorePayout[]) => void, onError: (error: Error) => void) {
  const q = query(collection(db, PAYOUTS), where("agencyId", "==", scope.agencyId), where("companyId", "==", scope.companyId))
  return onSnapshot(q, (snap) => onChange(snap.docs.map((d) => toPayout(d.id, d.data())).sort((a, b) => b.date - a.date)), onError)
}

export function watchSettings(companyId: string, onChange: (info: StoreInfo | null) => void, onError: (error: Error) => void) {
  return onSnapshot(doc(db, SETTINGS, companyId), (snap) => onChange(snap.exists() ? toStoreInfo(snap.data()) : null), onError)
}

export function watchFinance(companyId: string, onChange: (value: { wallet: StoreWallet; bank: StoreBankAccount } | null) => void, onError: (error: Error) => void) {
  return onSnapshot(
    doc(db, FINANCE, companyId),
    (snap) => onChange(snap.exists() ? { wallet: toWallet(snap.data().wallet ?? {}), bank: toBank(snap.data().bank ?? {}) } : null),
    onError,
  )
}

// ---- Writes -------------------------------------------------------------

/** Fields a seller edits on a product; scope and bookkeeping are added here. */
export type ProductInput = Omit<StoreProduct, "id" | "sales"> & { sales?: number }

export async function addProduct(scope: StoreScope, input: ProductInput) {
  const now = Timestamp.now()
  const ref = doc(collection(db, PRODUCTS))
  await setDoc(ref, { ...scopeOf(scope), ...productFields(input), sales: input.sales ?? 0, createdAt: now, updatedAt: now })
  return ref.id
}

export async function updateProduct(id: string, input: ProductInput) {
  await updateDoc(doc(db, PRODUCTS, id), { ...productFields(input), updatedAt: Timestamp.now() })
}

function productFields(input: ProductInput) {
  return {
    title: input.title,
    category: input.category,
    type: input.type,
    status: input.status,
    price: input.price,
    compareAt: input.compareAt ?? null,
    image: input.image,
    included: input.included,
    tags: input.tags ?? [],
  }
}

export async function deleteProduct(id: string) {
  await deleteDoc(doc(db, PRODUCTS, id))
}

/** Orders are keyed by their order number (ORD-xxxx) so #id stays stable in the UI. */
export async function putOrder(scope: StoreScope, order: StoreOrder) {
  await setDoc(doc(db, ORDERS, order.id), {
    ...scopeOf(scope),
    productId: order.productId,
    buyerName: order.buyerName,
    buyerEmail: order.buyerEmail,
    amount: order.amount,
    feeRate: order.feeRate,
    status: order.status,
    paymentMethod: order.paymentMethod,
    access: order.access,
    items: order.items ?? [],
    fulfillment: order.fulfillment ?? "Unfulfilled",
    channel: order.channel ?? "",
    tags: order.tags ?? [],
    note: order.note ?? "",
    createdAt: Timestamp.fromMillis(order.createdAt || Date.now()),
    updatedAt: Timestamp.now(),
  })
}

export async function deleteOrder(id: string) {
  await deleteDoc(doc(db, ORDERS, id))
}

/** Rename an order number: a doc id can't change, so write the new one and drop the old. */
export async function renameOrder(scope: StoreScope, order: StoreOrder, nextId: string) {
  if (!nextId || nextId === order.id) return
  await putOrder(scope, { ...order, id: nextId })
  await deleteDoc(doc(db, ORDERS, order.id))
}

export async function deleteCustomer(id: string) {
  await deleteDoc(doc(db, CUSTOMERS, id))
}

/** Fields a seller enters for a customer they add by hand. */
export type StoreCustomerInput = { name: string; email: string; type: StoreCustomerType }

export async function addCustomer(scope: StoreScope, input: StoreCustomerInput) {
  const now = Timestamp.now()
  const ref = doc(collection(db, CUSTOMERS))
  await setDoc(ref, {
    ...scopeOf(scope),
    name: input.name,
    email: input.email,
    type: input.type,
    spent: 0,
    orders: 0,
    createdAt: now,
    updatedAt: now,
  })
  return ref.id
}

export async function deletePayout(id: string) {
  await deleteDoc(doc(db, PAYOUTS, id))
}

export async function saveSettings(scope: StoreScope, info: StoreInfo) {
  await setDoc(doc(db, SETTINGS, scope.companyId), { ...scopeOf(scope), ...info, updatedAt: Timestamp.now() }, { merge: true })
}

export async function saveFinance(scope: StoreScope, value: { wallet?: StoreWallet; bank?: StoreBankAccount }) {
  const patch: DocumentData = { ...scopeOf(scope), updatedAt: Timestamp.now() }
  if (value.wallet) patch.wallet = value.wallet
  if (value.bank) patch.bank = value.bank
  await setDoc(doc(db, FINANCE, scope.companyId), patch, { merge: true })
}


// ---- Samples --------------------------------------------------------------

/** Bump when the samples change, so stores on an older set get the new one once. */
const SAMPLES_VERSION = 1

/**
 * Give a company's store one clearly labelled sample of each record, once.
 * Stores that got the old four-of-everything demo set have it removed first
 * (only the documents that still belong to this company). The settings doc
 * records that it ran, so deleting the samples later never brings them back.
 */
const samplesInFlight = new Map<string, Promise<void>>()

export function ensureSamples(scope: StoreScope) {
  if (!scope.companyId) return Promise.resolve()
  const running = samplesInFlight.get(scope.companyId)
  if (running) return running
  const run = writeSamples(scope).finally(() => samplesInFlight.delete(scope.companyId))
  samplesInFlight.set(scope.companyId, run)
  return run
}

async function writeSamples(scope: StoreScope) {
  if (!scope.companyId) return
  const settingsRef = doc(db, SETTINGS, scope.companyId)
  const settings = await getDoc(settingsRef)
  if (settings.exists() && num(settings.data().samplesVersion) >= SAMPLES_VERSION) return

  const now = Timestamp.now()
  const batch = writeBatch(db)
  const meta = { ...scopeOf(scope), createdAt: now, updatedAt: now }

  // Clear the old demo set, but only this company's copies of it.
  const legacy: Array<[string, readonly string[]]> = [
    [PRODUCTS, LEGACY_DEMO_IDS.products],
    [ORDERS, LEGACY_DEMO_IDS.orders],
    [CUSTOMERS, LEGACY_DEMO_IDS.customers],
    [PAYOUTS, LEGACY_DEMO_IDS.payouts],
  ]
  const snaps = await Promise.all(legacy.flatMap(([name, ids]) => ids.map((id) => getDoc(doc(db, name, id)))))
  for (const snap of snaps) {
    if (snap.exists() && snap.data().companyId === scope.companyId) batch.delete(snap.ref)
  }
  const finance = await getDoc(doc(db, FINANCE, scope.companyId))
  if (finance.exists() && str(finance.data().bank?.last4) === LEGACY_DEMO_IDS.bankLast4) batch.delete(finance.ref)
  const legacyInfo = settings.exists() && str(settings.data().storeName) === LEGACY_DEMO_IDS.storeName
    ? { url: deleteField(), sellerName: deleteField(), storeName: deleteField(), bio: deleteField(), verified: deleteField() }
    : {}

  // One sample of each, with fresh ids so no two companies share a document.
  const productRef = doc(collection(db, PRODUCTS))
  batch.set(productRef, { ...meta, ...SAMPLE_PRODUCT, compareAt: null })
  const orderId = `ORD-SAMPLE-${scope.companyId.slice(-4).toUpperCase()}`
  batch.set(doc(db, ORDERS, orderId), { ...scopeOf(scope), ...SAMPLE_ORDER, productId: productRef.id, createdAt: now, updatedAt: now })
  batch.set(doc(collection(db, CUSTOMERS)), { ...meta, ...SAMPLE_CUSTOMER })
  batch.set(doc(collection(db, PAYOUTS)), { ...scopeOf(scope), ...SAMPLE_PAYOUT, date: now, updatedAt: now })

  batch.set(settingsRef, { ...scopeOf(scope), ...legacyInfo, samplesVersion: SAMPLES_VERSION, updatedAt: now }, { merge: true })
  await batch.commit()
}
