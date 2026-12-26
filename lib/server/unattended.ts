/*
 * What Gaia may do when it works at an agreed time and nobody is watching. It stays
 * inside one company, never sends, publishes, pays or deletes, and only makes so many
 * changes. Everything it makes is a draft for a person to check. Checked on the
 * server before each tool call.
 */

export type UnattendedChat = {
  uid: string
  companyId: string
  chatId: string
  /** The id its message gets in the chat. */
  messageId: string
  /** The platform's own company, which is the only one with Leads. */
  ownerCompany: boolean
}

const MAX_CHANGES = 25
const READ_TOOLS = ["query_workspace", "workspace_summary", "read_file", "client_overview"]
export const CHANGE_TOOLS = ["update_record", "create_document", "save_draft"]
/** Anything else, such as sending, publishing or deleting, is refused. */
export const UNATTENDED_TOOLS = new Set([...READ_TOOLS, ...CHANGE_TOOLS])

const WRITABLE = ["leads", "customers", "storeProducts"]

/** Identity, money and publishing are never changed. */
const LOCKED_FIELDS = new Set([
  "id", "companyId", "createdAt", "createdBy",
  "price", "compareAt", "sales", "amount", "lineItems", "status", "isArchived", "doNotCall",
])

/** Why a tool call isn't allowed, or null when it is. */
export function refusal(chat: UnattendedChat, name: string, args: Record<string, unknown>, changesSoFar: number): string | null {
  if (!UNATTENDED_TOOLS.has(name)) return `${name} needs the person there.`
  if (!CHANGE_TOOLS.includes(name)) return null
  if (changesSoFar >= MAX_CHANGES) return `The limit of ${MAX_CHANGES} changes was reached.`
  if (name === "update_record") {
    const collection = String(args.collection || "")
    if (!WRITABLE.includes(collection) || (collection === "leads" && !chat.ownerCompany)) return `${collection} can't be changed while the person is away.`
    let patch: unknown
    try { patch = JSON.parse(String(args.patchJson || "{}")) } catch { return null }
    const locked = Object.keys((patch ?? {}) as object).filter((key) => LOCKED_FIELDS.has(key.split(".")[0]))
    if (locked.length) return `${locked.join(", ")} can't be changed while the person is away.`
  }
  return null
}

/** What Gaia is told before it starts. */
export const unattendedText = (chat: UnattendedChat) => [
  "You agreed to do something at this time, and it is now that time. The person isn't here, so never ask questions first or wait for answers: do the work, then write your message to them. It is posted in this chat as it is, so write it like a normal message: what you did or found, and anything they should look at. Keep it short.",
  `Work only on this company's records (companyId ${chat.companyId}). Never send, publish, delete, pay or launch anything, and never say you did.`,
  `You may change ${chat.ownerCompany ? "leads, " : ""}customers and products, save drafts with save_draft, and write documents. At most ${MAX_CHANGES} changes.`,
  "If something you need is blocked, say so and carry on with the rest.",
].join("\n")
