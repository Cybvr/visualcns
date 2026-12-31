import type { CSSProperties, ReactNode } from "react"
import Image from "next/image"

import { cn } from "@/lib/utils"

/*
 * VisualCNS product marks: two translucent shapes whose overlap darkens.
 * `isolation` keeps the multiply blend inside the mark, so it looks the same
 * on light and dark backgrounds. Size them with a className, like an icon.
 */

type MarkProps = { className?: string; title?: string; strokeWidth?: number }

const blend: CSSProperties = { mixBlendMode: "multiply" }
// Matching stroke rounds the corners of the pointed shapes.
const round = { strokeWidth: 7, strokeLinejoin: "round" as const }

function Mark({ className, title, children }: MarkProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      style={{ isolation: "isolate" }}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {children}
    </svg>
  )
}

export function HomeMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <path d="M13 46 50 14 87 46V78Q87 88 77 88H23Q13 88 13 78Z" fill="#ff9650" style={blend} />
      <rect x="38" y="53" width="24" height="35" rx="5" fill="#ff507c" style={blend} />
    </Mark>
  )
}

export function NewChatMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <rect x="12" y="22" width="66" height="66" rx="14" fill="#19c8ff" style={blend} />
      <path d="M34 65 38 47 74 11Q78 7 82 11L89 18Q93 22 89 26L53 62Z" fill="#8a5cff" style={blend} />
    </Mark>
  )
}

export function GaiaSidebarMark(props: MarkProps) {
  const leaf = "M0 35V23Q0 0 25 0H39V9Q39 35 14 35Z"
  return (
    <Mark {...props}>
      <path d={leaf} transform="translate(10 14)" fill="#55dcba" />
      <path d={leaf} transform="translate(51 14)" fill="#19c8ff" />
      <path d={leaf} transform="translate(10 52)" fill="#19c8ff" />
      <path d={leaf} transform="translate(51 52)" fill="#8a5cff" />
    </Mark>
  )
}

/** Sites: two overlapping page cards. */
export function SitesMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <rect x="12" y="20" width="56" height="44" rx="9" fill="#19c8ff" style={blend} />
      <rect x="32" y="38" width="56" height="44" rx="9" fill="#1830ff" style={blend} />
    </Mark>
  )
}

/** Marketing: a play arrow made of two overlapping halves. */
export function MarketingMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <path d="M20 14 L80 46 L20 58 Z" fill="#ff7a1a" stroke="#ff7a1a" {...round} style={blend} />
      <path d="M20 42 L80 54 L20 86 Z" fill="#ff4fa8" stroke="#ff4fa8" {...round} style={blend} />
    </Mark>
  )
}

/** Finance: a card with a coin over its corner. */
export function FinanceMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <rect x="10" y="20" width="62" height="44" rx="9" fill="#14b8a6" style={blend} />
      <circle cx="66" cy="64" r="22" fill="#ffb21a" style={blend} />
    </Mark>
  )
}

/** Inbox: a letter dropping into a tray. */
export function InboxMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <path d="M22 14 H78 V48 L50 64 L22 48 Z" fill="#ff4fa8" stroke="#ff4fa8" {...round} style={blend} />
      <path d="M12 52 H34 L42 64 H58 L66 52 H88 V78 A10 10 0 0 1 78 88 H22 A10 10 0 0 1 12 78 Z" fill="#1830ff" stroke="#1830ff" {...round} style={blend} />
    </Mark>
  )
}

/** Campaigns: a flag over its pole. */
export function ProjectsMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <path d="M12 28 Q12 18 22 18 H42 L52 30 H78 Q88 30 88 40 V78 Q88 88 78 88 H22 Q12 88 12 78 Z" fill="#8a5cff" style={blend} />
      <rect x="27" y="42" width="15" height="30" rx="4" fill="#19c8ff" style={blend} />
      <rect x="49" y="42" width="15" height="20" rx="4" fill="#ffb21a" style={blend} />
    </Mark>
  )
}

/** Library: books standing on a shelf, one leaning. */
export function LibraryMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <rect x="12" y="16" width="20" height="70" rx="5" fill="#ff4f9a" style={blend} />
      <rect x="28" y="24" width="20" height="62" rx="5" fill="#ffb21a" style={blend} />
      <rect x="52" y="20" width="20" height="68" rx="5" transform="rotate(-16 62 54)" fill="#1f6bff" style={blend} />
    </Mark>
  )
}

export function CampaignsMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <rect x="16" y="12" width="14" height="78" rx="7" fill="#8a5cff" style={blend} />
      <path d="M24 16 H84 L70 36 L84 56 H24 Z" fill="#ffb21a" stroke="#ffb21a" {...round} style={blend} />
    </Mark>
  )
}

/** Schedules: a checklist. */
export function SchedulesMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <rect x="14" y="12" width="72" height="76" rx="14" fill="#19c8ff" style={blend} />
      <path d="m28 35 6 6 10-12m-16 34 6 6 10-12M55 35h16M55 63h16" fill="none" stroke="#1830ff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" style={blend} />
    </Mark>
  )
}

/** Bookings: a calendar page with a marked day. */
export function BookingsMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <rect x="14" y="20" width="72" height="66" rx="14" fill="#ff7a1a" style={blend} />
      <rect x="14" y="20" width="72" height="22" rx="11" fill="#ff3d7f" style={blend} />
      <path d="M34 12v16m32-16v16" fill="none" stroke="#ff3d7f" strokeWidth="8" strokeLinecap="round" />
      <circle cx="62" cy="64" r="9" fill="#fff" />
    </Mark>
  )
}

/** Contacts: two overlapping people. */
export function ContactsMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <circle cx="36" cy="38" r="24" fill="#ffc21a" style={blend} />
      <circle cx="60" cy="60" r="28" fill="#12c96a" style={blend} />
    </Mark>
  )
}

/** Plugins: a plug and its prongs. */
export function PluginsMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <path d="M36 13v24m28-24v24M50 74v13" fill="none" stroke="#8a5cff" strokeWidth="11" strokeLinecap="round" />
      <path d="M24 34h52v17a26 26 0 0 1-52 0Z" fill="#19c8ff" style={blend} />
      <rect x="19" y="32" width="62" height="11" rx="5.5" fill="#8a5cff" style={blend} />
    </Mark>
  )
}

/** eCommerce: a shopping bag with its handle over the top. */
export function EcommerceMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <rect x="18" y="34" width="60" height="54" rx="12" fill="#17c964" style={blend} />
      <path d="M34 42 V32 A16 16 0 0 1 66 32 V42" fill="none" stroke="#0aa2ff" strokeWidth={9} strokeLinecap="round" style={blend} />
    </Mark>
  )
}

/** Security: a shield with a lock block over it. */
export function SecurityMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <path d="M46 12 L78 23 V47 C78 68 64 82 46 89 C28 82 14 68 14 47 V23 Z" fill="#8a5cff" stroke="#8a5cff" {...round} style={blend} />
      <rect x="42" y="46" width="46" height="40" rx="9" fill="#3f63ff" style={blend} />
    </Mark>
  )
}

/** Compliance Search: a shield with a magnifier over it. */
export function ComplianceSearchMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <path d="M44 10 L76 21 V45 C76 66 62 82 44 89 C26 82 12 66 12 45 V21 Z" fill="#2f6bff" style={blend} />
      <circle cx="60" cy="52" r="20" fill="#22d3ee" style={blend} />
      <path d="M74 66 L88 80" stroke="#22d3ee" strokeWidth="10" strokeLinecap="round" style={blend} />
    </Mark>
  )
}

/** Insights: a trend line over a chart. */
export function InsightsMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <rect x="12" y="24" width="76" height="62" rx="14" fill="#55dcba" style={blend} />
      <path d="m22 63 19-17 14 8 25-33" fill="none" stroke="#3768ff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" style={blend} />
    </Mark>
  )
}

/** Market Research: three rising bars. */
export function MarketResearchMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <rect x="12" y="54" width="18" height="34" rx="5" fill="#8a5cff" style={blend} />
      <rect x="40" y="36" width="18" height="52" rx="5" fill="#19c8ff" style={blend} />
      <rect x="68" y="14" width="18" height="74" rx="5" fill="#ff7a1a" style={blend} />
    </Mark>
  )
}

/** Sentinel: a radar ring with a sweep and a contact. */
export function SentinelMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <circle cx="48" cy="50" r="32" fill="none" stroke="#6d5cff" strokeWidth="8" style={blend} />
      <path d="M48 50 L80 50 A32 32 0 0 1 64 78 Z" fill="#ffb21a" style={blend} />
      <circle cx="48" cy="50" r="11" fill="#12c96a" style={blend} />
    </Mark>
  )
}

/** ThesisAudit: a document with a magnifier over the corner. */
export function ThesisAuditMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <rect x="16" y="10" width="52" height="78" rx="9" fill="#3f63ff" style={blend} />
      <circle cx="64" cy="64" r="18" fill="#ff4fa8" style={blend} />
      <path d="M77 77 L89 89" stroke="#ff4fa8" strokeWidth="9" strokeLinecap="round" style={blend} />
    </Mark>
  )
}

/** Pasive's own logo, as supplied. */
export function PasiveMark({ className }: MarkProps) {
  return <Image src="/images/brands/pasive.png" alt="" width={32} height={32} className={cn(className, "object-contain")} />
}

/** A mark with the product name beside it. */
export function ProductLockup({ mark: MarkIcon, name, className, markClassName = "size-10", nameClassName = "text-2xl font-semibold tracking-tight" }: {
  mark: (props: MarkProps) => ReactNode
  name: string
  className?: string
  markClassName?: string
  nameClassName?: string
}) {
  return (
    <span className={`inline-flex items-center gap-3 ${className ?? ""}`}>
      <MarkIcon className={markClassName} />
      <span className={nameClassName}>{name}</span>
    </span>
  )
}
