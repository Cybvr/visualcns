"use client"

import { useContext, useEffect, useState, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import { Copy, Globe, Layers, Tag } from "lucide-react"
import { toast } from "sonner"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { useOptionalCompanyPage } from "@/components/company/company-page-context"

import { CampaignAds, CampaignAdsCount } from "@/components/company/sections/campaign-ads"
import { CampaignBrandContext, postMediaType } from "@/components/dashboard/campaign-creatives"
import { DateField, Pick, useCreatorBriefDraft } from "@/components/dashboard/creator-brief"
import { PostCard } from "@/components/dashboard/post-card"
import { TaskContent } from "@/components/dashboard/task-content"
import { SocialPostDialog, type SocialDraft } from "@/components/social/social-post-editor"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { BRIEF_GOALS, BRIEF_PLATFORMS, formatBriefDate, goalLabel, resolveOpenings } from "@/lib/campaign-brief"
import { formatClock, useCampaignClock } from "@/lib/campaign-clock"
import { creativeStatus, addCampaignCreative, deleteCampaignCreative, updateCampaignCreative, type CampaignCreative } from "@/lib/campaign-creatives"
import { renameProject, slugify, updateProject, type Project } from "@/lib/projects"
import { formatTimestamp, tsToMillis } from "@/lib/tasks"
import { cn } from "@/lib/utils"

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

/** A saved write-up as plain text: paragraphs and line breaks come back as new lines. */
function aboutText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/** When a post is headed for the feed — its publish or request time, else when it was last
 *  touched. The same order the Social page lists them in. */
function postTime(post: CampaignCreative) {
  const iso = post.publish?.publishedAt || post.publish?.scheduledAt || post.request?.scheduledAt
  const parsed = iso ? Date.parse(iso) : NaN
  return Number.isNaN(parsed) ? tsToMillis(post.updatedAt) || tsToMillis(post.createdAt) : parsed
}

/** The campaign's own page: its title and numbers, what Ngai noticed, how it is performing,
 *  the content queue, and the setup, activity and write-up in the panel beside it. */
export function CampaignBrief({
  project,
  canEdit,
  onPatched,
  stats,
  content = [],
  leadsView,
  adsView,
}: {
  project: Project
  /** The agency: edits everything. */
  canEdit: boolean
  onPatched?: (patch: Partial<Project>) => void
  /** The campaign's numbers, shown under its title. */
  stats?: { label: string; value: ReactNode }[]
  /** The campaign's written posts, shown in its content queue. */
  content?: CampaignCreative[]
  /** The campaign's leads list, shown under its Leads tab. */
  leadsView?: ReactNode
  /** The campaign's ads, shown under its Ads tab. */
  adsView?: ReactNode
}) {
  // Older write-ups are HTML; the plain-text field keeps their words and line breaks.
  const savedAbout = project.about?.trim() ? aboutText(project.about) : ""
  const [title, setTitle] = useState(project.title)
  const [about, setAbout] = useState(savedAbout)
  const [saving, setSaving] = useState(false)
  const agent = useOptionalAgent()
  const companyPage = useOptionalCompanyPage()
  const brand = useContext(CampaignBrandContext)
  const [noticeDismissed, setNoticeDismissed] = useState(false)
  const [metric, setMetric] = useState<"visits" | "leads" | "reach">("visits")
  const [mainTab, setMainTab] = useState<"content" | "leads" | "ads">("content")
  const [adsCount, setAdsCount] = useState(0)
  const [editingPost, setEditingPost] = useState<CampaignCreative | null>(null)
  useEffect(() => setTitle(project.title), [project.title])
  useEffect(() => setAbout(savedAbout), [savedAbout])
  const brief = useCreatorBriefDraft(project)
  const runningMs = useCampaignClock(project.id, project.status)
  const running = project.status === "in-progress"
  const savedOpenings = resolveOpenings(project.openings)
  const savedOpeningsKey = JSON.stringify(savedOpenings)
  const [openings, setOpenings] = useState(savedOpenings)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setOpenings(savedOpenings), [savedOpeningsKey])
  const openingsDirty = JSON.stringify(openings) !== savedOpeningsKey
  // An opening needs a role before it can be saved.
  const openingsReady = openings.every((opening) => opening.title.trim())
  const textDirty = title.trim() !== project.title || about !== savedAbout || openingsDirty
  const dirty = textDirty || brief.dirty

  // No Save button: once a change settles, write it. A pause of a moment keeps one
  // keystroke burst to a single write.
  const draftKey = JSON.stringify({ title, about, openings, brief: brief.draft })
  useEffect(() => {
    if (!canEdit || saving || !dirty || !title.trim() || !openingsReady) return
    const timer = window.setTimeout(() => { void save() }, 1200)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, canEdit])

  async function save(event?: FormEvent) {
    event?.preventDefault()
    if (!dirty || saving || !title.trim() || !openingsReady) return
    setSaving(true)
    try {
      const nextTitle = title.trim()
      if (nextTitle !== project.title) {
        await renameProject(project.id, nextTitle)
        onPatched?.({ title: nextTitle, slug: slugify(nextTitle) })
      }
      if (about !== savedAbout) {
        // The words are written by hand, so store them as simple paragraphs, never as markup.
        const nextAbout = about.trim() ? `<p>${escapeHtml(about.trim()).replace(/\r?\n/g, "<br />")}</p>` : ""
        await updateProject(project.id, { about: nextAbout })
        onPatched?.({ about: nextAbout })
      }
      if (openingsDirty) {
        const nextOpenings = openings.map((opening) => ({
          ...opening,
          title: opening.title.trim(),
          deliverables: opening.deliverables.trim(),
          // An emptied editor leaves "<p></p>", which would show as a blank block.
          details: opening.details.replace(/<[^>]+>|&nbsp;/g, "").trim() ? opening.details.trim() : "",
          questions: opening.questions.map((question) => question.trim()),
        }))
        await updateProject(project.id, { openings: nextOpenings })
        onPatched?.({ openings: nextOpenings })
      }
      if (brief.dirty) {
        const nextBrief = brief.toSave()
        await updateProject(project.id, { brief: nextBrief })
        onPatched?.({ brief: nextBrief })
      }
    } catch (error) {
      console.error("Error saving about:", error)
      toast.error("That didn't save.")
    } finally {
      setSaving(false)
    }
  }

  async function savePostEdit(draft: SocialDraft) {
    if (!editingPost) return
    const media = draft.image ?? ""
    await updateCampaignCreative(editingPost.id, {
      body: draft.text,
      mediaUrl: media,
      mediaType: media ? "image" : postMediaType(editingPost),
    })
    toast.success("Post saved")
  }

  const valueOf = (label: string) => stats?.find((item) => item.label.toLowerCase() === label.toLowerCase())?.value
  const leads = Number(valueOf("Leads") ?? 0)
  const posts = Number(valueOf("Social posts") ?? 0)
  const visits = Number(valueOf("Site visits") ?? 0)
  const queue = content.filter((item) => item.type === "text").sort((a, b) => postTime(b) - postTime(a))
  const inQueue = queue.filter((item) => creativeStatus(item) !== "Approved")
  const platforms = brief.draft.platform.split(" and ").map((name) => name.trim())
  const dates = brief.draft.postFrom || brief.draft.postTo
    ? [formatBriefDate(brief.draft.postFrom), formatBriefDate(brief.draft.postTo)].filter(Boolean).join(" – ")
    : ""
  const trackingLink = project.projectUrl ? `${project.projectUrl.replace(/\/$/, "")}?utm_source=campaign` : ""

  return (
    <form onSubmit={save} className="space-y-5">
      {/* Title and the one line that says what this campaign is. */}
      <div className="min-w-0">
        {canEdit ? (
          <Input
            id={`campaign-title-${project.id}`}
            aria-label="Campaign title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            className="product-title-field w-full"
          />
        ) : (
          <h2 className="truncate text-2xl font-semibold tracking-[-0.02em] text-foreground md:text-3xl">{project.title}</h2>
        )}
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
          <span className="truncate">{brief.draft.platform}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{goalLabel(brief.draft.goal)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{running ? `Running ${formatClock(runningMs)}` : "Not running"}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-8">
          {/* What Ngai noticed: one compact line above the numbers. */}
          {!noticeDismissed && (
            <section aria-label="Ngai noticed" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-full bg-primary/5 py-1.5 pl-4 pr-1.5">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">Ngai noticed</span>
              <p className="min-w-0 flex-1 truncate text-sm text-foreground">
                {visits > 0 && leads === 0
                  ? `${visits.toLocaleString()} people visited but nobody left their details. No lead form is linked.`
                  : `${leads} lead${leads === 1 ? "" : "s"} from ${visits.toLocaleString()} site visits.`}
              </p>
              <div className="flex shrink-0 items-center gap-1">
                <Button type="button" size="sm" className="rounded-full" onClick={() => agent?.setOpen(true)}>
                  {visits > 0 && leads === 0 ? "Add a lead form" : "Ask Ngai"}
                </Button>
                <Button type="button" size="sm" variant="ghost" className="rounded-full" onClick={() => setNoticeDismissed(true)}>Dismiss</Button>
              </div>
            </section>
          )}

          {/* The campaign's numbers, once each. */}
          <dl className="grid grid-cols-2 gap-y-4 sm:grid-cols-5 sm:divide-x sm:divide-border">
            <Stat label="Reach" value="—" note={`from ${brief.draft.platform}`} />
            <Stat label="Site visits" value={visits.toLocaleString()} note="all time" />
            <Stat label="Leads" value={leads.toLocaleString()} note={visits > 0 ? `${Math.round((leads / visits) * 100)}% conversion` : "no visits yet"} danger={visits > 0 && leads === 0} />
            <Stat label="Social posts" value={posts.toLocaleString()} note={`${inQueue.length} in queue`} />
            <Stat label="Spend" value="—" note="no budget set" />
          </dl>

          <section aria-label="Performance over time">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-[15px] font-semibold text-foreground">Performance over time</h3>
              <PillTabs value={metric} onChange={setMetric} tabs={(["visits", "leads", "reach"] as const).map((key) => ({ key, label: key[0].toUpperCase() + key.slice(1) }))} />
            </div>
            <Bars series={PERFORMANCE[metric]} />
            <p className="mt-3 text-xs text-muted-foreground">Sample shape. Real daily data would come from your site and Instagram.</p>
          </section>

          {/* The campaign's content, its leads and its ads, one tab each. */}
          <section aria-label="Content, leads and ads">
            {companyPage && <CampaignAdsCount onChange={setAdsCount} />}
            <Tabs value={mainTab} onValueChange={(value) => setMainTab(value as "content" | "leads" | "ads")} className="gap-0">
              <TabsList variant="line">
                <TabsTrigger value="content">Content <span className="text-xs tabular-nums opacity-70">{queue.length}</span></TabsTrigger>
                <TabsTrigger value="leads">Leads <span className="text-xs tabular-nums opacity-70">{leads}</span></TabsTrigger>
                <TabsTrigger value="ads">Ads <span className="text-xs tabular-nums opacity-70">{adsCount}</span></TabsTrigger>
              </TabsList>

              <TabsContent value="content" className="mt-4">
                <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><Layers className="size-4" aria-hidden="true" />{brief.draft.platform}</span>
                  {project.tags?.length ? <span className="inline-flex items-center gap-1.5"><Tag className="size-4" aria-hidden="true" />{project.tags.join(", ")}</span> : null}
                  {project.location ? <span className="inline-flex items-center gap-1.5"><Globe className="size-4" aria-hidden="true" />{project.location}</span> : null}
                </div>
                {queue.length === 0 ? (
                  <p className="py-6 text-sm text-muted-foreground">Nothing in this list yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {queue.map((post) => (
                      <QueuePost
                        key={post.id}
                        post={post}
                        brand={brand}
                        href={companyPage ? companyPage.sectionHref("social", { post: post.id }) : undefined}
                        onEdit={canEdit ? () => setEditingPost(post) : undefined}
                      />
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="leads" className="mt-4">
                {leadsView ?? <p className="py-6 text-sm text-muted-foreground">No leads yet.</p>}
              </TabsContent>

              <TabsContent value="ads" className="mt-4">
                {adsView ?? (companyPage ? (
                  <CampaignAds />
                ) : (
                  <div className="rounded-xl border border-border px-5 py-8">
                    <p className="text-sm font-medium text-foreground">No ads yet</p>
                    <p className="mt-1 text-sm text-muted-foreground">Ads written for this campaign will show here.</p>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Button type="button" size="sm" onClick={() => agent?.setOpen(true)}>Write ads with Ngai</Button>
                    </div>
                  </div>
                ))}
              </TabsContent>
            </Tabs>
          </section>
        </div>

        <aside aria-label="Campaign details" className="min-w-0 space-y-6 divide-y divide-border lg:sticky lg:top-4 [&>section+section]:pt-6">
          <section aria-label="Goal progress">
            <h3 className="text-[15px] font-semibold text-foreground">Goal progress</h3>
            <div className="mt-3 space-y-3">
              <GoalRow label="Site visits" value={visits.toLocaleString()} target="—" percent={visits > 0 ? 75 : 0} />
              <GoalRow label="Leads" value={leads.toLocaleString()} target={project.rosterTarget ? String(project.rosterTarget) : "—"} percent={project.rosterTarget ? (leads / Number(project.rosterTarget)) * 100 : 0} danger={leads === 0} />
            </div>
          </section>

          <section aria-label="Setup">
            <h3 className="text-[15px] font-semibold text-foreground">Setup</h3>
            <div className="mt-3 space-y-3">
              <div>
                <p className="text-xs text-muted-foreground">Platforms</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {BRIEF_PLATFORMS.filter((name) => !name.includes(" and ")).map((name) => {
                    const active = platforms.includes(name)
                    return (
                      <button
                        key={name}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => brief.set({ platform: name })}
                        aria-pressed={active}
                        className={cn(
                          "rounded-full border px-3 py-1 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none",
                          active ? "border-foreground bg-foreground text-background" : "border-border text-foreground hover:bg-muted",
                        )}
                      >
                        {active ? `${name} ✓` : `+ ${name}`}
                      </button>
                    )
                  })}
                </div>
              </div>

              {canEdit ? (
                <Pick label="Goal" value={brief.draft.goal} options={BRIEF_GOALS} onChange={(goal) => brief.set({ goal })} inline />
              ) : (
                <SetupRow label="Goal" value={goalLabel(brief.draft.goal)} />
              )}

              {canEdit ? (
                <>
                  <DateField label="Start date" value={brief.draft.postFrom} onChange={(postFrom) => brief.set({ postFrom })} inline />
                  <DateField label="End date" value={brief.draft.postTo} onChange={(postTo) => brief.set({ postTo })} inline />
                </>
              ) : (
                <SetupRow label="Dates" value={dates || "Not set, add an end date"} warn={!brief.draft.postTo} />
              )}

              <SetupRow label="Budget" value="—" />

              <div>
                <p className="text-xs text-muted-foreground">Tracking link</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate rounded-md bg-muted px-3 py-2 font-mono text-xs text-foreground">{trackingLink || "Not set"}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!trackingLink}
                    onClick={() => void navigator.clipboard?.writeText(trackingLink).then(() => toast.success("Tracking link copied"), () => toast.error("Couldn't copy the link."))}
                  >
                    <Copy className="size-3.5" aria-hidden="true" />
                    Copy
                  </Button>
                </div>
              </div>
            </div>
          </section>

          <section aria-label="Activity">
            <h3 className="text-[15px] font-semibold text-foreground">Activity</h3>
            <ul className="mt-3 space-y-3">
              <ActivityItem title={running ? "Campaign went live" : "Campaign is not running"} note={`${formatTimestamp(project.updatedAt)}`} />
              <ActivityItem title={`${inQueue.length} post${inQueue.length === 1 ? "" : "s"} in the queue`} note="Content" />
              <ActivityItem title="Campaign created" note={formatTimestamp(project.createdAt)} />
            </ul>
          </section>

          <section aria-label="About">
            <h3 className="text-[15px] font-semibold text-foreground">About</h3>
            {canEdit ? (
              <div className="mt-3">
                <Textarea
                  id={`campaign-about-${project.id}`}
                  aria-label="About campaign"
                  value={about}
                  onChange={(event) => setAbout(event.target.value)}
                  placeholder={ABOUT_PLACEHOLDER}
                  className="campaign-about-field"
                />
              </div>
            ) : project.about?.trim() ? (
              <div className="mt-3">
                <TaskContent value={project.about} className="text-[13px] text-foreground" />
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">Not written yet.</p>
            )}
          </section>
        </aside>
      </div>

      {editingPost && (
        <SocialPostDialog
          open
          onOpenChange={(open) => { if (!open) setEditingPost(null) }}
          title="Edit Post"
          initial={{ text: editingPost.body ?? "", image: editingPost.mediaUrl }}
          brand={{ name: brand.name, logoUrl: brand.logoUrl }}
          platform={platforms[0]?.toLowerCase()}
          onSave={savePostEdit}
        />
      )}
    </form>
  )
}

/** One of the campaign's numbers, flat on the page. */
function Stat({ label, value, note, danger }: { label: string; value: ReactNode; note?: string; danger?: boolean }) {
  return (
    <div className="min-w-0 sm:px-4 sm:first:pl-0">
      <dt className="truncate text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate text-xl font-semibold tabular-nums text-foreground">{value}</dd>
      {note ? <dd className={cn("truncate text-xs", danger ? "text-destructive" : "text-muted-foreground")}>{note}</dd> : null}
    </div>
  )
}

/** Rounded pill tabs, used for every tab row on this page. */
function PillTabs<K extends string>({ value, onChange, tabs }: { value: K; onChange: (key: K) => void; tabs: { key: K; label: string; count?: number }[] }) {
  return (
    <div role="tablist" className="flex flex-wrap items-center gap-1">
      {tabs.map((tab) => {
        const active = value === tab.key
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-full px-3 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {tab.label}
            {tab.count !== undefined && <span className={cn("text-xs tabular-nums", active ? "opacity-70" : "")}>{tab.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** A queued post by what it says: the caption, else its title. */
function captionOf(post: CampaignCreative) {
  return post.body?.trim() || post.title || "Untitled post"
}

/** Where a queued post stands: its scheduled slot, else its review status. */
function StatusPill({ post }: { post: CampaignCreative }) {
  const scheduled = Boolean(post.plannedPublishAt)
  return (
    <span
      className={cn(
        "inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs",
        scheduled ? "bg-primary/10 text-primary" : creativeStatus(post) === "Approved" ? "bg-muted text-muted-foreground" : "bg-amber-500/15 text-amber-700 dark:text-amber-400",
      )}
    >
      {scheduled ? "Scheduled" : creativeStatus(post)}
    </span>
  )
}

/** One queued post, drawn by the shared queue card. */
function QueuePost({ post, brand, href, onEdit }: { post: CampaignCreative; brand: { name: string; logoUrl?: string }; href?: string; onEdit?: () => void }) {
  function duplicate() {
    void addCampaignCreative(
      { agencyId: post.agencyId, companyId: post.companyId, projectId: post.projectId },
      {
        title: post.title || "Post",
        url: "",
        type: "text",
        kind: "content",
        body: post.body ?? "",
        postedBy: post.postedBy || "Founder",
        status: "Draft",
        ...(post.mediaUrl ? { mediaUrl: post.mediaUrl, mediaType: postMediaType(post) } : {}),
      },
    ).catch((error) => {
      console.error("Error duplicating post:", error)
      toast.error("Couldn't duplicate that post.")
    })
  }

  function remove() {
    void deleteCampaignCreative(post.id).catch((error) => {
      console.error("Error deleting post:", error)
      toast.error("Couldn't delete that post.")
    })
  }

  return (
    <PostCard
      brand={brand}
      onEdit={onEdit}
      onDuplicate={duplicate}
      onDelete={remove}
      post={{
        caption: captionOf(post),
        mediaUrl: post.mediaUrl,
        mediaType: postMediaType(post),
        scheduledAt: post.plannedPublishAt || post.publish?.scheduledAt,
        createdAt: tsToMillis(post.createdAt),
        status: <StatusPill post={post} />,
        href,
      }}
    />
  )
}

/** The sample shape behind the performance chart, until real daily numbers exist. */
const PERFORMANCE = {
  visits: [18, 30, 42, 58, 70, 84, 96],
  leads: [2, 6, 10, 16, 22, 27, 34],
  reach: [26, 38, 52, 64, 74, 86, 100],
} as const

function Bars({ series }: { series: readonly number[] }) {
  const max = Math.max(...series, 1)
  return (
    <div className="mt-4 flex h-40 items-end gap-3 border-b border-border" aria-hidden="true">
      {series.map((value, index) => (
        <div
          key={index}
          className="flex-1 rounded-t-md bg-primary"
          style={{ height: `${Math.max(6, Math.round((value / max) * 100))}%`, opacity: 0.25 + (index / Math.max(series.length - 1, 1)) * 0.65 }}
        />
      ))}
    </div>
  )
}

function GoalRow({ label, value, target, percent, danger }: { label: string; value: string; target: string; percent: number; danger?: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-foreground">{label}</span>
        <span className="shrink-0 tabular-nums text-foreground">{value} / {target}</span>
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", danger ? "bg-destructive" : "bg-primary")} style={{ width: danger ? "0.375rem" : `${Math.min(100, Math.max(0, percent))}%` }} />
      </div>
    </div>
  )
}

function SetupRow({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={cn("min-w-0 truncate text-right", warn ? "text-amber-700 dark:text-amber-400" : "text-foreground")}>{value}</span>
    </div>
  )
}

function ActivityItem({ title, note }: { title: string; note: string }) {
  return (
    <li>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground">{note}</p>
    </li>
  )
}

/** Shown in the empty write-up, so whoever fills it in knows what to cover. */
const ABOUT_PLACEHOLDER = "What it is, when and where, who it's for, and why it matters."
