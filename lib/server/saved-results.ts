/**
 * The last numbers read from Google, Meta and the social platforms, saved per company in
 * organizations/{id}/savedResults. Pages open with these; they are only read again on Refresh.
 */

const refOf = (db: FirebaseFirestore.Firestore, companyId: string, name: string) => db.collection("organizations").doc(companyId).collection("savedResults").doc(name)

/** Null when there is nothing saved, or when it was read from something other than `source` (another account or property). */
export async function readSavedResult<T>(db: FirebaseFirestore.Firestore, companyId: string, name: string, source: string): Promise<{ result: T; updatedAt: number } | null> {
  const data = (await refOf(db, companyId, name).get()).data()
  return data && data.source === source && typeof data.result === "string" ? { result: JSON.parse(data.result) as T, updatedAt: Number(data.updatedAt) } : null
}

/** Saves a result and returns when. The page still shows it if saving fails. */
export async function saveResult(db: FirebaseFirestore.Firestore, companyId: string, name: string, source: string, result: unknown) {
  const updatedAt = Date.now()
  await refOf(db, companyId, name).set({ source, result: JSON.stringify(result), updatedAt }).catch((error) => console.error(`Saved results: ${name} could not be saved`, error))
  return updatedAt
}

export async function forgetResult(db: FirebaseFirestore.Firestore, companyId: string, name: string) {
  await refOf(db, companyId, name).delete().catch((error) => console.error(`Saved results: ${name} could not be cleared`, error))
}
