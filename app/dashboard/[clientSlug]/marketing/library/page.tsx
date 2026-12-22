"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { BadgeDollarSign, FileText, Image as ImageIcon, LibraryBig, Loader2, Mail, Share2, type LucideIcon } from "lucide-react"
import { toast } from "sonner"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { useCompanyPage, useSectionCount } from "@/components/company/company-page-context"
import { useCompanyCampaignMedia, useCompanyFiles } from "@/components/company/sections/files-section"
import { StepPage, copy, useFlow } from "@/components/company/sections/marketing-flow"
import { articleText, copyArticle, useArticles } from "@/components/company/sections/use-articles"
import { CollectionView, type CollectionColumn } from "@/components/dashboard/collection-view"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { MediaLightbox, type MediaLightboxItem } from "@/components/ui/media-lightbox"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { creativeStatus, watchCompanyCampaignCreatives, type CampaignCreative } from "@/lib/campaign-creatives"
import type { FlowState } from "@/lib/marketing-flow"

/** Marketing → Library: everything written or made for the company's marketing, in one list. */
export default function LibraryPage() {
  return <StepPage render={(flow) => <Library flow={flow} />} />
}

type Kind = "article" | "email" | "post" | "ad" | "media"
type Item = { key: string; id: string; kind: Kind; type: string; title: string; text: string; status: string; imageUrl?: string; updatedMs: number; open: () => void }

const ICONS: Record<Kind, LucideIcon> = { article: FileText, email: Mail, post: Share2, ad: BadgeDollarSign, media: ImageIcon }
const TABS: { value: Kind | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "article", label: "Articles" },
  { value: "email", label: "Emails" },
  { value: "post", label: "Posts" },
  { value: "ad", label: "Ads" },
  { value: "media", label: "Media" },
]

function Library({ flow }: { flow: FlowState }) {
  const { company, sections, sectionHref } = useCompanyPage()
  const router = useRouter()
  const gaia = useOptionalAgent()
  const { api, set } = useFlow()
  const { articles, error, change } = useArticles(flow.articles?.ids)
  const canSeePosts = sections.some((item) => item.key === "social")
  const [posts, setPosts] = useState<CampaignCreative[]>([])
  const campaignMedia = useCompanyCampaignMedia()
  const files = useCompanyFiles(campaignMedia.urls)
  const [tab, setTab] = useState<Kind | "all">("all")
  const [lightboxId, setLightboxId] = useState<string | null>(null)
  const [writing, setWriting] = useState(false)

  useEffect(() => {
    if (!canSeePosts) return
    return watchCompanyCampaignCreatives(company.id, (rows) => setPosts(rows.filter((row) => row.type === "text")), (caught) => console.error("Couldn't load posts", caught))
  }, [company.id, canSeePosts])

  const media = [...files.entries, ...campaignMedia.entries].filter((entry) => entry.lightbox)
  const runMs = Date.parse(flow.updatedAt ?? "") || 0
  const items: Item[] = [
    ...(articles ?? []).map((item): Item => ({ key: `article-${item.id}`, id: item.id, kind: "article", type: "Article", title: item.title, text: articleText(item.body), status: item.status, updatedMs: Date.parse(item.updatedAt) || 0, open: () => router.push(`${sectionHref("library")}/${item.id}`) })),
    ...(flow.emails ?? []).map((item): Item => ({ key: `email-${item.id}`, id: item.id, kind: "email", type: "Email", title: item.subject || "No subject", text: item.body, status: item.sent ? "Sent" : "Draft", updatedMs: runMs, open: () => router.push(sectionHref("outreach")) })),
    ...posts.map((item): Item => ({ key: `post-${item.id}`, id: item.id, kind: "post", type: "Post", title: item.title || "Post", text: item.body ?? "", status: creativeStatus(item), imageUrl: item.mediaType === "image" ? item.mediaUrl : undefined, updatedMs: item.updatedAt?.toMillis() ?? item.createdAt?.toMillis() ?? 0, open: () => router.push(sectionHref("social")) })),
    ...(flow.ads ?? []).map((item): Item => ({ key: `ad-${item.id}`, id: item.id, kind: "ad", type: "Ad", title: item.headline || "Ad", text: item.text, status: item.launched ? "Launched" : "Draft", imageUrl: item.image, updatedMs: runMs, open: () => router.push(sectionHref("ads")) })),
    ...media.map((entry): Item => ({ key: entry.key, id: entry.key, kind: "media", type: entry.lightbox!.type === "video" ? "Video" : "Image", title: entry.title, text: "", status: "", imageUrl: entry.imageUrl, updatedMs: entry.updatedMs, open: () => setLightboxId(entry.key) })),
  ]
  useSectionCount(items.length)
  const count = (value: Kind | "all") => value === "all" ? items.length : items.filter((item) => item.kind === value).length

  /** A new article opens on its own page, ready to type in. */
  async function create() {
    try {
      const id = await change({ action: "save", title: "Untitled article" })
      router.push(`${sectionHref("library")}/${id}`)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't start an article.")
    }
  }

  async function write() {
    if (writing) return
    setWriting(true)
    try {
      set((await api({ action: "run", step: "articles" })).flow)
      setTab("article")
      toast.success("Articles written.")
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't write the articles.")
    } finally {
      setWriting(false)
    }
  }

  return (
    <>
      <Tabs value={tab} onValueChange={(value) => setTab(value as Kind | "all")}>
        <TabsList className="max-w-full justify-start overflow-x-auto [scrollbar-width:none]">
          {TABS.filter((item) => item.value !== "post" || canSeePosts).map(({ value, label }) => (
            <TabsTrigger key={value} value={value}>{label} <span className="ml-1 text-xs text-muted-foreground">{count(value)}</span></TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      <CollectionView
        items={items.filter((item) => tab === "all" || item.kind === tab)}
        getKey={(item) => item.key}
        searchFields={(item) => [item.title, item.text, item.type, item.status]}
        searchPlaceholder="Search the Library"
        viewKey="marketing-library"
        initialView="list"
        loading={articles === null && !error}
        sorts={[
          { value: "updated", label: "Updated", get: (item) => item.updatedMs },
          { value: "title", label: "Title", get: (item) => item.title.toLowerCase(), ascLabel: "A-Z", descLabel: "Z-A" },
          { value: "type", label: "Type", get: (item) => item.type, ascLabel: "A-Z", descLabel: "Z-A" },
        ]}
        defaultSort="updated"
        actions={flow.research ? (
          <Button type="button" variant="outline" size="sm" disabled={writing} onClick={() => void write()}>
            {writing && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}{writing ? "Writing..." : "Write 3 articles"}
          </Button>
        ) : undefined}
        createAction={{ label: "New article", onClick: () => void create() }}
        empty={{ icon: LibraryBig, title: "Nothing here yet", description: flow.research ? "Articles, emails, posts, ads and media show up here." : "Run Marketing and what it makes shows up here." }}
        card={(item) => {
          const Icon = ICONS[item.kind]
          return {
            title: item.title,
            subtitle: [item.type, item.status].filter(Boolean).join(" · "),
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
          { header: "Type", cell: (item) => <span className="text-muted-foreground">{item.type}</span> },
          { header: "Status", cell: (item) => item.status ? <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">{item.status}</span> : null },
        ] satisfies CollectionColumn<Item>[]}
      />
      <MediaLightbox items={media.map((entry): MediaLightboxItem => ({ id: entry.key, title: entry.title, url: entry.lightbox!.url, type: entry.lightbox!.type }))} activeId={lightboxId} onChange={setLightboxId} />
    </>
  )
}
