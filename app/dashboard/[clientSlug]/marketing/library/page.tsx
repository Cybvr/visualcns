"use client"

import { mediaKindForUrl } from "@/lib/media"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { BadgeDollarSign, FileText, Image as ImageIcon, LibraryBig, Mail, Share2, type LucideIcon } from "lucide-react"
import { toast } from "sonner"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { useCompanyPage, useSectionCount } from "@/components/company/company-page-context"
import { useCompanyCampaignMedia, useCompanyFiles } from "@/components/company/sections/files-section"
import { EditSocialPostDialog } from "@/components/company/social-overview"
import { EditEmailDialog } from "@/components/company/sections/marketing-cards"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { EditAdDialog, FlowProjectContext, StepPage, copy, useFlow, type Act } from "@/components/company/sections/marketing-flow"
import { articleText, copyArticle, useArticles } from "@/components/company/sections/use-articles"
import { useProjects } from "@/components/company/sections/use-projects"
import { CollectionView, type CollectionColumn } from "@/components/dashboard/collection-view"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { MediaLightbox, type MediaLightboxItem } from "@/components/ui/media-lightbox"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { creativeStatus, watchCompanyCampaignCreatives, type CampaignCreative } from "@/lib/campaign-creatives"
import { useIsMobile } from "@/hooks/use-mobile"
import type { FlowState } from "@/lib/marketing-flow"

/** Marketing → Library: everything written or made for the company's marketing, in one list. */
export default function LibraryPage() {
  return <StepPage render={(flow) => <Library flow={flow} />} />
}

type Kind = "article" | "email" | "post" | "ad" | "media"
type Item = { key: string; id: string; kind: Kind; project?: string; type: string; title: string; text: string; status: string; imageUrl?: string; updatedMs: number; open: () => void }

const ICONS: Record<Kind, LucideIcon> = { article: FileText, email: Mail, post: Share2, ad: BadgeDollarSign, media: ImageIcon }
const TABS: { value: Kind | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "article", label: "Articles" },
  { value: "email", label: "Emails" },
  { value: "post", label: "Posts" },
  { value: "ad", label: "Ads" },
  { value: "media", label: "Media" },
]

type ProjectSelection = { kind: "email" | "ad"; id: string; project: { id: string; title: string } }
type Selection = ProjectSelection | { kind: "post"; id: string }

function LibraryEditor({ selection, onClose, onSaved }: {
  selection: ProjectSelection
  onClose: () => void
  onSaved: (flow: FlowState) => void
}) {
  const { flow, api, set, error, signedOut } = useFlow()
  const act: Act = async body => {
    const { flow: saved } = await api(body)
    set(saved)
    onSaved(saved)
  }
  const onOpenChange = (open: boolean) => { if (!open) onClose() }
  if (flow && selection.kind === "email") {
    const email = flow.emails?.find(item => item.id === selection.id)
    if (email) return <EditEmailDialog open email={email} flow={flow} act={act} onOpenChange={onOpenChange} />
  }
  if (flow && selection.kind === "ad") {
    const ad = flow.ads?.find(item => item.id === selection.id)
    if (ad) return <EditAdDialog open ad={ad} flow={flow} act={act} onOpenChange={onOpenChange} />
  }
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>{selection.project.title}</DialogTitle>
        <p role="status">{error || (signedOut ? "Please sign in again." : flow ? "This item is no longer available." : "Loading…")}</p>
      </DialogContent>
    </Dialog>
  )
}

function Library({ flow }: { flow: FlowState }) {
  const { set: setCompanyFlow } = useFlow()
  const { company, sections, sectionHref } = useCompanyPage()
  const router = useRouter()
  const phone = useIsMobile()
  const gaia = useOptionalAgent()
  const { articles, error, change } = useArticles(flow.articles?.ids)
  const { projects, error: projectError, reload } = useProjects({ includeLibrary: true })
  const canSeePosts = sections.some((item) => item.key === "social")
  const [posts, setPosts] = useState<CampaignCreative[]>([])
  const campaignMedia = useCompanyCampaignMedia()
  const files = useCompanyFiles(campaignMedia.urls)
  const [tab, setTab] = useState<Kind | "all">("all")
  const [editing, setEditing] = useState<Selection | null>(null)
  const [lightboxId, setLightboxId] = useState<string | null>(null)

  useEffect(() => {
    if (!canSeePosts) return
    return watchCompanyCampaignCreatives(company.id, (rows) => setPosts(rows.filter((row) => row.type === "text")), (caught) => console.error("Couldn't load posts", caught))
  }, [company.id, canSeePosts])

  const media = [...files.entries, ...campaignMedia.entries].filter((entry) => entry.lightbox)
  // The first project shares the live company flow. Include it only once.
  const runs = (projects ?? []).map((project) => ({
    id: project.id,
    title: project.title,
    run: project.flowId === company.id ? flow : project.library,
  }))
  const articleProjects = new Map<string, string[]>()
  for (const { title, run } of runs) {
    for (const id of run?.articles?.ids ?? []) {
      articleProjects.set(id, [...(articleProjects.get(id) ?? []), title])
    }
  }
  const projectItems = runs.flatMap(({ id, title, run }): Item[] => {
    if (!run) return []
    const updatedMs = Date.parse(run.updatedAt ?? "") || 0
    const project = { id, title }
    return [
      ...(run.emails ?? []).map((email): Item => ({
        key: `email-${id}-${email.id}`, id: email.id, kind: "email", type: "Email", project: title,
        title: email.subject || "No subject", text: email.body, status: email.sent ? "Sent" : "Draft",
        updatedMs, open: () => setEditing({ kind: "email", id: email.id, project }),
      })),
      ...(run.ads ?? []).map((ad): Item => ({
        key: `ad-${id}-${ad.id}`, id: ad.id, kind: "ad", type: "Ad", project: title,
        title: ad.headline || "Ad", text: ad.text, status: ad.launched ? "Launched" : "Draft",
        imageUrl: ad.image && mediaKindForUrl(ad.image) === "image" ? ad.image : undefined, updatedMs, open: () => setEditing({ kind: "ad", id: ad.id, project }),
      })),
    ]
  })
  const items: Item[] = [
    ...projectItems,
    ...(articles ?? []).map((item): Item => ({ key: `article-${item.id}`, id: item.id, kind: "article", type: "Article", project: articleProjects.get(item.id)?.join(", "), title: item.title, text: articleText(item.body), status: item.status, updatedMs: Date.parse(item.updatedAt) || 0, open: () => router.push(`${sectionHref("library")}/${item.id}`) })),
    ...posts.map((item): Item => ({ key: `post-${item.id}`, id: item.id, kind: "post", type: "Post", title: item.title || "Post", text: item.body ?? "", status: creativeStatus(item), imageUrl: item.mediaType === "image" ? item.mediaUrl : undefined, updatedMs: item.updatedAt?.toMillis() ?? item.createdAt?.toMillis() ?? 0, open: () => setEditing({ kind: "post", id: item.id }) })),
    ...media.map((entry): Item => ({ key: entry.key, id: entry.key, kind: "media", type: entry.lightbox!.type === "video" ? "Video" : "Image", title: entry.title, text: "", status: "", imageUrl: entry.imageUrl, updatedMs: entry.updatedMs, open: () => setLightboxId(entry.key) })),
  ]
  useSectionCount(items.length)

  return (
    <>
      <Tabs value={tab} onValueChange={(value) => setTab(value as Kind | "all")}>
        {/* The same underlined tabs as a project's page. */}
        <TabsList variant="line" className="flex h-auto! w-full justify-start gap-5 overflow-x-auto max-sm:justify-between max-sm:gap-3 p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TABS.filter((item) => item.value !== "post" || canSeePosts).map(({ value, label }) => (
            <TabsTrigger key={value} value={value} className="h-auto shrink-0 flex-none px-0 pb-2 group-data-[orientation=horizontal]/tabs:after:bottom-0">{label}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {error && <p role="alert" className="mt-3 text-destructive">{error}</p>}
      {projectError && <p role="alert" className="mt-3 text-destructive">{projectError}</p>}
      <CollectionView
        items={items.filter((item) => tab === "all" || item.kind === tab)}
        getKey={(item) => item.key}
        searchFields={(item) => [item.title, item.text, item.type, item.status, item.project ?? ""]}
        searchPlaceholder="Search the Library"
        viewKey="marketing-library"
        initialView="list"
        loading={(articles === null && !error) || (projects === null && !projectError)}
        sorts={[
          { value: "updated", label: "Updated", get: (item: Item) => item.updatedMs, ascLabel: "Oldest", descLabel: "Newest" },
          // The tabs and search cover the rest on phones.
          ...(phone ? [] : [{ value: "title", label: "Title", get: (item: Item) => item.title.toLowerCase(), ascLabel: "A-Z", descLabel: "Z-A" },
          { value: "type", label: "Type", get: (item: Item) => item.type, ascLabel: "A-Z", descLabel: "Z-A" }]),
        ]}
        defaultSort="updated"
        // The line under each title is just when it last changed.
        date={(item) => item.updatedMs || undefined}
        empty={{ icon: LibraryBig, title: "Nothing here yet", description: flow.research ? "Articles, emails, posts, ads and media show up here." : "Run Marketing and what it makes shows up here." }}
        card={(item) => {
          const Icon = ICONS[item.kind]
          return {
            title: item.title,
            imageUrl: item.imageUrl,
            imageAlt: item.title,
            icon: <Icon className="size-4 text-muted-foreground" aria-hidden="true" />,
            placeholder: <Icon className="size-8 text-muted-foreground/60" aria-hidden="true" />,
            onClick: item.open,
            ariaLabel: `Open ${item.title}`,
          }
        }}
        itemActions={(item) => ({
          noun: item.type.toLowerCase(),
          name: item.title,
          onOpen: item.open,
          extra: item.text ? (
            <>
              {gaia && <DropdownMenuItem onSelect={() => gaia.startChat(`Read the ${item.type.toLowerCase()} "${item.title}" in our Library. I want to work from it.`)}>Use in Gaia</DropdownMenuItem>}
              <DropdownMenuItem onSelect={() => {
                const article = articles?.find((row) => item.kind === "article" && row.id === item.id)
                if (article) copyArticle(article.title, article.body)
                else copy(`${item.title}\n\n${item.text}`)
              }}>Copy</DropdownMenuItem>
            </>
          ) : undefined,
          // The rest are deleted on their own pages.
          onDelete: item.kind === "article" ? async () => {
            try {
              await change({ action: "remove", id: item.id })
            } catch (caught) {
              toast.error(caught instanceof Error ? caught.message : "Couldn't delete that.")
            }
          } : undefined,
        })}
        columns={[
          { header: "Title", className: "max-w-md", cell: (item) => { const Icon = ICONS[item.kind]; return <span className="flex items-center gap-3">{item.imageUrl ? <img src={item.imageUrl} alt="" className="size-8 shrink-0 rounded-md object-cover" /> : <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}<span className="truncate">{item.title}</span></span> } },
          { header: "Project", cell: (item) => item.project ?? null },
          { header: "Type", cell: (item) => <span className="text-muted-foreground">{item.type}</span> },
          { header: "Status", cell: (item) => item.status ? <span className="rounded-full bg-muted px-2.5 py-0.5 surface-caption text-muted-foreground">{item.status}</span> : null },
        ] satisfies CollectionColumn<Item>[]}
      />
      {editing && (editing.kind === "post" ? (
        <EditSocialPostDialog editingPost={posts.find(post => post.id === editing.id)} onClose={() => setEditing(null)} />
      ) : (
        <FlowProjectContext.Provider value={editing.project}>
          <LibraryEditor selection={editing} onClose={() => setEditing(null)} onSaved={(saved) => {
            // The first project's run also backs the company-wide marketing pages.
            if (projects?.some(project => project.id === editing.project.id && project.flowId === company.id)) setCompanyFlow(saved)
            else void reload()
          }} />
        </FlowProjectContext.Provider>
      ))}
      <MediaLightbox items={media.map((entry): MediaLightboxItem => ({ id: entry.key, title: entry.title, url: entry.lightbox!.url, type: entry.lightbox!.type }))} activeId={lightboxId} onChange={setLightboxId} />
    </>
  )
}
