"use client"

import { mediaKindForUrl } from "@/lib/media"
import { useContext, useState } from "react"
import { Mail } from "lucide-react"
import { toast } from "sonner"

import { CompanyPageContext } from "@/components/company/company-page-context"
import { PublishPostDialog } from "@/components/company/publish-post-dialog"
import { copy, type Act } from "@/components/company/sections/marketing-flow"
import { SendEmailComposer } from "@/components/company/sections/send-email-composer"
import { useOpenItem } from "@/components/company/use-open-item"
import { PostCard } from "@/components/dashboard/post-card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { updateCampaignCreative, type CampaignCreative } from "@/lib/campaign-creatives"
import type { Ad, Email, FlowState, SocialPlan } from "@/lib/marketing-flow"

/* The emails, posts and ads a Marketing run writes, each on the shared post card. */

export function EmailPostCard({ email, index, flow, act }: { email: Email; index?: number; flow: FlowState; act: Act }) {
  const company = useContext(CompanyPageContext)?.company
  const [sending, setSending] = useState(false)
  const openItem = useOpenItem()
  const person = flow.people?.find((item) => item.id === email.personId)
  const recipient = person?.name || email.to
  return (
    <>
      <PostCard
        openOnClick
        noun="email"
        icon={Mail}
        actionLabel={email.sent ? "Send again" : "Send"}
        onAction={company ? () => setSending(true) : undefined}
        onEdit={openItem ? () => openItem("outreach", email.id) : undefined}
        onDelete={() => act({ action: "remove", step: "emails", id: email.id })}
        menu={<DropdownMenuItem onSelect={() => copy(`${email.subject}\n\n${email.body}`)}>Copy</DropdownMenuItem>}
        post={{
          label: index === undefined ? "Email" : `Email ${index + 1}`,
          title: email.subject || "No subject",
          note: recipient ? `To: ${recipient}` : "Email",
        }}
      />
      {sending && <SendEmailComposer email={email} person={person} act={act} onClose={() => setSending(false)} />}
    </>
  )
}

/**
 * A post the run wrote. `copied` is the company's own copy on the Posts page: once
 * there is one, it is what gets edited, scheduled and shown.
 */
export function SocialPostCard({ post, copied, index, flow, act }: { post: SocialPlan["posts"][number]; copied?: CampaignCreative; index: number; flow: FlowState; act: Act }) {
  const page = useContext(CompanyPageContext)
  const [scheduling, setScheduling] = useState(false)
  const openItem = useOpenItem()
  const text = copied?.body ?? post.text
  const image = copied ? copied.mediaUrl : post.image
  const publish = copied?.publish
  const out = Boolean(publish && publish.state !== "failed" && publish.state !== "cancelled")

  async function approve() {
    if (!copied) return
    try {
      await updateCampaignCreative(copied.id, { status: "Approved" })
    } catch {
      toast.error("Couldn't approve that post.")
    }
  }

  return (
    <>
      <PostCard
        openOnClick
        actionLabel={out ? "View post" : "Schedule"}
        onAction={copied && page ? () => setScheduling(true) : undefined}
        onEdit={openItem ? () => openItem("social", copied?.id ?? post.id) : undefined}
        menu={(
          <>
            {copied && !out && copied.status !== "Approved" && <DropdownMenuItem onSelect={() => void approve()}>Approve</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => copy(text)}>Copy</DropdownMenuItem>
          </>
        )}
        post={{
          label: `Post ${index + 1}`,
          title: post.title,
          mediaUrl: image,
          mediaType: copied?.mediaType ?? "image",
          note: "Social post",
          href: page?.sectionHref("social"),
        }}
      />
      {page && copied && <PublishPostDialog post={copied} companyId={page.company.id} open={scheduling} onOpenChange={setScheduling} />}
    </>
  )
}

export function AdPostCard({ ad, index, flow, act }: { ad: Ad; index?: number; flow: FlowState; act: Act }) {
  const [launching, setLaunching] = useState(false)
  const openItem = useOpenItem()
  const audience = flow.audiences?.find((item) => item.id === ad.audienceId)?.name
  const words = [ad.headline, ad.text].filter(Boolean).join("\n\n")

  return (
    <>
      <PostCard
        openOnClick
        noun="ad"
        actionLabel="Launch"
        onAction={ad.launched ? undefined : () => setLaunching(true)}
        onEdit={openItem ? () => openItem("ads", ad.id) : undefined}
        onDelete={() => act({ action: "remove", step: "ads", id: ad.id })}
        menu={(
          <>
            <DropdownMenuItem onSelect={() => copy(words)}>Copy</DropdownMenuItem>
            {ad.launched && <DropdownMenuItem onSelect={() => void act({ action: "review", step: "ads", id: ad.id, done: false })}>Mark as not launched</DropdownMenuItem>}
          </>
        )}
        post={{
          label: index === undefined ? "Ad" : `Ad ${index + 1}`,
          title: ad.headline || "Untitled ad",
          mediaUrl: ad.image,
          mediaType: ad.image ? mediaKindForUrl(ad.image) : "image",
          note: audience ? `Audience: ${audience}` : "Ad",
        }}
      />
      <LaunchAdDialog ad={ad} act={act} open={launching} onOpenChange={setLaunching} />
    </>
  )
}

/** Ads run from the company's own ads account, so launching is copying it there and ticking it off here. */
export function LaunchAdDialog({ ad, act, open, onOpenChange }: { ad: Ad; act: Act; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [busy, setBusy] = useState(false)
  const words = [ad.headline, ad.text, ad.link].filter(Boolean).join("\n\n")

  async function markLaunched() {
    setBusy(true)
    await act({ action: "review", step: "ads", id: ad.id, done: true })
    setBusy(false)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Launch this ad</DialogTitle>
          <DialogDescription>Ads run from your own ads account. Copy the words and picture there, then mark the ad as launched here.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => copy(words)}>Copy words</Button>
          {ad.image && <Button asChild variant="outline"><a href={ad.image} target="_blank" rel="noreferrer">Open picture</a></Button>}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" disabled={busy} onClick={() => void markLaunched()}>{busy ? "Saving..." : "Mark as launched"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
