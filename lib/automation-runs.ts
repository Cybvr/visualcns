import { collection, getDocs, onSnapshot, query, where } from "firebase/firestore"

import type { AutomationRun } from "./automations"
import { db } from "./firebase"

/** A company's automation activity, newest first. */
export async function getAutomationRuns(companyId: string): Promise<AutomationRun[]> {
  const snapshot = await getDocs(query(collection(db, "automationRuns"), where("companyId", "==", companyId)))
  return snapshot.docs
    .map((item) => ({ ...(item.data() as Omit<AutomationRun, "id">), id: item.id }))
    .sort((a, b) => b.at.localeCompare(a.at))
}

export function watchAutomationRuns(companyId: string, onChange: (runs: AutomationRun[]) => void, onError: (error: Error) => void) {
  return onSnapshot(query(collection(db, "automationRuns"), where("companyId", "==", companyId)), (snapshot) => {
    onChange(snapshot.docs.map((item) => ({ ...item.data(), id: item.id } as AutomationRun)).sort((a, b) => b.at.localeCompare(a.at)))
  }, onError)
}
