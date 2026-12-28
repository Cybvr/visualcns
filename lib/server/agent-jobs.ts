import { FieldValue, type Firestore } from "firebase-admin/firestore"

import { claimAgentJob, updateAgentJob, type AgentJob } from "@/lib/agent/jobs"
import { postToChat } from "@/lib/server/gaia-tasks"
import { tellHome } from "@/lib/server/gaia-home"

const ANSWER_MARKER = "␞::ngai-answer::"
const FAILED_LINE = "It was time for this, but I couldn't finish it. Ask me to try again whenever you like."

/** Gaia's words, without the markers the chat reads. */
function answerOf(raw: string) {
  const at = raw.indexOf(ANSWER_MARKER)
  return at === -1 ? "" : raw.slice(at + ANSWER_MARKER.length).split("\n␞::ngai-")[0].trim()
}

/** Why Gaia refused a job, in words. A page of HTML, e.g. from the host's own sign-in, is only named by its status. */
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

/** Carries out one claimed background job through Gaia. One that belongs to a chat posts its answer there. */
async function processAgentJob(db: Firestore, job: AgentJob, origin: string, secret: string) {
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
    if (job.chat) {
      const answer = answerOf(result)
      if (!answer) throw new Error("Gaia gave no answer.")
      await postToChat(db, job.chat, job.chat.messageId, answer)
      await tellHome(db, job.chat, { content: answer, state: "done" }).catch((error) => console.error("Couldn't tell the Gaia chat", error))
    }
    await updateAgentJob(job.id, { status: "succeeded", result: result.slice(-20000) })
    return "succeeded"
  } catch (error) {
    const message = error instanceof Error ? error.message : "Background agent run failed."
    const retryable = job.attempts < job.maxAttempts
    await updateAgentJob(job.id, retryable ? { status: "queued", lastError: message } : { status: "failed", lastError: message })
    if (job.chat && !retryable) await postToChat(db, job.chat, job.chat.messageId, FAILED_LINE)
    return retryable ? "queued" : "failed"
  }
}

/** Jobs left waiting, or cut off part way. */
export async function waitingJobs(db: Firestore) {
  const [queued, running] = await Promise.all([
    db.collection("agentJobs").where("status", "==", "queued").limit(20).get(),
    db.collection("agentJobs").where("status", "==", "running").limit(20).get(),
  ])
  return [...queued.docs, ...running.docs.filter((doc) => {
    const lease = doc.get("leaseUntil")
    return lease && typeof lease.toMillis === "function" && lease.toMillis() < Date.now()
  })]
}

/** Claims and carries out these jobs. */
export async function processAgentJobs(db: Firestore, origin: string, secret: string, ids: string[]) {
  const results: Array<{ id: string; status: string }> = []
  for (const id of ids) {
    const ref = db.collection("agentJobs").doc(id)
    // A run left over from the old schedules. It had limits of its own that are gone, so it never runs.
    if ((await ref.get()).get("automation")) {
      await ref.set({ status: "cancelled", updatedAt: FieldValue.serverTimestamp() }, { merge: true })
      continue
    }
    const job = await claimAgentJob(id, 280_000)
    if (!job) {
      // Cut off on its last try: say so in its chat rather than leave it silent.
      const left = (await ref.get()).data() as AgentJob | undefined
      if (left?.status === "failed" && left.chat) await postToChat(db, left.chat, left.chat.messageId, FAILED_LINE)
      continue
    }
    results.push({ id, status: await processAgentJob(db, job, origin, secret) })
  }
  return results
}
