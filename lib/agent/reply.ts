import type { AgentArtifact, AgentCampaignRun, AgentChoices, AgentForm, AgentMarketingRun, AgentMessage, AgentPlan, AgentTrailItem } from "@/components/agent/agent-context"
import type { HomeChatLink } from "@/lib/gaia-home"
import { FLOW_STEPS } from "@/lib/marketing-flow"

/*
 * Reads what /api/agent streams back. The chat uses it as the reply lands, and the
 * server when it does the work of a chat opened from the Gaia chat.
 */

/** Matches FORM_MARKER in the agent route. */
const FORM_MARKER = "\n␞::ngai-form::"

/** Match the markers in the agent route. */
const PLAN_MARKER = "\n␞::ngai-plan::"
const CHOICES_MARKER = "\n␞::ngai-choices::"
const RUN_MARKER = "\n␞::ngai-run::"

/** Takes the campaign run this reply started off the end. */
function splitRun(raw: string): { rest: string; run?: AgentCampaignRun } {
  const at = raw.indexOf(RUN_MARKER)
  if (at === -1) return { rest: raw }
  const rest = raw.slice(0, at)
  try {
    const spec = JSON.parse(raw.slice(at + RUN_MARKER.length))
    if (spec && typeof spec.id === "string" && typeof spec.label === "string") return { rest, run: { id: spec.id, label: spec.label, ...(spec.cards === true ? { cards: true } : {}), ...(spec.pictures === true ? { pictures: true } : {}) } }
  } catch {
    // Still streaming, or cut short.
  }
  return { rest }
}
const STEP_MARKER = "␞::ngai-step::"
const SAY_MARKER = "␞::ngai-say::"
const ANSWER_MARKER = "␞::ngai-answer::"
/** Gaia labelled the chat a task, because it will write there later. */
const TASK_MARKER = "␞::ngai-task::"
const ARTIFACT_MARKER = "\n␞::ngai-artifacts::"
const MARKETING_MARKER = "\n␞::ngai-marketing::"

/** Takes a Marketing run to confirm off the end of the reply. */
function splitMarketingRun(raw: string): { rest: string; marketingRun?: AgentMarketingRun } {
  const at = raw.indexOf(MARKETING_MARKER)
  if (at === -1) return { rest: raw }
  try {
    const spec = JSON.parse(raw.slice(at + MARKETING_MARKER.length))
    if (spec && typeof spec.website === "string" && spec.website) return { rest: raw.slice(0, at), marketingRun: { website: spec.website } }
  } catch {
    // Still streaming, or cut short: hide it until it is whole.
  }
  return { rest: raw.slice(0, at) }
}
const ARTIFACT_KINDS = ["document", "invoice", "contract"]

/** Takes the list of documents made this turn off the end of the reply. */
function splitArtifacts(raw: string): { rest: string; artifacts?: AgentArtifact[] } {
  const at = raw.indexOf(ARTIFACT_MARKER)
  if (at === -1) return { rest: raw }
  try {
    const list: unknown = JSON.parse(raw.slice(at + ARTIFACT_MARKER.length))
    const artifacts = Array.isArray(list)
      ? list.filter((item): item is AgentArtifact => Boolean(item) && ARTIFACT_KINDS.includes(item.kind) && typeof item.id === "string")
      : []
    return { rest: raw.slice(0, at), artifacts: artifacts.length ? artifacts : undefined }
  } catch {
    // Still streaming, or cut short: hide the list until it is whole.
    return { rest: raw.slice(0, at) }
  }
}

/** Splits the assistant's reply into its visible text and any trailing form, plan or choices spec. */
function splitForm(raw: string): { text: string; form?: AgentForm; plan?: AgentPlan; choices?: AgentChoices } {
  const found = ([FORM_MARKER, PLAN_MARKER, CHOICES_MARKER] as const)
    .map((marker) => ({ marker, at: raw.indexOf(marker) }))
    .filter((item) => item.at !== -1)
    .sort((a, b) => a.at - b.at)[0]
  if (!found) return { text: raw }
  const { marker, at } = found
  const text = raw.slice(0, at)
  try {
    const spec = JSON.parse(raw.slice(at + marker.length))
    if (marker === FORM_MARKER && spec && Array.isArray(spec.fields) && spec.fields.length) return { text, form: spec as AgentForm }
    if (marker === PLAN_MARKER && spec && Array.isArray(spec.steps) && spec.steps.length) return { text, plan: spec as AgentPlan }
    if (marker === CHOICES_MARKER && spec && Array.isArray(spec.options)) {
      const options = spec.options.filter((option: unknown): option is string => typeof option === "string" && Boolean(option.trim())).slice(0, 12)
      if (options.length) return { text, choices: { options, ...(spec.multiple ? { multiple: true } : {}) } }
    }
  } catch {
    // A truncated or malformed spec just leaves the text on its own.
  }
  return { text }
}

/** A Marketing run's lines, in the order they came. Undefined for any other reply. */
function readTrail(head: string): AgentTrailItem[] | undefined {
  if (!head.includes(SAY_MARKER)) return undefined
  const trail: AgentTrailItem[] = []
  const settle = () => { const last = trail[trail.length - 1]; if (last?.kind === "doing") last.kind = "did" }
  for (const [, kind, text] of head.matchAll(/␞::ngai-(step|say)::([^\n]*)\n/g)) {
    if (!text) continue
    settle()
    trail.push({ kind: kind === "say" ? "say" : "doing", text })
  }
  return trail
}

/** Pulls the progress lines out of the stream, and the answer once it starts. */
export function splitStream(raw: string): { steps: string[]; trail?: AgentTrailItem[]; answer: string } {
  const at = raw.indexOf(ANSWER_MARKER)
  const head = at === -1 ? raw : raw.slice(0, at)
  const steps = [...head.matchAll(/␞::ngai-step::([^\n]*)\n/g)].map((match) => match[1]).filter(Boolean)
  const trail = readTrail(head)
  if (at !== -1) return { steps, trail: trail?.map((item) => item.kind === "doing" ? { ...item, kind: "did" as const } : item), answer: raw.slice(at + ANSWER_MARKER.length) }
  // An older server sends the answer on its own, with no markers.
  return { steps, trail, answer: head.includes("␞::ngai-") ? "" : raw }
}

/** The chats a reply in the Gaia chat opened, or the cards under its greeting. Matches the agent route. */
export const HOME_MARKER = "\n␞::ngai-home::"

function splitHome(raw: string): { rest: string; chats?: HomeChatLink[]; prompts?: string[] } {
  const at = raw.indexOf(HOME_MARKER)
  if (at === -1) return { rest: raw }
  try {
    const { chats, prompts } = JSON.parse(raw.slice(at + HOME_MARKER.length)) as { chats?: HomeChatLink[]; prompts?: string[] }
    return { rest: raw.slice(0, at), ...(chats?.length ? { chats } : {}), ...(prompts?.length ? { prompts } : {}) }
  } catch {
    return { rest: raw.slice(0, at) }
  }
}

/** The words of an answer so far, without any spec at its end. */
export const visibleText = (answer: string) =>
  splitForm(splitMarketingRun(splitRun(splitArtifacts(splitHome(answer).rest).rest).rest).rest).text

/** A whole reply, as the message it becomes. */
export function readReply(raw: string): { message: Omit<AgentMessage, "id" | "role">; run?: AgentCampaignRun; labelled: boolean } {
  const { steps, trail, answer } = splitStream(raw)
  const labelled = raw.slice(0, Math.max(0, raw.indexOf(ANSWER_MARKER))).includes(TASK_MARKER)
  const { rest: withoutHome, chats, prompts } = splitHome(answer)
  const { rest: withoutArtifacts, artifacts } = splitArtifacts(withoutHome)
  const { rest: withoutRun, run } = splitRun(withoutArtifacts)
  const { rest, marketingRun } = splitMarketingRun(withoutRun)
  const { text, form, plan, choices } = splitForm(rest)
  const content = text.trim() ? text : plan ? "Here's what I'll do." : marketingRun ? "Ready when you are." : "I did not catch that. Could you rephrase?"
  return {
    message: { content, ...(trail ? { trail } : steps.length ? { steps } : {}), ...(form ? { form } : {}), ...(plan ? { plan } : {}), ...(choices ? { choices } : {}), ...(marketingRun ? { marketingRun } : {}), ...(artifacts ? { artifacts } : {}), ...(chats ? { chats } : {}), ...(prompts ? { prompts } : {}) },
    ...(run ? { run } : {}), labelled,
  }
}

/** The chat as the model reads it, with what lives outside the text spelled out. */
export const replyPayload = (history: AgentMessage[]) => history.map(({ id, role, content: c, images: im, files: fl, mentions: mn, plan, marketingRun, runStep, artifacts: made, note, links, prompts, chats }) => ({
    role,
    content: [
      note ? (id.startsWith("run-") ? c : `Settings change: ${c}`) : plan ? `${c}\n\nProposed plan: ${plan.title}\n${plan.steps.map((item, index) => `${index + 1}. ${item}`).join("\n")}` : c,
      runStep && FLOW_STEPS[runStep.number - 1] ? `Campaign step "${FLOW_STEPS[runStep.number - 1].key}" ${runStep.ok ? "done" : "not done"}${runStep.projectId ? `, campaign id ${runStep.projectId}` : ""}.` : "",
      marketingRun ? `Offered a Marketing run for ${marketingRun.website}, with a Start button that opens the Marketing page to run it.` : "",
      made?.length ? `Created: ${made.map((item) => `${item.kind} "${item.title}" (id ${item.id})`).join(", ")}` : "",
      prompts?.length ? `Suggested replies: ${prompts.join(", ")}.` : "",
      links?.length ? `Buttons under this message: ${links.map((item) => item.label).join(", ")}.` : "",
      chats?.length ? `Chats linked here: ${chats.map((item) => `"${item.title}" for ${item.company} (chat id ${item.id}, company id ${item.companyId})`).join(", ")}.` : "",
    ].filter(Boolean).join("\n\n"),
    ...(im?.length ? { images: im } : {}),
    ...(fl?.length ? { files: fl } : {}),
    ...(mn?.length ? { mentions: mn } : {}),
  }))
