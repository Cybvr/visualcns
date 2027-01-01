"use client"

import Link from "next/link"
import { useContext, useEffect, useMemo, useState } from "react"
import { ChevronLeft, ImageIcon } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage, useSectionCount } from "@/components/company/company-page-context"
import { formatWhen, PublishPostDialog } from "@/components/company/publish-post-dialog"
import { FlowProjectContext } from "@/components/company/sections/marketing-flow"
import { useOpenItem } from "@/components/company/use-open-item"
import { postLabel, postMediaType } from "@/components/dashboard/campaign-creatives"
import { CollectionView } from "@/components/dashboard/collection-view"
import { PostCard as QueuePostCard } from "@/components/dashboard/post-card"
import { thumbnailIcon } from "@/components/dashboard/grid-card"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { VideoThumbnail } from "@/components/ui/video-thumbnail"
import { useIsMobile } from "@/hooks/use-mobile"
import { addCampaignCreative, creativeStatus, READY_FOR_REVIEW, updateCampaignCreative, watchCompanyCampaignCreatives, type CampaignCreative } from "@/lib/campaign-creatives"
import { PUBLISH_LABELS } from "@/lib/social"
import { useSocialAccounts } from "@/lib/social-client"
import { tsToMillis } from "@/lib/timestamps"
import { cn } from "@/lib/utils"

type AccountNumbers = { id: string; followers?: number | null; posts?: number | null; following?: number | null; followerChange?: number | null; problem?: string }
type PostNumbers = { creativeId: string; likes: number; comments: number; shares: number; saves: number }

const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 })

/** A post belongs on the Social page once it is headed for, or on, social accounts. */
function isSocialPost(post: CampaignCreative) {
  return post.type === "text" && (Boolean(post.publish) || Boolean(post.request) || !post.projectId)
}

/** Campaign work that has not entered the social publishing flow yet. */
function isCampaignContent(post: CampaignCreative) {
  return post.type === "text" && Boolean(post.projectId) && !post.publish && !post.request
}

function postTime(post: CampaignCreative) {
  const iso = post.publish?.publishedAt || post.publish?.scheduledAt || post.request?.scheduledAt
  const parsed = iso ? Date.parse(iso) : NaN
  return Number.isNaN(parsed) ? tsToMillis(post.updatedAt) || tsToMillis(post.createdAt) : parsed
}

/** The finer wording shown on the post itself. */
function stageLabel(post: CampaignCreative) {
  if (isCampaignContent(post)) return "In automation"
  if (post.publish) return PUBLISH_LABELS[post.publish.state]
  return post.status === "Approved" ? "Ready to schedule" : "Waiting for approval"
}

function searchPost(post: CampaignCreative) {
  return [post.body, stageLabel(post)]
}

/** The post's picture or video, filling whatever holds it. */
function PostMedia({ post }: { post: CampaignCreative }) {
  if (!post.mediaUrl) return null
  return postMediaType(post) === "video"
    ? <VideoThumbnail src={post.mediaUrl} />
    // eslint-disable-next-line @next/next/no-img-element
    : <img src={post.mediaUrl} alt="" loading="lazy" className="size-full object-cover" />
}

/** A post like Instagram shows it: the picture, the company's name and caption with more, then the date. */
function PostCard({ post, name, when, onOpen }: { post: CampaignCreative; name: string; when: string; onOpen: () => void }) {
  const [expanded, setExpanded] = useState(false)
  const phone = useIsMobile()
  const caption = post.body?.trim() ?? ""
  const long = caption.length > 90
  const frame = "block aspect-square w-full overflow-hidden bg-muted sm:rounded-2xl"
  return (
    <article className="min-w-0">
      {phone ? (
        // Phones show the post right here: videos play in place, no window.
        <div className={frame}>
          {!post.mediaUrl ? thumbnailIcon(ImageIcon) : postMediaType(post) === "video" ? (
            <video src={post.mediaUrl} controls playsInline preload="metadata" className="size-full object-cover" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={post.mediaUrl} alt="" loading="lazy" className="size-full object-cover" />
          )}
        </div>
      ) : (
        <button type="button" onClick={onOpen} aria-label={`Open ${postLabel(post)}`} className={`${frame} outline-none focus-visible:ring-2 focus-visible:ring-ring`}>
          {post.mediaUrl ? <PostMedia post={post} /> : thumbnailIcon(ImageIcon)}
        </button>
      )}
      <p className="mt-2 whitespace-pre-line">
        <span>{name}</span>{" "}
        {long && !expanded ? `${caption.slice(0, 90).trimEnd()}…` : caption}
        {long && !expanded && <>{" "}<button type="button" onClick={() => setExpanded(true)} className="text-muted-foreground">more</button></>}
      </p>
      <p className="mt-1 surface-caption text-muted-foreground">{when}</p>
    </article>
  )
}

/** A square in the profile grid, the way Instagram shows a post before it is opened. */
function PostTile({ post, onOpen }: { post: CampaignCreative; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open ${postLabel(post)}`}
      className="relative block aspect-square w-full overflow-hidden bg-muted outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&_svg]:size-6"
    >
      {post.mediaUrl ? <PostMedia post={post} /> : thumbnailIcon(ImageIcon)}
    </button>
  )
}

/** Pill buttons that narrow a list, beside the search in the filter bar. */
export function PillFilter<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-full bg-card p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={cn(
            "shrink-0 rounded-full px-3.5 py-1.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
            value === option.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/**
 * The Social page's front: connected accounts and a direct view of every post.
 */
export function SocialOverview() {
  const { company } = useCompanyPage()
  const { user, appUser } = useAuth()
  const { info, request } = useSocialAccounts(company.id)
  const [numbers, setNumbers] = useState<{ accounts: AccountNumbers[]; posts: PostNumbers[] }>({ accounts: [], posts: [] })
  const [posts, setPosts] = useState<CampaignCreative[]>([])
  const openItem = useOpenItem()
  const projectId = useContext(FlowProjectContext)?.id
  const [publishingId, setPublishingId] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  // The post opened from the grid: the feed starts there, with the other posts below.
  const [feedFromId, setFeedFromId] = useState<string | null>(null)

  function openFeed(id: string | null) {
    setFeedFromId(id)
    window.scrollTo({ top: 0 })
  }

  useEffect(() => {
    setLoaded(false)
    return watchCompanyCampaignCreatives(
      company.id,
      (rows) => { setPosts(rows.filter((item) => item.type === "text")); setLoaded(true) },
      () => { setPosts([]); setLoaded(true) },
    )
  }, [company.id])

  const accountKey = info?.accounts.map((account) => account.id).join(",") ?? ""
  useEffect(() => {
    if (!accountKey) return
    let active = true
    request<{ accounts: AccountNumbers[]; posts: PostNumbers[] }>(`analytics?companyId=${encodeURIComponent(company.id)}`)
      .then((result) => { if (active) setNumbers(result) })
      .catch(() => undefined)
    return () => { active = false }
  }, [accountKey, company.id, request])

  const allPosts = useMemo(
    () => posts.filter((post) => (isSocialPost(post) || isCampaignContent(post)) && (!projectId || !post.marketingProjectId || post.marketingProjectId === projectId)).sort((a, b) => postTime(b) - postTime(a)),
    [posts, projectId],
  )
  useSectionCount(loaded ? allPosts.length : null)
  const postNumbers = new Map(numbers.posts.map((item) => [item.creativeId, item]))
  const accounts = (info?.accounts ?? []).filter((account) => account.status !== "disconnected")
  const canEdit = info?.role === "manager"
  const canReview = info?.role === "client"

  const openPost = (post: CampaignCreative) => ({ onClick: () => openItem?.("social", post.id) })
  const statsLine = (post: CampaignCreative) => {
    const stats = postNumbers.get(post.id)
    return stats ? `${compact.format(stats.likes)} likes · ${compact.format(stats.comments)} comments · ${compact.format(stats.shares)} shares` : undefined
  }
  const subtitle = (post: CampaignCreative) => [stageLabel(post), formatWhen(new Date(postTime(post)).toISOString())].join(" · ")

  async function duplicatePost(post: CampaignCreative) {
    try {
      await addCampaignCreative(
        { companyId: post.companyId, projectId: post.projectId },
        {
          marketingProjectId: post.marketingProjectId,
          title: post.title || "Post",
          url: "",
          type: "text",
          kind: "content",
          body: post.body ?? "",
          postedBy: post.postedBy || "Founder",
          status: "Draft",
          ...(post.mediaUrl ? { mediaUrl: post.mediaUrl, mediaType: postMediaType(post) } : {}),
        },
      )
    } catch (error) {
      console.error("Error duplicating post:", error)
      toast.error("Couldn't duplicate that post.")
    }
  }

  async function updatePostStatus(id: string, status: string) {
    try {
      await updateCampaignCreative(id, { status })
    } catch (error) {
      console.error("Error updating post:", error)
      toast.error("That change didn't save.")
    }
  }

  async function removePost(id: string) {
    try {
      await request("posts", { method: "DELETE", body: { companyId: company.id, creativeId: id, remove: true } })
    } catch (error) {
      console.error("Error deleting post:", error)
      toast.error(error instanceof Error ? error.message : "Couldn't delete that post.")
    }
  }

  // The same menu in the list and the post viewer. The viewer adds its own Edit, which edits in place.
  function postActions(post: CampaignCreative, onEdit?: () => void) {
    const status = creativeStatus(post)
    return {
      noun: "post",
      name: postLabel(post),
      onOpen: () => openItem?.("social", post.id),
      onDuplicate: canEdit ? () => duplicatePost(post) : undefined,
      extra: (canEdit || canReview) ? (
        <>
          {onEdit && <DropdownMenuItem onSelect={onEdit}>{canEdit ? "Edit" : "Edit text"}</DropdownMenuItem>}
          {canReview && status !== "Approved" && <DropdownMenuItem onSelect={() => void updatePostStatus(post.id, "Approved")}>Approve</DropdownMenuItem>}
          {canReview && status !== "Approved" && <DropdownMenuItem onSelect={() => void updatePostStatus(post.id, "Changes requested")}>Request changes</DropdownMenuItem>}
          {canReview && status === "Approved" && !post.publish && <DropdownMenuItem onSelect={() => void updatePostStatus(post.id, READY_FOR_REVIEW)}>Undo approval</DropdownMenuItem>}
          {(canEdit || canReview) && (status === "Approved" || post.publish) && (
            <DropdownMenuItem onSelect={() => setPublishingId(post.id)}>{post.publish && post.publish.state !== "failed" ? "Social post" : "Schedule post"}</DropdownMenuItem>
          )}
        </>
      ) : undefined,
      onDelete: canEdit ? () => removePost(post.id) : undefined,
    }
  }

  // The card wears the signed-in person's profile: their avatar and name, and nothing else.
  const profileName = appUser?.displayName || user?.displayName || company.name

  const feedStart = feedFromId ? allPosts.find((post) => post.id === feedFromId) : undefined
  const feed = feedStart ? [feedStart, ...allPosts.filter((post) => post.id !== feedStart.id)] : []
  const viewers = (
    <>
      <PublishPostDialog post={allPosts.find((post) => post.id === publishingId) ?? null} companyId={company.id} open={publishingId !== null} onOpenChange={(open) => { if (!open) setPublishingId(null) }} />
    </>
  )

  if (feedStart) {
    return (
      <div className="mx-auto w-full min-w-0 max-w-xl">
        <div className="mb-4 flex items-center gap-2">
          <Button type="button" variant="ghost" size="icon" onClick={() => openFeed(null)} aria-label="Back to all posts">
            <ChevronLeft className="size-5" aria-hidden="true" />
          </Button>
          <h2>Posts</h2>
        </div>
        <div className="space-y-10">
          {feed.map((post) => (
            <PostCard key={post.id} post={post} name={profileName} when={formatWhen(new Date(postTime(post)).toISOString())} onOpen={() => openItem?.("social", post.id)} />
          ))}
        </div>
        {viewers}
      </div>
    )
  }

  return (
    <div className="min-w-0 space-y-8">
      {info && !info.configured ? (
        <p className="rounded-lg bg-muted/50 px-4 py-3 text-muted-foreground">
          Posting isn&apos;t switched on yet. You can still write posts.
        </p>
      ) : null}

      <section aria-label="Posts">
        {/* Nothing posted and nothing connected: accounts connect from Plugins. */}
        {loaded && allPosts.length === 0 && accounts.length === 0 && info?.configured ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center">
            <p className="text-muted-foreground">No social accounts connected yet.</p>
            <Button size="sm" className="mt-4" asChild><Link href={`/dashboard/${encodeURIComponent(company.slug || company.id)}/settings/plugins`}>Connect in Plugins</Link></Button>
          </div>
        ) : (
        <CollectionView
          items={allPosts}
          getKey={(post) => post.id}
          searchFields={searchPost}
          searchPlaceholder="Search posts"
          // The queue cards are the page now; the grid stays a click away for a gallery view.
          viewKey="social-posts-cards"
          cardsOnMobile
          fixedView="list"
          gridClassName="w-full grid-cols-3 gap-0.5 sm:grid-cols-4 sm:gap-1 lg:grid-cols-6"
          gridItem={(post) => <PostTile post={post} onOpen={() => openFeed(post.id)} />}
          loading={!loaded}
          createAction={{ label: "New post", onClick: () => openItem?.("social", "new") }}
          empty={{ icon: ImageIcon, title: allPosts.length ? "No posts here" : "No posts yet" }}
          card={(post) => ({
            title: postLabel(post),
            preview: post.mediaUrl ? <PostMedia post={post} /> : thumbnailIcon(ImageIcon),
            ariaLabel: `Open ${postLabel(post)}`,
            menuLabel: `Options for ${postLabel(post)}`,
            ...openPost(post),
          })}
          row={(post) => ({ subtitle: subtitle(post), description: statsLine(post) })}
          listItem={(post) => (
            // A narrow column of cards, with room under the filter bar.
            <div className="mx-auto max-w-3xl pt-3">
              <QueuePostCard
                openOnClick
                actionLabel={post.publish && post.publish.state !== "failed" && post.publish.state !== "cancelled" ? "View post" : "Schedule"}
                onAction={() => setPublishingId(post.id)}
                onEdit={() => openItem?.("social", post.id)}
                onDuplicate={canEdit ? () => duplicatePost(post) : undefined}
                onDelete={canEdit ? () => removePost(post.id) : undefined}
                menu={canReview && creativeStatus(post) !== "Approved" ? <DropdownMenuItem onSelect={() => void updatePostStatus(post.id, "Approved")}>Approve</DropdownMenuItem> : undefined}
                post={{
                  label: "Post",
                  title: post.title && post.title !== "Post" ? post.title : undefined,
                  mediaUrl: post.mediaUrl,
                  mediaType: postMediaType(post),
                  createdAt: tsToMillis(post.createdAt),
                }}
              />
            </div>
          )}
          itemActions={(post) => postActions(post)}
        />
        )}
      </section>

      {viewers}
    </div>
  )
}
