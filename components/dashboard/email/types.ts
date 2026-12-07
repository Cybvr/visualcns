import type { EmailTemplateRecord } from "@/lib/email-templates-store"
import type { EmailContactList } from "@/lib/email-lists"
import type { EmailMessageRecord, EmailRecipient } from "@/lib/email-messages"

export type EmailTab = "inbox" | "updates" | "drafts" | "templates" | "messages" | "bin" | "lists"
export type EmailMessageKind = "transactional" | "marketing"

export type EmailTemplate = Omit<EmailTemplateRecord, "companyId" | "createdBy"> & Partial<Pick<EmailTemplateRecord, "companyId" | "createdBy">>
export type SentMessage = Omit<EmailMessageRecord, "companyId" | "createdBy"> & { companyId?: string }
export type ContactList = Omit<EmailContactList, "companyId" | "createdBy"> & Partial<Pick<EmailContactList, "companyId" | "createdBy">>

export type EmailLabel = {
  id: string
  name: string
  type: "system" | "user"
  backgroundColor?: string
  textColor?: string
}

export type ReceivedMessage = {
  id: string
  unread?: boolean
  labelIds?: string[]
  threadId?: string | null
  from: string
  to: string[]
  cc?: string[]
  bcc?: string[]
  subject: string
  createdAt: string | null
  messageId?: string | null
  html?: string | null
  text?: string | null
  /** Short body preview from the inbox list; the full body loads when the message opens. */
  snippet?: string | null
  headers?: Record<string, string> | null
  attachments?: ReceivedAttachment[]
}

export type ReceivedAttachment = { id: string; filename: string; contentType: string; size: number }

export type EmailContact = {
  email: string
  label: string
  name: string
  companyId?: string
}

export type EmailRecipientRecord = EmailRecipient
