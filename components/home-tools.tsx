"use client"
import { Check, ChevronDown, FileText, Globe, LayoutTemplate, MessageCircle, Mic, Shapes, ShoppingBag, Tag, TrendingUp } from "lucide-react"

export const audiences = ["Office teams", "Birthday parties"] as const

export const tools = [
  { name: "Growth", icon: TrendingUp, task: "Find the person who orders", drafts: [
    "Start with office managers at companies in Lekki. Ask how many people come in on Fridays and when their team takes a break.",
    "Start with party planners in Lekki. Ask which venues they use and whether they need individually boxed treats for guests.",
  ] },
  { name: "Brand", icon: Tag, task: "Give the offer a name", drafts: [
    "The Friday Break. Fresh cupcakes for the whole team, with one invoice for the office.",
    "The Birthday Box. A dozen little cakes, each with the birthday child’s name in icing.",
  ] },
  { name: "AEO/SEO", icon: Globe, task: "Answer a question people search for", drafts: [
    "Where can I order cupcakes for my team in Lekki?\nBella Bakes delivers boxes of 12 to offices in Lekki on Fridays. Order by Wednesday for a single invoice.",
    "Can I pick up personalised cupcakes in Lekki before a Saturday party?\nYes. Send the birthday name by Wednesday and collect your box from Bella Bakes on Friday.",
  ] },
  { name: "Sites", icon: LayoutTemplate, task: "Put the missing detail on the website", drafts: [
    "Friday office deliveries in Lekki\nTell us your team size and office address by Wednesday. We’ll confirm the delivery window and send one invoice.",
    "Friday pickup for Saturday parties\nTell us the birthday name by Wednesday. We’ll have your cakes boxed and ready for collection on Friday.",
  ] },
  { name: "Content", icon: FileText, task: "Write a short email", drafts: [
    "Subject: Something sweet for Friday’s team meeting?\n\nHi, we bake cupcakes just down the road in Lekki. We can deliver boxes of 12 on Friday and send one invoice. How many people should we plan for?",
    "Subject: A little extra for Saturday’s party\n\nHi, we’re taking orders for personalised cupcakes until Wednesday. What name would you like us to write in icing?",
  ] },
  { name: "Social", icon: MessageCircle, task: "Turn a bakery photo into a post", drafts: [
    "Fresh from the oven in Lekki. Tag the teammate who always organises Friday treats. Send us your headcount by Wednesday and we’ll deliver to your office.",
    "See that little swirl of icing? That’s where the birthday name goes. Order by Wednesday for Friday pickup in Lekki.",
  ] },
  { name: "eCommerce", icon: ShoppingBag, task: "Prepare the order form", drafts: [
    "Friday office box · 12 cupcakes\nAsk for the number of boxes, office address in Lekki, delivery contact and billing email.",
    "Birthday box · 12 cupcakes\nAsk for the name in icing, number of boxes, pickup contact and preferred Friday collection time.",
  ] },
  { name: "Product Marketing", icon: Shapes, task: "Draft the ad", drafts: [
    "Friday treats for the whole office. Order cupcakes by the dozen, delivered in Lekki with one invoice. Send your team size by Wednesday.",
    "Their name in icing on every cupcake. Order a dozen by Wednesday and pick them up in Lekki on Friday, ready for Saturday’s party.",
  ] },
  { name: "PR and Comms", icon: Mic, task: "Pitch the story to a local newsletter", drafts: [
    "Would your readers like to meet the Lekki bakers behind the Friday office run? Come along as we pack the first orders and deliver them to local teams.",
    "Planning a guide to birthday parties in Lekki? We’d love to show your readers how we pipe a child’s name onto a dozen cupcakes.",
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
        <span className="text-muted-foreground">Sample draft</span>
      </div>
      <div className="relative">
        <label htmlFor="bakery-tool" className="sr-only">Choose a marketing tool</label>
        <tool.icon aria-hidden className="pointer-events-none absolute left-3 top-3 size-5 text-primary" />
        <select id="bakery-tool" value={active} onChange={e => onSelect(Number(e.target.value))}
          className="h-11 w-full cursor-pointer appearance-none rounded-xl border bg-background pl-10 pr-8 font-semibold">
          {tools.map(({name}, i) => <option key={name} value={i}>{name}</option>)}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-3 size-5" />
      </div>
      <label className="mt-5 block font-semibold" htmlFor="bakery-copy">{tool.task}</label>
      <textarea id="bakery-copy" className="mt-2 min-h-48 w-full resize-y rounded-xl bg-muted p-4 leading-relaxed outline-primary"
        value={value} maxLength={1200} onChange={e => onEdit(active, e.target.value)} />
      <div className="mt-2 flex items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-1 text-muted-foreground">
          {value === tool.drafts[audience] ? "Edit Gaia’s draft" : <><Check className="size-4" />Edited in this demo</>}
        </span>
        <button className="text-primary hover:underline disabled:opacity-40" disabled={value === tool.drafts[audience]}
          onClick={() => onEdit(active, tool.drafts[audience])}>Reset draft</button>
      </div>
    </div>
  )
}
