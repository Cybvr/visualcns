"use client"

import { ImageIcon, Pause, Play, Square, X } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"

import { useOptionalCompanyPage } from "@/components/company/company-page-context"
import { EditAdDialog, useFlow } from "@/components/company/sections/marketing-flow"
import { CollectionView } from "@/components/dashboard/collection-view"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { SocialPostDialog } from "@/components/social/social-post-editor"
import { updateCampaignCreative, type CampaignCreative } from "@/lib/campaign-creatives"
import { campaignPlanFields, updateProject, type CampaignPlanFields, type Project } from "@/lib/projects"
import { tsToMillis } from "@/lib/timestamps"

const actions = ["Posts", "Ads", "Leads", "Outreach"] as const
type Action = typeof actions[number]
const tabs = ["Overview", ...actions] as const
type Tab = typeof tabs[number]
type Item = { id: string; label: string; detail?: string; thumbnail?: string; status?: string; date?: string }

/** How long the plan's edits settle before they are written to the campaign. */
const SAVE_AFTER_MS = 900

/**
 * A campaign's plan: the posts, ads, leads and outreach it will run, and the
 * settings around them. The tags, categories, dates and budget are stored on the
 * campaign itself, so they are still there after a reload.
 */
export function CampaignPlan({ project, posts, onPatched }: {
  project: Project
  posts: CampaignCreative[]
  /** Takes the saved plan up to the page, so it shows before the campaign reloads. */
  onPatched?: (patch: Partial<Project>) => void
}) {
  const { flow, error, act } = useFlow()
  const companyPage = useOptionalCompanyPage()
  const [tab, setTab] = useState<Tab>("Overview")
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [editingAdId, setEditingAdId] = useState<string | null>(null)
  const [editingPostId, setEditingPostId] = useState<string | null>(null)
  const editingPost = posts.find(post => post.id === editingPostId)
  const [selected, setSelected] = useState<string[]>([])
  const [goal, setGoal] = useState("")
  const [plan, setPlan] = useState<CampaignPlanFields>(() => campaignPlanFields(project))
  // What the campaign holds: the panel counts as unsaved until it differs from this.
  const [baseline, setBaseline] = useState(() => JSON.stringify(campaignPlanFields(project)))
  // The last values written, so a failed save can put the panel back.
  const savedPlan = useRef<CampaignPlanFields>(campaignPlanFields(project))
  const [planSaving, setPlanSaving] = useState(false)
  const [categoryOptions, setCategoryOptions] = useState<string[]>(() => campaignPlanFields(project).category)
  const [tagInput, setTagInput] = useState("")
  const [categoryInput, setCategoryInput] = useState("")
  const [addingCategory, setAddingCategory] = useState(false)
  const [audienceIds, setAudienceIds] = useState<string[]>([])
  const [query, setQuery] = useState("")
  const [count, setCount] = useState("25")
  const [email, setEmail] = useState("")
  const [message, setMessage] = useState("")
  const [phase, setPhase] = useState<"stopped" | "running" | "paused">("stopped")
  const locked = phase !== "stopped"
  const planDirty = JSON.stringify(plan) !== baseline
  // Read by the save timer and by leaving the tab, which must not drop an edit still settling.
  const latestPlan = useRef(plan)
  latestPlan.current = plan
  const latestDirty = useRef(planDirty)
  latestDirty.current = planDirty

  // No Save button: once the panel settles, write the plan onto the campaign.
  useEffect(() => {
    if (!planDirty || planSaving) return
    const timer = window.setTimeout(() => {
      const patch = plan
      setPlanSaving(true)
      updateProject(project.id, patch)
        .then(() => {
          savedPlan.current = patch
          setBaseline(JSON.stringify(patch))
          onPatched?.(patch)
        })
        .catch((saveError) => {
          console.error("Error saving campaign plan:", saveError)
          setPlan(savedPlan.current)
          setBaseline(JSON.stringify(savedPlan.current))
        })
        .finally(() => setPlanSaving(false))
    }, SAVE_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [onPatched, plan, planDirty, planSaving, project.id])

  // Leaving the tab before the plan settles still keeps what was typed.
  useEffect(() => {
    const campaignId = project.id
    return () => {
      if (!latestDirty.current) return
      updateProject(campaignId, latestPlan.current)
        .catch((saveError) => console.error("Error saving campaign plan on leaving:", saveError))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id])

  const fill = (patch: Partial<CampaignPlanFields>) => setPlan((current) => ({ ...current, ...patch }))

  const items: Record<Action, Item[]> = {
    Posts: posts.map(p => ({ id: "post-" + p.id, label: p.title || p.body || "Untitled post", detail: [p.status, p.body].filter(Boolean).join(" · "), thumbnail: p.mediaUrl, status: p.status, date: tsToMillis(p.createdAt) ? new Date(tsToMillis(p.createdAt)).toISOString() : undefined })),
    Ads: (flow?.ads ?? []).map(a => ({ id: "ad-" + a.id, label: a.headline, detail: a.text, thumbnail: a.image })),
    Leads: (flow?.customers ?? []).map(c => ({ id: "lead-" + c.id, label: c.name, detail: c.country })),
    Outreach: (flow?.people ?? []).filter(p => p.email).map(p => ({ id: "person-" + p.id, label: p.name, detail: p.email })),
  }
  const picked = (key: Action) => items[key].filter(i => selected.includes(i.id)).map(i => key === "Outreach" ? i.detail! : i.label)
  const publications = picked("Posts")
  const ads = picked("Ads")
  const recipients = Array.from(new Set([...picked("Outreach"), email.trim()].filter(Boolean)))
  const audience = (flow?.audiences ?? []).filter(item => audienceIds.includes(item.id)).map(item => item.name).join(", ")
  const summaries = {
    Posts: publications.length ? "Publish · " + publications.join(", ") : "",
    Ads: ads.length ? "Facebook ads · €" + (plan.budget || "0") + " total · " + audience + " · " + ads.join(", ") : "",
    Leads: [query.trim() && "Find " + count + " prospects · " + query, ...picked("Leads")].filter(Boolean).join(", "),
    Outreach: recipients.length ? "Email " + recipients.join(", ") + " · " + message : "",
  }
  const issues = {
    Posts: "",
    Ads: ads.length && (!(Number(plan.budget) > 0) || !audience.trim()) ? "Enter a budget and audience" : "",
    Leads: query.trim() && (!Number.isSafeInteger(Number(count)) || Number(count) < 1) ? "Enter a positive whole number" : "",
    Outreach: email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? "Check the email address" : recipients.length && !message.trim() ? "Write a message" : message.trim() && !recipients.length ? "Choose a recipient" : "",
  }
  const chosen = actions.filter(k => summaries[k])
  const ready = chosen.length > 0 && !actions.some(k => issues[k])
  const section = tab === "Overview" ? null : tab
  const field = (label: string, value: string, change: (s: string) => void, hint: string, type = "text") => (
    <label className="block space-y-2 text-sm font-semibold"><span>{label}</span>
      {type === "area" ? <Textarea placeholder={hint} value={value} onChange={e => change(e.target.value)} /> :
        <Input type={type} min={type === "number" ? 1 : undefined} placeholder={hint} value={value} onChange={e => change(e.target.value)} />}
    </label>
  )
  const addTag = () => {
    const next = tagInput.trim()
    if (next && !plan.tags.some(item => item.toLowerCase() === next.toLowerCase())) fill({ tags: [...plan.tags, next] })
    setTagInput("")
  }
  const removeTag = (tag: string) => fill({ tags: plan.tags.filter(item => item !== tag) })
  const toggleCategory = (category: string) => fill({
    category: plan.category.includes(category) ? plan.category.filter(item => item !== category) : [...plan.category, category],
  })
  const addCategory = () => {
    const next = categoryInput.trim()
    if (next) {
      const existing = categoryOptions.find(item => item.toLowerCase() === next.toLowerCase())
      const category = existing || next
      if (!existing) setCategoryOptions([...categoryOptions, category])
      if (!plan.category.includes(category)) fill({ category: [...plan.category, category] })
    }
    setCategoryInput("")
    setAddingCategory(false)
  }
  return (
    <div className="space-y-8 pb-8">
      <div className="flex items-center gap-2 md:hidden">
        <Button size="sm" variant="ghost" className="bg-muted hover:bg-muted/80" disabled={!locked && !ready} onClick={() => setPhase(phase === "running" ? "paused" : "running")}>{phase === "running" ? <><Pause className="size-4 text-amber-500" />Pause</> : <><Play className="size-4 text-emerald-600" />{phase === "paused" ? "Resume" : "Start"}</>}</Button>
        <Button size="icon" variant="ghost" className="bg-muted hover:bg-muted/80" aria-label="Stop automation" title="Stop automation" disabled={!locked} onClick={() => setPhase("stopped")}><Square className="size-4 text-red-500" /></Button>
      </div>
      <div className="flex snap-x snap-mandatory gap-6 overflow-x-auto border-b pb-6 md:hidden" aria-label="Automation results">
        {["New customers", "Qualified leads", "Website visits", "Revenue", "Acquisition cost"].map(label => <div key={label} className="w-[42%] shrink-0 snap-start space-y-1 md:w-auto"><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-semibold tracking-tight">—</p></div>)}
      </div>
      <div role="tablist" aria-label="Automation page" className="flex gap-6 border-b md:hidden">
        <button type="button" role="tab" aria-selected={!detailsOpen} onClick={() => setDetailsOpen(false)} className={`border-b-2 py-3 text-sm font-medium ${!detailsOpen ? "border-primary text-foreground" : "border-transparent text-muted-foreground"}`}>Content</button>
        <button type="button" role="tab" aria-selected={detailsOpen} onClick={() => setDetailsOpen(true)} className={`border-b-2 py-3 text-sm font-medium ${detailsOpen ? "border-primary text-foreground" : "border-transparent text-muted-foreground"}`}>Automation Details</button>
      </div>
      <div className="grid min-w-0 gap-8 md:grid-cols-[minmax(0,1fr)_minmax(220px,280px)]">
      <div className={`min-w-0 space-y-5 ${detailsOpen ? "max-md:hidden" : ""}`}>
      <div className="hidden grid-cols-2 gap-x-6 gap-y-5 border-b pb-6 md:grid lg:grid-cols-5" aria-label="Automation results">
        {["New customers", "Qualified leads", "Website visits", "Revenue", "Acquisition cost"].map(label => <div key={label} className="space-y-1"><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-semibold tracking-tight">—</p></div>)}
      </div>
      <div className="flex items-center gap-3 border-b">
      <nav aria-label="Automation plan" className="flex min-w-0 flex-1 items-stretch gap-5 overflow-x-auto">
        {tabs.map(k => <button key={k} aria-current={tab === k ? "page" : undefined} className={"border-b-2 py-3 text-sm font-medium " + (tab === k ? "border-primary" : "border-transparent text-muted-foreground hover:text-foreground")} onClick={() => setTab(k)}>{k}</button>)}
      </nav>
      <div className="hidden shrink-0 items-center gap-2 md:flex">
        <Button size="sm" variant="ghost" className="bg-muted hover:bg-muted/80" disabled={!locked && !ready} onClick={() => setPhase(phase === "running" ? "paused" : "running")}>{phase === "running" ? <><Pause className="size-4 text-amber-500" />Pause</> : <><Play className="size-4 text-emerald-600" />{phase === "paused" ? "Resume" : "Start"}</>}</Button>
        <Button size="icon" variant="ghost" className="bg-muted hover:bg-muted/80" aria-label="Stop automation" title="Stop automation" disabled={!locked} onClick={() => setPhase("stopped")}><Square className="size-4 text-red-500" /></Button>
      </div>
      </div>
      {tab === "Overview" && <>
        <fieldset disabled={locked} className="min-w-0">
        <div className="divide-y divide-border text-sm">
          {actions.map((action) => {
            const chosenItems = items[action].filter(item => selected.includes(item.id))
            const extra = action === "Leads" && query.trim() ? `Find ${count} prospects · ${query}` : action === "Outreach" && email.trim() ? email.trim() : ""
            return <section key={action} className="grid gap-3 py-5 first:pt-1 sm:grid-cols-[140px_minmax(0,1fr)]">
              <div className="flex items-baseline gap-2"><h3 className="font-semibold">{action}</h3><span className="text-xs text-muted-foreground">{chosenItems.length + (extra ? 1 : 0)}</span></div>
              <div className="min-w-0">
                {!chosenItems.length && !extra && <p className="text-muted-foreground">None selected</p>}
                <div className="space-y-3">{chosenItems.map(item => <div key={item.id} className="flex min-w-0 items-center gap-3">
                  {item.thumbnail ? <img src={item.thumbnail} alt="" className="size-10 shrink-0 rounded-md object-cover" onError={event => { event.currentTarget.style.visibility = "hidden" }} /> : <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"><ImageIcon className="size-4" /></span>}
                  <div className="min-w-0 flex-1"><p className="truncate font-medium">{item.label}</p>{action === "Outreach" && item.detail && <p className="truncate text-muted-foreground">{item.detail}</p>}</div>
                  {item.status && <Badge variant="secondary" className="shrink-0 rounded-full">{item.status}</Badge>}
                </div>)}</div>
                {extra && <p className={chosenItems.length ? "mt-3" : ""}>{extra}</p>}
                {action === "Outreach" && message.trim() && <p className="mt-3 whitespace-pre-wrap text-muted-foreground">{message}</p>}
                {issues[action] && <p className="mt-2 text-destructive">{issues[action]}</p>}
              </div>
            </section>
          })}
        </div>
      </fieldset></>}
      {section && <fieldset className="min-w-0 space-y-4">
        {section === "Outreach" && <h3 className="font-semibold">Email recipients</h3>}
        <CollectionView
          className=""
          items={items[section]}
          getKey={(item) => item.id}
          searchFields={(item) => [item.label]}
          searchPlaceholder={`Search ${section.toLowerCase()}`}
          viewKey={`automation-plan-${section.toLowerCase()}`}
          fixedView="list"
          keepTableOnMobile={section !== "Outreach"}
          hideToolbar
          loading={section !== "Posts" && !flow && !error}
          empty={{ icon: ImageIcon, title: error || "No saved items available" }}
          card={(item) => ({
            title: item.label,
            imageUrl: item.thumbnail,
            placeholder: <ImageIcon className="size-4 text-muted-foreground" />,
            selected: selected.includes(item.id),
            ...(section === "Outreach" ? { onClick: () => setSelected(ids => ids.includes(item.id) ? ids.filter(id => id !== item.id) : [...ids, item.id]) } : {}),
          })}
          columns={[
            { header: section === "Outreach" ? "Contact" : section === "Leads" ? "Lead" : section === "Ads" ? "Ad" : "Post", cell: (item) => <span className="flex min-w-0 items-center gap-3"><input aria-label={`Select ${item.label}`} type="checkbox" checked={selected.includes(item.id)} onClick={event => event.stopPropagation()} onChange={() => setSelected(ids => ids.includes(item.id) ? ids.filter(id => id !== item.id) : [...ids, item.id])} />{section === "Ads" || section === "Posts" ? <button type="button" aria-label={`Edit ${item.label}`} onClick={event => { event.stopPropagation(); if (section === "Ads") setEditingAdId(item.id.slice(3)); else setEditingPostId(item.id.slice(5)) }} className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded bg-muted text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">{item.thumbnail ? <img src={item.thumbnail} alt="" className="size-full object-cover" /> : <ImageIcon className="size-4" />}</button> : item.thumbnail ? <img src={item.thumbnail} alt="" className="size-10 shrink-0 rounded object-cover" onError={event => { event.currentTarget.style.visibility = "hidden" }} /> : <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground"><ImageIcon className="size-4" /></span>}<span className="min-w-0 truncate">{item.label}</span></span> },
            { header: "Status", cell: (item) => item.status ? <Badge variant="secondary" className="max-w-full truncate rounded-full">{item.status}</Badge> : <span className="text-muted-foreground">—</span> },
            { header: "Date", cell: (item) => <span className="text-muted-foreground">{item.date ? new Date(item.date).toLocaleDateString() : "—"}</span> },
          ]}
        />
        {section === "Leads" && <>
          {field("Find new prospects", query, setQuery, "e.g. Independent hotels in Budapest")}
          {field("Number of prospects", count, setCount, "25", "number")}
        </>}
        {section === "Outreach" && <>
          {field("Additional recipient", email, setEmail, "name@example.com", "email")}
          {field("Email message", message, setMessage, "Write your introduction", "area")}
        </>}
        {issues[section] && <p className="text-sm text-destructive">{issues[section]}</p>}
      </fieldset>}
      </div>
      <aside className={`min-w-0 ${detailsOpen ? "" : "max-md:hidden"}`}>
        <fieldset disabled={locked} className="space-y-3">
          <label className="block space-y-2 text-sm font-semibold">
            <span>Automation goal</span>
            <select value={goal} onChange={event => setGoal(event.target.value)} className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <option value="">Select a goal</option>
              <option value="Brand awareness">Brand awareness</option>
              <option value="Generate leads">Generate leads</option>
              <option value="Increase website traffic">Increase website traffic</option>
              <option value="Drive sales">Drive sales</option>
              <option value="Increase engagement">Increase engagement</option>
              <option value="Promote an event">Promote an event</option>
            </select>
          </label>
          <div className="space-y-2 border-b pb-3">
            <div className="flex items-center justify-between text-sm"><p className="font-semibold">Target audience</p>{companyPage?.company.slug && <Link href={`/dashboard/${encodeURIComponent(companyPage.company.slug)}/marketing/audiences`} className="text-primary hover:underline">+ New</Link>}</div>
            <div className="space-y-1">{(flow?.audiences ?? []).map(item => <label key={item.id} className="flex items-start gap-2 py-0.5 text-sm"><input className="mt-0.5" type="checkbox" checked={audienceIds.includes(item.id)} onChange={() => setAudienceIds(ids => ids.includes(item.id) ? ids.filter(id => id !== item.id) : [...ids, item.id])} />{item.name}</label>)}</div>
            {!flow ? <p className="text-sm text-muted-foreground">{error || "Loading audiences…"}</p> : !flow.audiences?.length && <p className="text-sm text-muted-foreground">No audiences yet. Add one in Marketing → Audiences.</p>}
          </div>
          {field("Total budget (€)", plan.budget, budget => fill({ budget }), "50", "number")}
          <div className="space-y-2 border-b pb-3">
            <div className="flex items-center justify-between text-sm"><span className="font-semibold">Categories</span><button type="button" onClick={() => setAddingCategory(true)} className="text-primary hover:underline">+ New</button></div>
            {categoryOptions.map(category => <label key={category} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={plan.category.includes(category)} onChange={() => toggleCategory(category)} />{category}</label>)}
            {!categoryOptions.length && !addingCategory && <p className="text-sm text-muted-foreground">No categories yet.</p>}
            {addingCategory && <Input autoFocus aria-label="New category" placeholder="Category name" value={categoryInput} onChange={event => setCategoryInput(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); addCategory() } if (event.key === "Escape") { setAddingCategory(false); setCategoryInput("") } }} onBlur={addCategory} />}
          </div>
          <div className="space-y-2 border-b pb-3">
            <div className="flex items-center justify-between text-sm"><label htmlFor="campaign-tags" className="font-semibold">Tags</label><span className="text-muted-foreground">{plan.tags.length} added</span></div>
            {plan.tags.length > 0 && <div className="flex flex-wrap gap-2">{plan.tags.map(item => <span key={item} className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-sm">{item}<button type="button" aria-label={`Remove ${item}`} onClick={() => removeTag(item)} className="rounded-full p-0.5 hover:bg-background"><X className="size-3.5" /></button></span>)}</div>}
            <Input id="campaign-tags" placeholder="Add a tag" value={tagInput} onChange={event => setTagInput(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); addTag() } }} />
            <p className="text-xs text-muted-foreground">Press Enter to add</p>
          </div>
          {field("Start date", plan.startDate, startDate => fill({ startDate }), "", "date")}
          {field("Finish date", plan.endDate, endDate => fill({ endDate }), "", "date")}
          <p role="status" className="text-xs text-muted-foreground">{planSaving ? "Saving…" : planDirty ? "Unsaved changes" : ""}</p>
        </fieldset>
      </aside>
      </div>
      {flow && editingAdId && flow.ads?.find(ad => ad.id === editingAdId) && <EditAdDialog ad={flow.ads.find(ad => ad.id === editingAdId)!} flow={flow} act={act} open onOpenChange={open => { if (!open) setEditingAdId(null) }} />}
      {editingPost && <SocialPostDialog open onOpenChange={open => { if (!open) setEditingPostId(null) }} title="Edit Post" initial={{ text: editingPost.body ?? "", image: editingPost.mediaUrl }} brand={{ name: companyPage?.company.name || "Your brand", logoUrl: companyPage?.company.logoUrl }} scheduledAt={editingPost.plannedPublishAt ?? ""} onScheduledAtChange={value => { void updateCampaignCreative(editingPost.id, { plannedPublishAt: value }) }} onSave={async draft => { await updateCampaignCreative(editingPost.id, { body: draft.text, mediaUrl: draft.image ?? "" }) }} />}
    </div>
  )
}
