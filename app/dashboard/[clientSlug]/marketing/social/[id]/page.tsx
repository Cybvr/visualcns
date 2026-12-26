"use client"

import { useEffect, useRef, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Check } from "lucide-react"
import { toast } from "sonner"

import { useCompanyPage } from "@/components/company/company-page-context"
import { ItemMissing, ItemPage, ItemRowButton, SheetRows, useItemDraft, useItemRoute } from "@/components/company/item-page"
import { formatWhen, PublishPostDialog } from "@/components/company/publish-post-dialog"
import { FlowProjectContext, useFlow } from "@/components/company/sections/marketing-flow"
import { SocialIcon } from "@/components/company/social-icon"
import { BottomSheet, SheetAction } from "@/components/ui/bottom-sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { creativeStatus, watchCompanyCampaignCreatives, type CampaignCreative } from "@/lib/campaign-creatives"
import { mediaKindForUrl } from "@/lib/media"
import { platformLabel } from "@/lib/social"
import { useSocialAccounts } from "@/lib/social-client"

/** One social post, on its own page. */
export default function SocialPostPage() {
  const { project } = useItemRoute("social")
  return (
    <FlowProjectContext.Provider value={project ? { id: project, title: "" } : null}>
      <LoadedPost />
    </FlowProjectContext.Provider>
  )
}

function LoadedPost() {
  const { company } = useCompanyPage()
  const { id } = useParams<{ id: string }>()
  const route = useItemRoute("social")
  const [posts, setPosts] = useState<CampaignCreative[] | null>(null)
  const [opened, setOpened] = useState(false)
  useEffect(() => watchCompanyCampaignCreatives(company.id, (rows) => setPosts(rows.filter((row) => row.type === "text")), () => setPosts([])), [company.id])
  // Marketing's own list knows a post by the id it had in the run.
  const post = posts?.find((item) => item.id === id) ?? posts?.find((item) => item.marketingPostId === id)
  const ready = id === "new" || Boolean(post)
  // Once open it stays open, so deleting it doesn't flash an error on the way out.
  useEffect(() => { if (ready) setOpened(true) }, [ready])
  if (ready || opened) return <PostEditor key={`${route.project}:${id}`} openId={post?.id ?? id} posts={posts ?? []} />
  return <ItemMissing route={route} loading={!posts} message="This post isn't here any more." />
}

function PostEditor({ openId, posts }: { openId: string; posts: CampaignCreative[] }) {
  const { company } = useCompanyPage()
  const router = useRouter()
  const route = useItemRoute("social")
  const { flow, api, set } = useFlow()
  const { info, error, loading, request } = useSocialAccounts(company.id)
  const [id, setId] = useState(openId)
  // Read after a first save in the same tap, when the page hasn't drawn with the new id yet.
  const latestId = useRef(openId)
  const currentId = () => latestId.current
  const post = posts.find((item) => item.id === id)
  const { draft, dirty, change, markSaved } = useItemDraft({
    title: post?.title ?? "", body: post?.body ?? "", image: post?.mediaUrl ?? "",
    accountIds: post?.plannedAccountIds ?? post?.request?.accountIds ?? [] as string[], at: post?.plannedPublishAt ?? "",
  })
  const [choosing, setChoosing] = useState<"accounts" | "time" | null>(null)
  const [scheduling, setScheduling] = useState(false)

  const accounts = (info?.accounts ?? []).filter((account) => account.status !== "disconnected")
  const nameOf = (account: (typeof accounts)[number]) => account.name || account.username || platformLabel(account.platform)
  const chosen = accounts.filter((account) => draft.accountIds.includes(account.id))
  const publish = post?.publish && !["failed", "cancelled"].includes(post.publish.state) ? post.publish : undefined
  const sentAt = publish?.scheduledAt || publish?.publishedAt
  const waiting = Boolean(post?.request) && post?.status !== "Approved"
  const needsApproval = !publish && info?.role === "client" && !info.canPublish

  const patch = (body: Record<string, unknown>) => request<{ creativeId: string }>("posts", { method: "PATCH", body: { companyId: company.id, ...body } })
  const words = { title: draft.title, body: draft.body, mediaUrl: draft.image, mediaType: draft.image ? mediaKindForUrl(draft.image) : "image" }

  async function save() {
    const { creativeId } = await patch({ ...(id === "new" ? { marketingProjectId: route.project } : { creativeId: id }), ...words, plannedAccountIds: draft.accountIds, plannedPublishAt: draft.at })
    if (id === "new") {
      latestId.current = creativeId
      setId(creativeId)
      window.history.replaceState(null, "", route.hrefFor(creativeId))
    }
    markSaved(draft)
    // The run that wrote it keeps its own copy.
    if (post?.marketingPostId && flow?.social?.posts.some((item) => item.id === post.marketingPostId)) {
      await api({ action: "social", id: post.marketingPostId, title: draft.title, text: draft.body, image: draft.image, scheduledAt: draft.at }).then(({ flow: next }) => set(next)).catch(() => undefined)
    }
  }

  async function sendForApproval() {
    try {
      await patch({ creativeId: id, askApproval: true, scheduledAt: draft.at ? new Date(draft.at).toISOString() : "" })
      toast.success("Sent to your company admin for approval.")
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't send the post.")
    }
  }

  return (
    <>
      <ItemPage
        noun="Social post"
        status={publish ? "Shared" : waiting ? "Waiting for approval" : post ? creativeStatus(post) : "Draft"}
        banner={publish ? { text: ["Shared to Social scheduler", sentAt && new Date(sentAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })].filter(Boolean).join(" · "), onOpen: () => setScheduling(true) } : undefined}
        draft={draft}
        onChange={change}
        dirty={dirty}
        onSave={save}
        saved={id !== "new"}
        titlePlaceholder="Post title"
        bodyPlaceholder="Write your post"
        titleMax={200}
        bodyMax={3000}
        video
        preview={{ kind: "post", brand: { name: company.name, logoUrl: company.logoUrl }, title: draft.title, body: draft.body, image: draft.image }}
        rows={(
          <>
            <ItemRowButton label="Post to" placeholder="Choose account" value={chosen.map(nameOf).join(", ")} onClick={() => setChoosing("accounts")} />
            <ItemRowButton label="Schedule" placeholder="Date and time" value={formatWhen(draft.at)} onClick={() => setChoosing("time")} />
          </>
        )}
        main={publish ? { label: "Open in social scheduler", onClick: () => setScheduling(true) }
          : needsApproval ? { label: "Send for approval", onClick: () => void sendForApproval() }
          : { label: "Send to social scheduler", onClick: () => setScheduling(true) }}
        shareId={post?.shareId}
        onShareChange={async (anyone) => { await patch({ creativeId: id, anyone }) }}
        onDuplicate={async () => {
          const { creativeId } = await patch({ ...words, plannedAccountIds: draft.accountIds, marketingProjectId: post?.marketingProjectId || route.project })
          router.push(route.hrefFor(creativeId))
        }}
        onMove={async (marketingProjectId) => {
          await patch({ creativeId: currentId(), marketingProjectId })
          router.replace(route.hrefFor(currentId(), marketingProjectId, false))
        }}
        onDelete={info?.role === "manager" ? async () => { await request("posts", { method: "DELETE", body: { companyId: company.id, creativeId: id, remove: true } }) } : undefined}
        route={route}
        projectId={post?.marketingProjectId ?? ""}
        id={id}
      />
      <BottomSheet open={choosing === "accounts"} onOpenChange={(open) => { if (!open) setChoosing(null) }} title="Post to">
        {!accounts.length ? <p role="status">{loading ? "Loading accounts" : error || "No social accounts connected yet. Connect them in Plugins."}</p> : (
          <>
            <SheetRows>
              {accounts.map((account) => {
                const on = draft.accountIds.includes(account.id)
                return <SheetAction key={account.id} icon={<SocialIcon platform={account.platform} />} aria-pressed={on} trailing={on ? <Check aria-hidden="true" /> : undefined} onClick={() => change({ accountIds: on ? draft.accountIds.filter((item) => item !== account.id) : [...draft.accountIds, account.id] })}>{nameOf(account)}</SheetAction>
              })}
            </SheetRows>
            <Button type="button" className="mt-4 w-full" onClick={() => setChoosing(null)}>Done</Button>
          </>
        )}
      </BottomSheet>
      <BottomSheet open={choosing === "time"} onOpenChange={(open) => { if (!open) setChoosing(null) }} title="Schedule">
        <Input type="datetime-local" aria-label="Date and time" value={draft.at} onChange={(event) => change({ at: event.target.value })} />
        <Button type="button" className="mt-5 w-full" onClick={() => setChoosing(null)}>Done</Button>
        {draft.at && <button type="button" className="mt-2 min-h-11 w-full outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => { change({ at: "" }); setChoosing(null) }}>Clear</button>}
      </BottomSheet>
      <PublishPostDialog post={post ?? null} companyId={company.id} open={scheduling} onOpenChange={setScheduling} />
    </>
  )
}
