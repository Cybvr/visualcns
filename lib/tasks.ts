import { Timestamp } from "firebase/firestore"

import type { AgentMessage } from "@/components/agent/agent-context"
import { auth } from "./firebase"
import type { Project } from "./projects"

/**
 * A task: a chat with Gaia plus its settings. Saved in agentConversations and
 * reached only through /api/tasks, which keeps a private one to its owner.
 * It has the fields of a project that the schedule and status helpers read.
 */
export type Task = Pick<Project, "id" | "companyId" | "client" | "title" | "description" | "status" | "isArchived" | "automation" | "automationStats" | "timerStartedAt" | "createdAt" | "updatedAt"> & {
  ownerUid: string
  /** Open to the company's team, not only its owner. */
  shared: boolean
  /** Whether the person looking owns it. */
  mine: boolean
}

export type TaskPatch = Partial<Pick<Task, "title" | "description" | "automation" | "isArchived" | "shared">> & { messages?: AgentMessage[] }

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const user = auth.currentUser
  if (!user) throw new Error("Please sign in again.")
  const response = await fetch(path, {
    method,
    cache: "no-store",
    headers: { Authorization: `Bearer ${await user.getIdToken()}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const result = await response.json().catch(() => ({})) as T & { error?: string }
  if (!response.ok) throw new Error(result.error || "Something went wrong. Please try again.")
  return result
}

type WireTask = Omit<Task, "createdAt" | "updatedAt"> & { createdAt: number; updatedAt: number }
const fromWire = (task: WireTask): Task => ({ ...task, createdAt: Timestamp.fromMillis(task.createdAt), updatedAt: Timestamp.fromMillis(task.updatedAt) })
const path = (id: string) => `/api/tasks/${encodeURIComponent(id)}`

export async function getTasks(companyId: string) {
  return (await call<{ tasks: WireTask[] }>(`/api/tasks?companyId=${encodeURIComponent(companyId)}`)).tasks.map(fromWire)
}

export async function getTask(id: string) {
  const { task, messages } = await call<{ task: WireTask; messages: AgentMessage[] }>(path(id))
  return { task: fromWire(task), messages }
}

export async function createTask(data: Pick<Task, "companyId"> & Partial<Pick<Task, "title" | "description" | "automation">>) {
  return fromWire((await call<{ task: WireTask }>("/api/tasks", "POST", data)).task)
}

export async function updateTask(id: string, patch: TaskPatch) {
  return fromWire((await call<{ task: WireTask }>(path(id), "PATCH", patch)).task)
}

export const deleteTask = (id: string) => call<{ ok: boolean }>(path(id), "DELETE")
