import type { Firestore } from "firebase-admin/firestore"

import type { FlowState } from "@/lib/marketing-flow"
import { PROJECTS_COLLECTION, type MarketingProject } from "@/lib/marketing-projects"

export const FLOWS_COLLECTION = "marketingFlows"

/** The goal the first campaign is given by itself, before the company writes one. */
export const FIRST_GOAL = "Learn the brand and make the first marketing"

/** The first project's id: one per company, so two loads at once can't make two. */
export const firstProjectId = (companyId: string) => `first-${companyId}`

/** The first project. Its run is the company's own. */
export function firstProject(companyId: string, details: Pick<MarketingProject, "title" | "goal" | "website" | "description">): Omit<MarketingProject, "id"> {
  const now = new Date().toISOString()
  return { companyId, ...details, status: "active", priority: "normal", flowId: companyId, createdAt: now, updatedAt: now }
}

/** A project of this company, or null. */
export async function loadProject(db: Firestore, companyId: string, projectId: string): Promise<MarketingProject | null> {
  if (!projectId || projectId.includes("/")) return null
  const snapshot = await db.collection(PROJECTS_COLLECTION).doc(projectId).get()
  const data = snapshot.data() as Omit<MarketingProject, "id"> | undefined
  if (!data || data.companyId !== companyId) return null
  return { ...data, id: snapshot.id }
}

/**
 * The company's projects. The first time, its existing Marketing run becomes the first
 * project. The run itself stays where it is, so every older page keeps reading it.
 */
export async function listProjects(db: Firestore, companyId: string): Promise<MarketingProject[]> {
  const snapshot = await db.collection(PROJECTS_COLLECTION).where("companyId", "==", companyId).get()
  const projects = snapshot.docs.map((doc) => ({ ...(doc.data() as Omit<MarketingProject, "id">), id: doc.id }))
  if (projects.some((project) => project.flowId === companyId)) return projects
  const flow = ((await db.collection(FLOWS_COLLECTION).doc(companyId).get()).data()?.flow ?? undefined) as FlowState | undefined
  const first = firstProject(companyId, {
    title: flow?.research?.name || "Your brand",
    goal: FIRST_GOAL,
    ...(flow?.website ? { website: flow.website } : {}),
    ...(flow?.research?.summary && !flow.website ? { description: flow.research.summary } : {}),
  })
  const ref = db.collection(PROJECTS_COLLECTION).doc(firstProjectId(companyId))
  await ref.create(first).catch(() => undefined)
  const saved = (await ref.get()).data() as Omit<MarketingProject, "id">
  return [{ ...saved, id: ref.id }, ...projects]
}
