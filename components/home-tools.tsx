"use client"
import { Check, ChevronDown, FileText, Globe, LayoutTemplate, MessageCircle, Mic, Shapes, ShoppingBag, Tag, TrendingUp } from "lucide-react"

export const audiences = ["Office catering", "Birthday orders"] as const

export const tools = [
  { name: "Competitors", icon: TrendingUp, task: "Competitors", drafts: [
    "Nearby bakeries in Lekki post daily menus on Instagram, though few list corporate delivery days or invoicing on their website.",
    "Most competitors post decorated cakes without stating how many days in advance parents need to order.",
  ] },
  { name: "Audience", icon: Tag, task: "Audience", drafts: [
    "Office managers in Lekki ordering Friday treats for their teams who need a single invoice and a reliable delivery time.",
    "Parents and party planners preparing for Saturday parties who want Friday pickup and personalised cupcakes.",
  ] },
  { name: "Search", icon: Globe, task: "Search", drafts: [
    "Where can I order cupcakes for an office in Lekki?\nBella Bakes delivers boxes of 12 to Lekki offices on Fridays. Order by Wednesday for a single invoice.",
    "Can I pick up personalised cupcakes in Lekki for a Saturday party?\nSend the birthday name by Wednesday and collect your box on Friday.",
  ] },
  { name: "Website", icon: LayoutTemplate, task: "Website", drafts: [
    "Four of the last six office enquiries asked about delivery. Add: “Friday office deliveries in Lekki. Send your team size and address by Wednesday for a delivery window and one invoice.”",
    "Five of the last six party enquiries asked when to order. Add: “Order by Wednesday with the birthday name and collect on Friday.”",
  ] },
  { name: "Email", icon: FileText, task: "Email", drafts: [
    "Subject: Cupcakes for Friday’s team meeting?\n\nHi, we bake cupcakes in Lekki and deliver boxes of 12 to offices on Fridays with one invoice. How many people should we plan for?",
    "Subject: Personalised cupcakes for Saturday’s party\n\nHi, we’re taking orders for personalised cupcakes until Wednesday for Friday pickup. What name should we put on the box?",
  ] },
  { name: "Social", icon: MessageCircle, task: "Social", drafts: [
    "Fresh out of the oven in Lekki. Send us your team headcount by Wednesday and we’ll deliver Friday treats to your office on one invoice.",
    "Every cupcake piped with the birthday child’s name. Order by Wednesday for Friday pickup in Lekki.",
  ] },
  { name: "Order form", icon: ShoppingBag, task: "Order form", drafts: [
    "Friday office box (12 cupcakes). Collect number of boxes, Lekki office address, delivery contact and billing email.",
    "Birthday box (12 cupcakes). Collect name in icing, number of boxes, pickup contact and preferred Friday collection time.",
  ] },
  { name: "Ad", icon: Shapes, task: "Ad", drafts: [
    "Friday cupcakes for your office in Lekki, delivered in boxes of 12 with one invoice. Send your team size by Wednesday.",
    "Personalised cupcakes for Saturday’s party. Order by Wednesday and pick up on Friday in Lekki.",
  ] },
  { name: "Newsletter pitch", icon: Mic, task: "Newsletter pitch", drafts: [
    "A short behind-the-scenes piece on how a Lekki bakery packs and delivers Friday office orders across the neighbourhood.",
    "A feature for your Lekki weekend guide covering how personalised birthday boxes are prepared each Friday.",
  ] },
]

export type Drafts = Record<number, string>

export function HomeTools({ audience, edits, onEdit, active, onSelect }: {
  audience: number
  edits: Drafts
  onEdit: (id: number, value: string) => void
  active: number
  onSelect: (id: number) => void
}) {

  const tool = tools[active]
  const value = edits[active] ?? tool.drafts[audience]
  return (
    <div className="rounded-2xl border bg-card p-4 text-card-foreground shadow-sm sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-2 text-sm">
        <span className="font-semibold">{audiences[audience]}</span>
      </div>
      <div className="relative">
        <label htmlFor="bakery-tool" className="sr-only">Choose a section</label>
        <tool.icon aria-hidden className="pointer-events-none absolute left-3 top-3 size-5 text-primary" />
        <select id="bakery-tool" value={active} onChange={e => onSelect(Number(e.target.value))}
          className="h-11 w-full cursor-pointer appearance-none rounded-xl border bg-background pl-10 pr-8 font-semibold">
          {tools.map(({name}, i) => <option key={name} value={i}>{name}</option>)}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-3 size-5" />
      </div>
      <label className="sr-only" htmlFor="bakery-copy">{tool.task}</label>
      <textarea id="bakery-copy" className="mt-4 min-h-48 w-full resize-y rounded-xl bg-muted p-4 leading-relaxed outline-primary"
        value={value} maxLength={1200} onChange={e => onEdit(active, e.target.value)} />
      <div className="mt-2 flex items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-1 text-muted-foreground">
          {value === tool.drafts[audience] ? null : <><Check className="size-4" />Edited</>}
        </span>
        <button className="text-primary hover:underline disabled:opacity-40" disabled={value === tool.drafts[audience]}
          onClick={() => onEdit(active, tool.drafts[audience])}>Reset draft</button>
      </div>
    </div>
  )
}
