import { FieldValue } from "firebase-admin/firestore"

import type { FlowState } from "@/lib/marketing-flow"
import { PROJECTS_COLLECTION, isProjectPriority, isProjectStatus, stepsDone, type MarketingProject, type ProjectListItem } from "@/lib/marketing-projects"
import { resolveCaller } from "@/lib/server/marketing-caller"
import { projectLimitProblem } from "@/lib/server/credits"
import { ensureSubscription } from "@/lib/server/paystack"
import { planLimits } from "@/lib/subscription"
import { FLOWS_COLLECTION, listProjects, loadProject } from "@/lib/server/marketing-projects"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } })
}

const clip = (value: unknown, max: number) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max)
const text = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max)

const ORDER = { high: 0, normal: 1, low: 2 }

/** The company's projects, newest first within each priority, with how far each run got. */
export async function GET(request: Request) {
  const caller = await resolveCaller(request, new URL(request.url).searchParams.get("companyId") || "")
  if ("error" in caller) return caller.error
  const projects = (await listProjects(caller.db, caller.companyId)).filter((project) => project.status !== "dismissed")
  const flows = projects.length ? await caller.db.getAll(...projects.map((project) => caller.db.collection(FLOWS_COLLECTION).doc(project.flowId))) : []
  const includeLibrary = new URL(request.url).searchParams.get("library") === "1"
  const items: ProjectListItem[] = projects.map((project, index) => {
    const flow = flows[index]?.data()?.flow as FlowState | undefined
    const item = { ...project, done: stepsDone(flow), skipped: flow?.skipped ?? [] }
    if (!includeLibrary || !flow) return item
    const { emails, ads, articles, updatedAt } = flow
    return { ...item, library: { emails, ads, articles, updatedAt } }
  })
  items.sort((a, b) => ORDER[a.priority] - ORDER[b.priority] || b.createdAt.localeCompare(a.createdAt))
  return json({ projects: items })
}

type Body = { companyId?: string; action?: string; id?: string; title?: string; goal?: string; website?: string; description?: string; status?: string; priority?: string; reason?: string; taskId?: string; operation?: string; done?: boolean }

/**
 * create: a new project from a website or a description. status "suggested" is one Gaia
 * suggests, waiting for the company to accept or dismiss it.
 * update: change a project's title, goal, website, description, status or priority.
 */
export async function POST(request: Request) {
  let body: Body = {}
  try {
    body = (await request.json()) as Body
  } catch {
    body = {}
  }
  const caller = await resolveCaller(request, String(body.companyId || ""))
  if ("error" in caller) return caller.error
  const { db, companyId, isAdmin } = caller
  /** The refusal to send when the plan has no room for another open project, or null. */
  const noRoom = async () => {
    if (isAdmin) return null
    const problem = await projectLimitProblem(db, companyId, planLimits(await ensureSubscription(db, companyId) as Parameters<typeof planLimits>[0]))
    return problem ? json({ error: problem }, 402) : null
  }

  if (body.action === "duplicate" || body.action === "delete") {
    const project = await loadProject(db, companyId, String(body.id || ""))
    if (!project) return json({ error: "Campaign not found." }, 404)
    if (body.action === "delete") {
      await db.collection(PROJECTS_COLLECTION).doc(project.id).update({ status: "dismissed", updatedAt: new Date().toISOString() })
      return json({ project })
    }
    if (project.status === "active" || project.status === "paused") {
      const refused = await noRoom()
      if (refused) return refused
    }
    const ref = db.collection(PROJECTS_COLLECTION).doc()
    const now = new Date().toISOString()
    const copy = { ...project, id: ref.id, title: project.title.slice(0, 113) + " (copy)", flowId: companyId + "__" + ref.id, createdAt: now, updatedAt: now }
    const flow = (await db.collection(FLOWS_COLLECTION).doc(project.flowId).get()).data()?.flow ?? {}
    // A render belongs to one project and ad. Copies start without a video job.
    for (const ad of flow.ads ?? []) delete ad.videoId
    const batch = db.batch()
    batch.set(ref, copy)
    batch.set(db.collection(FLOWS_COLLECTION).doc(copy.flowId), { companyId, projectId: ref.id, flow, updatedAt: FieldValue.serverTimestamp() })
    await batch.commit()
    return json({ project: copy })
  }

  if (body.action === "task") {
    const project = await loadProject(db, companyId, String(body.id || ""))
    if (!project) return json({ error: "Campaign not found." }, 404)
    if (!["add", "update", "remove"].includes(body.operation || "")) return json({ error: "Unknown task action." }, 400)
    const title = clip(body.title, 200)
    if ((body.operation === "add" || body.title !== undefined) && !title) return json({ error: "Give the task a name." }, 400)
    const taskId = body.operation === "add" ? db.collection(PROJECTS_COLLECTION).doc().id : clip(body.taskId, 200)
    if (!taskId) return json({ error: "Missing task." }, 400)
    const ref = db.collection(PROJECTS_COLLECTION).doc(project.id)
    const updated = await db.runTransaction(async (transaction) => {
      const current = (await transaction.get(ref)).data() as Omit<MarketingProject, "id">
      const tasks = [...(current.tasks ?? [])]
      const index = tasks.findIndex((task) => task.id === taskId)
      const previous = tasks[index] ?? { id: taskId, title, done: false }
      const next = { ...previous, ...(title ? { title } : {}), ...(typeof body.done === "boolean" ? { done: body.done } : {}), ...(body.operation === "remove" ? { removed: true } : {}) }
      if (index < 0) tasks.push(next)
      else tasks[index] = next
      const patch = { tasks, updatedAt: new Date().toISOString() }
      transaction.update(ref, patch)
      return { ...current, ...patch, id: project.id }
    })
    return json({ project: updated })
  }

  if (body.action === "create") {
    const title = clip(body.title, 120)
    const website = clip(body.website, 300)
    const description = text(body.description, 2000)
    if (!title) return json({ error: "Give the campaign a name." }, 400)
    if (!website && !description) return json({ error: "Add a website or a description." }, 400)
    // A suggestion only takes a place once the company accepts it.
    if (body.status !== "suggested") {
      const refused = await noRoom()
      if (refused) return refused
    }
    const ref = db.collection(PROJECTS_COLLECTION).doc()
    const now = new Date().toISOString()
    const project: Omit<MarketingProject, "id"> = {
      companyId,
      title,
      goal: text(body.goal, 600),
      ...(website ? { website } : {}),
      ...(description ? { description } : {}),
      status: body.status === "suggested" ? "suggested" : "active",
      priority: isProjectPriority(body.priority) ? body.priority : "normal",
      flowId: `${companyId}__${ref.id}`,
      ...(body.status === "suggested" && body.reason ? { reason: text(body.reason, 600) } : {}),
      createdAt: now,
      updatedAt: now,
    }
    const batch = db.batch()
    batch.set(ref, project)
    batch.set(db.collection(FLOWS_COLLECTION).doc(project.flowId), {
      companyId,
      projectId: ref.id,
      flow: { website, updatedAt: now },
      updatedAt: FieldValue.serverTimestamp(),
    })
    await batch.commit()
    return json({ project: { ...project, id: ref.id } })
  }

  if (body.action === "update") {
    const project = await loadProject(db, companyId, String(body.id || ""))
    if (!project) return json({ error: "Campaign not found." }, 404)
    const patch: Partial<MarketingProject> = { updatedAt: new Date().toISOString() }
    if (body.title !== undefined && clip(body.title, 120)) patch.title = clip(body.title, 120)
    if (body.goal !== undefined) patch.goal = text(body.goal, 600)
    if (body.website !== undefined) patch.website = clip(body.website, 300)
    if (body.description !== undefined) patch.description = text(body.description, 2000)
    if (body.status !== undefined) {
      if (!isProjectStatus(body.status)) return json({ error: "Unknown status." }, 400)
      const opening = (status: string) => status === "active" || status === "paused"
      if (opening(body.status) && !opening(project.status)) {
        const refused = await noRoom()
        if (refused) return refused
      }
      patch.status = body.status
    }
    if (body.priority !== undefined) {
      if (!isProjectPriority(body.priority)) return json({ error: "Unknown priority." }, 400)
      patch.priority = body.priority
    }
    await db.collection(PROJECTS_COLLECTION).doc(project.id).set(patch, { merge: true })
    // A run without its own website picks up the one the project now has.
    if (patch.website) {
      const flowRef = db.collection(FLOWS_COLLECTION).doc(project.flowId)
      const flow = (await flowRef.get()).data()?.flow as FlowState | undefined
      if (flow && !flow.website) await flowRef.set({ flow: { website: patch.website } }, { merge: true })
    }
    return json({ project: { ...project, ...patch } })
  }

  return json({ error: "Unknown action." }, 400)
}
