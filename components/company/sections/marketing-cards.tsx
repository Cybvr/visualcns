"use client"

import { useContext, useState } from "react"
import { Mail } from "lucide-react"
import { toast } from "sonner"

import { CompanyPageContext } from "@/components/company/company-page-context"
import { PublishPostDialog } from "@/components/company/publish-post-dialog"
import { AdVideoDraft, EditAdDialog, EMAIL_FIELDS, FieldsDialog, brandOf, copy, type Act } from "@/components/company/sections/marketing-flow"
import { QuickEmailComposer } from "@/components/dashboard/email/quick-email-composer"
import { PostCard } from "@/components/dashboard/post-card"
import { SocialPostDialog } from "@/components/social/social-post-editor"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { updateCampaignCreative, type CampaignCreative } from "@/lib/campaign-creatives"
import type { Ad, Email, FlowState, SocialPlan } from "@/lib/marketing-flow"
import { CREDIT_COSTS } from "@/lib/plans"
import { PUBLISH_LABELS } from "@/lib/social"

/* The emails, posts and ads a Marketing run writes, each on the shared post card. */

export function EmailPostCard({ email, index, flow, act }: { email: Email; index?: number; flow: FlowState; act: Act }) {
  const company = useContext(CompanyPageContext)?.company
  const [sending, setSending] = useState(false)
  const [editing, setEditing] = useState(false)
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
        onEdit={() => setEditing(true)}
        onDelete={() => act({ action: "remove", step: "emails", id: email.id })}
        menu={<DropdownMenuItem onSelect={() => copy(`${email.subject}\n\n${email.body}`)}>Copy</DropdownMenuItem>}
        post={{
          label: index === undefined ? "Email" : `Email ${index + 1}`,
          status: email.sent ? "Sent" : "Not sent",
          title: email.subject || "No subject",
          caption: email.body,
          note: recipient ? `To: ${recipient}` : "Email",
        }}
      />
      <EditEmailDialog email={email} flow={flow} act={act} open={editing} onOpenChange={setEditing} />
      {company && sending && (
        <QuickEmailComposer
          open
          onOpenChange={setSending}
          email={person?.email || email.to || ""}
          name={person?.name}
          companyName={person?.company}
          initialSubject={email.subject}
          initialBody={email.body}
          companyScope={{ id: company.id, name: company.name, logoUrl: company.logoUrl, website: company.website, address: company.address, phone: company.phone }}
          onSent={() => { if (!email.sent) void act({ action: "email", id: email.id, sent: true }) }}
        />
      )}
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
  const [editing, setEditing] = useState(false)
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
        onEdit={() => setEditing(true)}
        menu={(
          <>
            {copied && !out && copied.status !== "Approved" && <DropdownMenuItem onSelect={() => void approve()}>Approve</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => copy(text)}>Copy</DropdownMenuItem>
          </>
        )}
        post={{
          label: `Post ${index + 1}`,
          status: publish ? PUBLISH_LABELS[publish.state] : "Not scheduled",
          scheduledAt: publish?.state === "scheduled" ? publish.scheduledAt : undefined,
          title: post.title,
          caption: text,
          mediaUrl: image,
          mediaType: copied?.mediaType ?? "image",
          note: "Social post",
          href: page?.sectionHref("social"),
        }}
      />
      <SocialPostDialog
        open={editing}
        onOpenChange={setEditing}
        title="Edit Post"
        initial={{ text, image }}
        brand={brandOf(flow)}
        onSave={async (draft) => {
          const newImage = (draft.image ?? "") !== (image ?? "")
          if (copied) await updateCampaignCreative(copied.id, { body: draft.text, ...(newImage ? { mediaUrl: draft.image ?? "", mediaType: "image" as const } : {}) })
          await act({ action: "social", id: post.id, text: draft.text })
          if (newImage) await act({ action: "image", step: "social", id: post.id, url: draft.image ?? "" })
        }}
      />
      {page && copied && <PublishPostDialog post={copied} companyId={page.company.id} open={scheduling} onOpenChange={setScheduling} />}
    </>
  )
}

export function AdPostCard({ ad, index, flow, act, videoVisible = true }: { ad: Ad; index?: number; flow: FlowState; act: Act; videoVisible?: boolean; }) {
  const company = useContext(CompanyPageContext)?.company
  const [generating, setGenerating] = useState(false)
  const [missingVideo, setMissingVideo] = useState<string>()
  const hasVideo = ad.videoId && missingVideo !== ad.videoId
  async function generateVideo() {
    if (generating) return
    setGenerating(true)
    try {
      await act({ action: "generate-video", id: ad.id })
    } finally {
      setGenerating(false)
    }
  }

  const [launching, setLaunching] = useState(false)
  const [editing, setEditing] = useState(false)
  const [drawing, setDrawing] = useState(false)
  const [busy, setBusy] = useState(false)
  const audience = flow.audiences?.find((item) => item.id === ad.audienceId)?.name
  const words = [ad.headline, ad.text].filter(Boolean).join("\n\n")

  async function draw() {
    setDrawing(true)
    await act({ action: "generate-image", step: "ads", id: ad.id })
    setDrawing(false)
  }
  async function setLaunched(done: boolean) {
    setBusy(true)
    await act({ action: "review", step: "ads", id: ad.id, done })
    setBusy(false)
    setLaunching(false)
  }

  return (
    <>
      <PostCard
        openOnClick
        noun="ad"
        actionLabel="Launch"
        onAction={ad.launched ? undefined : () => setLaunching(true)}
        onEdit={() => setEditing(true)}
        onDelete={() => act({ action: "remove", step: "ads", id: ad.id })}
        footer={hasVideo && videoVisible
          ? <AdVideoDraft key={ad.videoId} adId={ad.id} title={ad.headline} onMissing={() => setMissingVideo(ad.videoId)} />
          : generating ? <p role="status" className="px-3 pb-3 text-sm text-muted-foreground">Queuing video…</p> : null}
        mediaBusy={drawing}
        menu={(
          <>
            {company && !hasVideo && (
              <DropdownMenuItem disabled={generating} onSelect={() => void generateVideo()}>
                Generate video · {CREDIT_COSTS.video} credits
              </DropdownMenuItem>
            )}
            <DropdownMenuItem disabled={drawing} onSelect={() => void draw()}>{ad.image ? "Make a new image" : "Generate image"}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => copy(words)}>Copy</DropdownMenuItem>
            {ad.launched && <DropdownMenuItem onSelect={() => void setLaunched(false)}>Mark as not launched</DropdownMenuItem>}
          </>
        )}
        post={{
          label: index === undefined ? "Ad" : `Ad ${index + 1}`,
          status: ad.launched ? "Launched" : "Not launched",
          title: ad.headline || "Untitled ad",
          caption: ad.text,
          mediaUrl: ad.image,
          mediaType: "image",
          note: audience ? `Audience: ${audience}` : "Ad",
        }}
      />
      <EditAdDialog ad={ad} flow={flow} act={act} open={editing} onOpenChange={setEditing} />
      <Dialog open={launching} onOpenChange={setLaunching}>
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
            <Button type="button" variant="ghost" onClick={() => setLaunching(false)}>Cancel</Button>
            <Button type="button" disabled={busy} onClick={() => void setLaunched(true)}>{busy ? "Saving..." : "Mark as launched"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}


export function EditEmailDialog({ email, flow, act, open, onOpenChange }: {
  email: Email
  flow: FlowState
  act: Act
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const person = flow.people?.find(item => item.id === email.personId)
  return (
    <FieldsDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Edit email"
      fields={person ? EMAIL_FIELDS.slice(1) : EMAIL_FIELDS}
      initial={{ to: email.to ?? "", subject: email.subject, body: email.body }}
      submitLabel="Save"
      onSubmit={(values) => act({ action: "email", id: email.id, ...values })}
    />
  )
}
