import { FieldValue, type Timestamp, type DocumentSnapshot, type Firestore } from "firebase-admin/firestore"

import { claimAgentJob, createAgentJob, updateAgentJob, type AgentJob } from "@/lib/agent/jobs"
import { worksAt } from "@/lib/company-membership"
import { adminServices } from "@/lib/firebase-admin"
import { lastStart } from "@/lib/automation-schedule"
import { AUTOMATION_CONTENT, automationContentType, automationTemplate, isTurnedOn, type AutomationRun } from "@/lib/automations"
import type { Project } from "@/lib/projects"
import { markdownToHtml } from "@/lib/markdown"
import { brandedEmail } from "@/lib/server/email-branding"
import { CONTENT_COLLECTION, type AutomationScope } from "@/lib/server/automation-laws"
import { loadSender, postEmail } from "@/lib/server/reminder-runs"
import { postToTask, saveMessages, TASKS } from "@/lib/server/tasks"

/*
 * Runs Autopilot automations. A run is one Gaia background job: queueAutomationRun
 * writes the run and the job, processAgentJob carries the job out through Gaia,
 * and finishAutomationRun writes what happened back to the run and the automation.
 * Used by the hourly check and by Run now, so both run and record the same way.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Its latest start time has passed and it hasn't run since. Late or missed checks are caught up within a day. */
export function isDue(automation: DocumentSnapshot, now: Date) {
  const settings = automation.get("automation") as Project["automation"] | undefined
  if (!settings || settings.manual === true) return false
  const start = lastStart(settings, now)?.getTime()
  if (!start) return false
  // A task moved here from the campaigns keeps its own creation date, so it doesn't miss a day.
  const created = (automation.get("createdAt") as Timestamp | undefined)?.toMillis?.() ?? automation.createTime?.toMillis() ?? 0
  const activeFrom = Math.max(created, Date.parse(settings.activeFrom || "") || 0)
  const lastRun = Date.parse(automation.get("automationStats.lastRunAt") || "") || 0
  return start >= activeFrom && lastRun < start
}

/** The items Gaia is handed as context: the chosen ones, or the first of all of them. */
async function contextItems(db: Firestore, scope: AutomationScope) {
  const name = (data: FirebaseFirestore.DocumentData) => String(data.title || data.name || data.invoiceNumber || data.email || "Untitled")
  if (scope.contentType === "audiences") {
    const flow = (await db.collection("marketingFlows").doc(scope.companyId).get()).data() ?? {}
    const audiences = (Array.isArray(flow.audiences) ? flow.audiences : []) as { id?: string; name?: string; offer?: string }[]
    return audiences
      .filter((item) => !scope.ids || scope.ids.includes(String(item.id)))
      .map((item) => ({ id: String(item.id), title: `${item.name ?? "Audience"}${item.offer ? `: ${item.offer}` : ""}` }))
  }
  const collection = CONTENT_COLLECTION[scope.contentType]
  if (!collection) return []
  let query: FirebaseFirestore.Query = db.collection(collection)
  if (collection !== "leads") query = query.where("companyId", "==", scope.companyId)
  const snapshot = await query.limit(scope.ids ? 1000 : 100).get()
  return snapshot.docs
    // Automations are projects too, but never something an automation works on.
    .filter((doc) => !(collection === "projects" && doc.get("automation")))
    .filter((doc) => !scope.ids || scope.ids.includes(doc.id))
    .slice(0, 100)
    .map((doc) => ({ id: doc.id, title: name(doc.data()) }))
}

/**
 * Starts a run: records it and queues Gaia to do the work. A scheduled run that
 * needs approval only waits; running it by hand is the approval. Returns the job
 * to process, or null when the run is waiting.
 */
export async function queueAutomationRun(db: Firestore, automation: DocumentSnapshot, trigger: AutomationRun["trigger"]) {
  const project = { ...(automation.data() as Project), id: automation.id }
  const settings = project.automation ?? {}
  const instruction = String(project.description || "").trim()
  const companyId = String(project.companyId || "")
  if (!instruction) throw new Error("This task has no instruction yet.")
  if (!companyId) throw new Error("This task isn't linked to a company.")
  const ownerUid = String((automation.get("ownerUid") as string | undefined) || "")
  const owner = ownerUid ? await db.collection("users").doc(ownerUid).get() : null
  // Its owner runs it while they are VisualCNS or still on the company's team.
  if (!owner?.exists || (owner.get("role") !== "superadmin" && !worksAt(owner.data() ?? {}, companyId))) throw new Error("This task's owner can't run it.")

  const at = new Date().toISOString()
  const title = project.title || "Automation"
  const runRef = db.collection("automationRuns").doc()
  const waiting = trigger === "scheduled" && settings.approval === true

  const number = await db.runTransaction(async (transaction) => {
    const current = await transaction.get(automation.ref)
    const stats = (current.get("automationStats") ?? {}) as NonNullable<Project["automationStats"]>
    const next = (stats.runs ?? 0) + 1
    transaction.update(automation.ref, {
      automationStats: { ...stats, runs: next, lastRunAt: at, lastError: "", waiting: waiting ? 1 : 0 },
      updatedAt: FieldValue.serverTimestamp(),
    })
    transaction.set(runRef, {
      // No companyId: that would let the company's team read a private task's runs.
      projectId: automation.id, title, number: next, trigger,
      status: waiting ? "waiting" : "running",
      summary: waiting ? "Waiting for your approval to run." : "Running…",
      at, durationMs: 0,
    })
    return next
  })
  if (waiting) {
    await postToTask(db, automation.id, `run-${runRef.id}`, "It's time for my scheduled run. I'm waiting for your approval before I start.")
    await notify(db, project, "waiting", "Waiting for your approval to run.")
    return null
  }

  const contentType = automationContentType(project)
  const ownerCompany = (await db.collection("organizations").doc(companyId).get()).get("isOwner") === true
  const scope: AutomationScope = {
    projectId: automation.id, runId: runRef.id, companyId, contentType, ownerCompany,
    ...(settings.content?.ids ? { ids: settings.content.ids } : {}),
  }
  const items = await contextItems(db, scope)
  const { label, plural } = AUTOMATION_CONTENT[contentType]
  const prompt = [
    `Run ${number} of the automation "${title}".`,
    `Instruction: ${instruction}`,
    contentType === "everything"
      ? "It works on: the whole workspace."
      : `It works on: ${scope.ids ? `these ${scope.ids.length} chosen ${plural}` : `all ${plural}`}${items.length ? "" : " (none yet)"}.`,
    items.length ? `${label} (id: name):\n${items.map((item) => `- ${item.id}: ${item.title}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n")

  const org = await db.collection("organizations").doc(companyId).get()
  const jobId = await createAgentJob({
    userId: ownerUid,
    messages: [{ role: "user", content: prompt.slice(0, 16000) }],
    surface: "platform_dashboard",
    companyContext: { id: companyId, name: String(org.get("name") || project.client || "") },
    automation: scope,
    maxAttempts: settings.retry === false ? 1 : 2,
  })
  await runRef.set({ jobId }, { merge: true })
  return jobId
}

/** Why Gaia refused a run, in words. A page of HTML, e.g. from the host's own sign-in, is only named by its status. */
async function workerError(response: Response) {
  const body = await response.text().catch(() => "")
  try {
    const { error } = JSON.parse(body) as { error?: unknown }
    if (typeof error === "string" && error) return error.slice(0, 500)
  } catch {
    // Not an answer from Gaia itself.
  }
  return `Couldn't reach Gaia (error ${response.status}).`
}

/** Carries out one claimed background job through Gaia, then records how it went. */
export async function processAgentJob(job: AgentJob, origin: string, secret: string) {
  try {
    const response = await fetch(`${origin}/api/agent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-agent-job-id": job.id, "x-agent-job-secret": secret },
      body: JSON.stringify({ messages: job.messages, surface: job.surface, companyContext: job.companyContext }),
    })
    if (!response.ok) throw new Error(await workerError(response))
    if (!response.body) throw new Error("Agent worker returned no stream.")
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let result = ""
    for (;;) {
      const chunk = await reader.read()
      if (chunk.done) break
      result += decoder.decode(chunk.value, { stream: true })
      await updateAgentJob(job.id, { status: "running", checkpoint: result.slice(-4000) })
    }
    await updateAgentJob(job.id, { status: "succeeded", result: result.slice(-20000) })
    if (job.automation) await finishAutomationRun(job.automation, { ok: true })
    return "succeeded"
  } catch (error) {
    const message = error instanceof Error ? error.message : "Background agent run failed."
    const retryable = job.attempts < job.maxAttempts
    await updateAgentJob(job.id, retryable ? { status: "queued", lastError: message } : { status: "failed", lastError: message })
    if (job.automation && !retryable) await finishAutomationRun(job.automation, { ok: false, error: message })
    return retryable ? "queued" : "failed"
  }
}

/** Cancels a leftover run whose task has since been turned off, or was never on. */
async function dropIfOff(db: Firestore, jobId: string) {
  const ref = db.collection("agentJobs").doc(jobId)
  const scope = (await ref.get()).get("automation") as AutomationScope | undefined
  if (!scope) return false
  const automation = await db.collection(TASKS).doc(scope.projectId).get()
  if (automation.exists && isTurnedOn(automation.data() as Project)) return false
  await ref.set({ status: "cancelled", updatedAt: FieldValue.serverTimestamp() }, { merge: true })
  await db.collection("automationRuns").doc(scope.runId).set({ status: "failed", summary: "Not tried again, because this task is off." }, { merge: true })
  await postToTask(db, scope.projectId, `run-${scope.runId}`, "I couldn't finish the last run, and I didn't try again because this task is off.")
  return true
}

/** Claims and carries out queued jobs, these ones first when given. */
export async function processAgentJobs(db: Firestore, origin: string, secret: string, onlyIds?: string[]) {
  const ids = onlyIds ?? (await (async () => {
    const [queued, running] = await Promise.all([
      db.collection("agentJobs").where("status", "==", "queued").limit(5).get(),
      db.collection("agentJobs").where("status", "==", "running").limit(5).get(),
    ])
    return [...queued.docs, ...running.docs.filter((doc) => {
      const lease = doc.get("leaseUntil")
      return lease && typeof lease.toMillis === "function" && lease.toMillis() < Date.now()
    })].map((doc) => doc.id)
  })())
  const results: Array<{ id: string; status: string }> = []
  for (const id of ids) {
    // A run left over from earlier is only tried again while its task is still on.
    if (!onlyIds && await dropIfOff(db, id)) continue
    const job = await claimAgentJob(id, 280_000)
    if (!job) continue
    results.push({ id, status: await processAgentJob(job, origin, secret) })
  }
  return results
}

/** Writes how a run went to the run, the automation's counts, and an email when asked for. */
export async function finishAutomationRun(scope: AutomationScope, outcome: { ok: boolean; error?: string }) {
  const { db } = adminServices()
  const runRef = db.collection("automationRuns").doc(scope.runId)
  const run = await runRef.get()
  const automation = await db.collection(TASKS).doc(scope.projectId).get()
  if (!run.exists || !automation.exists) return
  const project = { ...(automation.data() as Project), id: automation.id }
  const answer = String(run.get("answer") || "")
  const actions = (run.get("actions") ?? []) as string[]
  const blocked = (run.get("blocked") ?? []) as string[]
  const failed = !outcome.ok || run.get("outcome") === "failed"
  const stated = Number(/Result:\s*(\d+)/i.exec(answer)?.[1])
  const count = Number.isFinite(stated) ? stated : actions.length
  const result = automationTemplate(project)?.result ?? "changes made"
  const report = answer.replace(/\n?Result:\s*\d+[\s\S]*$/i, "").trim()
  const summary = failed ? outcome.error || "Gaia couldn't finish this run." : `${count} ${result}.${report ? ` ${report}` : ""}`
  const status: AutomationRun["status"] = failed ? "failed" : "successful"

  await db.runTransaction(async (transaction) => {
    const current = await transaction.get(automation.ref)
    const stats = (current.get("automationStats") ?? {}) as NonNullable<Project["automationStats"]>
    transaction.update(automation.ref, {
      automationStats: {
        ...stats,
        successful: (stats.successful ?? 0) + (failed ? 0 : 1),
        failed: (stats.failed ?? 0) + (failed ? 1 : 0),
        actions: (stats.actions ?? 0) + (failed ? 0 : count),
        lastError: failed ? summary.slice(0, 300) : "",
        waiting: 0,
      },
      updatedAt: FieldValue.serverTimestamp(),
    })
    transaction.set(runRef, {
      status, summary: summary.slice(0, 4000), count: failed ? 0 : count, result,
      durationMs: Math.max(0, Date.now() - (Date.parse(String(run.get("at") || "")) || Date.now())),
    }, { merge: true })
  })
  // A small line says why Gaia is speaking; then it reports in its own words.
  await saveMessages(db, automation.ref, [
    { id: `run-${scope.runId}-start`, role: "assistant", note: true, content: run.get("trigger") === "manual" ? "Someone pressed Run now" : "Scheduled run" },
    {
      id: `run-${scope.runId}`, role: "assistant",
      content: [
        failed ? (outcome.error ? `I couldn't finish this run. ${summary}` : "I couldn't finish this run.") : report || (count ? `Done: ${count} ${result}.` : "I ran this, and there was nothing to change."),
        blocked.length ? `I skipped these, because I'm not allowed to do them:\n${blocked.map((line) => `- ${line}`).join("\n")}` : "",
      ].filter(Boolean).join("\n\n"),
    },
  ])
  await notify(db, project, status, summary, blocked)
}

/** Emails whoever looks after the automation, when its settings ask for it. */
async function notify(db: Firestore, project: Project, status: AutomationRun["status"], summary: string, blocked: string[] = []) {
  const settings = project.automation ?? {}
  const ownerUid = String((project as { ownerUid?: unknown }).ownerUid || "")
  const wanted = status === "successful" ? settings.notifySuccess === true : settings.notifyFailure !== false
  if (!wanted || !ownerUid) return
  try {
    const person = await db.collection("users").doc(ownerUid).get()
    // The task's owner, while they are VisualCNS or on the company's team.
    if (person.get("role") !== "superadmin" && !worksAt(person.data() ?? {}, project.companyId)) return
    // Their own switch in notification settings covers every task.
    if ((status === "failed" || status === "waiting") && person.get(`taskNotifications.${status}.email`) === false) return
    const sender = await loadSender(db)
    const to = String(person.get("email") || "")
    if (!sender || !EMAIL_PATTERN.test(to)) return
    const title = project.title || "Automation"
    const subject = `${title}: ${status === "waiting" ? "waiting for approval" : status}`
    const text = [summary, blocked.length ? `\nBlocked:\n${blocked.map((line) => `- ${line}`).join("\n")}` : ""].join("")
    const html = brandedEmail(markdownToHtml(text), subject, sender.brand, sender.from, undefined)
    await postEmail(sender, `automation-${project.id}-${Date.now()}`, { to: [to], subject, text, html })
  } catch (error) {
    console.error("Couldn't email about an automation run", error)
  }
}
