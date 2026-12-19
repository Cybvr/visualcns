"use client"

import { useEffect, useState } from "react"
import Link from "next/link"

import { BrandLockup } from "@/components/brand-lockup"
import { SocialIcon } from "@/components/company/social-icon"
import { brandAccount, websiteHref } from "@/components/dashboard/creator-brief"
import { ShareDialog } from "@/components/dashboard/share-dialog"
import { TaskContent } from "@/components/dashboard/task-content"
import { ProjectCover } from "@/components/project-card"
import { Skeleton } from "@/components/ui/skeleton"
import { VideoThumbnail } from "@/components/ui/video-thumbnail"
import { MediaLightbox, type MediaLightboxItem } from "@/components/ui/media-lightbox"
import { watchCampaignCreatives, type CampaignCreative } from "@/lib/campaign-creatives"
import { getOrganization, type Organization } from "@/lib/organizations"
import { campaignSharePath } from "@/lib/campaign-brief"
import { getProject, type Project } from "@/lib/projects"
import { tsToMillis } from "@/lib/timestamps"
import { cn } from "@/lib/utils"

const LEGAL_LINKS = [
  { name: "Privacy", href: "/privacy" },
  { name: "Cookies", href: "/cookies" },
  { name: "Terms", href: "/terms" },
]

const SOCIAL_PLATFORMS = ["instagram", "tiktok", "youtube", "facebook"]

/**
 * No login required: the campaign's public page, with what it is and who it's for.
 * Nothing private from the client's page comes with it.
 */
export function SharedCampaignView({ id }: { id: string }) {
  const [project, setProject] = useState<Project | null>(null)
  const [organization, setOrganization] = useState<Organization | null>(null)
  const [creatives, setCreatives] = useState<CampaignCreative[]>([])
  const [loading, setLoading] = useState(true)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [socialAccounts, setSocialAccounts] = useState<{ platform: string; username: string }[]>([])

  useEffect(() => {
    if (!id) return
    let active = true
    getProject(id)
      .then(async (found) => {
        if (!active) return
        setProject(found)
        setLoading(false)
        // The client's name and logo are nice-to-have; the campaign shows without them.
        if (!found?.companyId) return
        const org = await getOrganization(found.companyId).catch(() => null)
        if (active && org) setOrganization(org)
      })
      .catch(() => {
        if (active) {
          setProject(null)
          setLoading(false)
        }
      })
    fetch(`/api/campaigns/socials?id=${encodeURIComponent(id)}`, { cache: "no-store" })
      .then((response) => response.json())
      .then((result: { accounts?: { platform: string; username: string }[] }) => { if (active) setSocialAccounts(result.accounts ?? []) })
      .catch(() => undefined)
    const stop = watchCampaignCreatives(id, (rows) => { if (active) setCreatives(rows) }, () => undefined)
    return () => {
      active = false
      stop()
    }
  }, [id])

  if (loading) {
    return (
      <main className="dashboard-body min-h-screen bg-background px-4 py-10 font-sans sm:py-16" role="status" aria-label="Loading">
        <div className="mx-auto max-w-4xl space-y-6"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-40 w-full" /><Skeleton className="aspect-[3/1] w-full rounded-xs" /></div>
      </main>
    )
  }

  if (!project || project.isArchived) {
    return (
      <main className="dashboard-body flex min-h-screen items-center justify-center bg-background px-4 font-sans">
        <p className="text-sm text-muted-foreground">This link is no longer available.</p>
      </main>
    )
  }

  const samples = creatives.filter((item) => (item.type === "image" || item.type === "video") && item.url).slice(0, 5)
  const previewItems: MediaLightboxItem[] = samples.map((item) => ({
    id: `media:${item.id}`,
    title: item.title || (item.type === "video" ? "Video" : "Image"),
    url: item.url,
    type: item.type as "image" | "video",
  }))
  const clientName = organization?.name || project.client
  const brand = { accounts: socialAccounts, links: organization?.links, website: organization?.website }
  const posted = tsToMillis(project.createdAt) > 0 ? new Date(tsToMillis(project.createdAt)) : null
  const clientAccounts = SOCIAL_PLATFORMS
    .map((platform) => ({ platform, account: brandAccount(platform, brand) }))
    .filter((item) => item.account?.handle)

  return (
    <main className="dashboard-body min-h-screen bg-background px-4 pb-10 pt-4 font-sans sm:pb-16 sm:pt-6 [&_*]:font-sans">
      <div className="mx-auto max-w-4xl space-y-4">
        {/* The campaign. */}
        <section aria-labelledby="shared-campaign-title" className="overflow-hidden rounded-xs bg-card">
          <div className="relative h-24 overflow-hidden bg-muted sm:h-32">
            <ProjectCover project={project} />
          </div>
          <div className="space-y-5 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
              {clientName && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <ClientLogo organization={organization} name={clientName} className="size-6 text-xs" />
                  {clientName}
                </p>
              )}
              <h1 id="shared-campaign-title" className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{project.title}</h1>
              {posted && (
                // A <time>, not a <p>: dashboard-body sets every paragraph to body size.
                <time dateTime={posted.toISOString()} className="mt-1 block text-xs text-muted-foreground">
                  Posted {posted.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                </time>
              )}
              </div>
              <ShareDialog
                path={campaignSharePath(project.id)}
                title={`Share ${project.title}`}
                emailMode="system"
                contentClassName="dashboard-body font-sans"
              />
            </div>
            {project.about?.trim() && <TaskContent value={project.about} className="text-sm leading-6" />}
            {samples.length > 0 && (
              <div className="flex gap-2">
                {samples.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPreviewId(`media:${item.id}`)}
                    aria-label={`Preview ${item.title || item.type}`}
                    className="size-16 shrink-0 overflow-hidden rounded-xs bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {item.type === "video"
                      ? <VideoThumbnail src={item.url} />
                      // eslint-disable-next-line @next/next/no-img-element
                      : <img src={item.url} alt="" loading="lazy" className="size-full object-cover" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* The client. */}
        {clientName && (
          <section aria-labelledby="shared-client-heading" className="space-y-4 rounded-xs bg-card p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <ClientLogo organization={organization} name={clientName} className="size-14 text-xl" />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">About the client</p>
                <h2 id="shared-client-heading" className="text-lg font-semibold text-foreground">{clientName}</h2>
                {organization?.slug && <Link href={`/${organization.slug}`} className="text-sm text-muted-foreground hover:underline">@{organization.slug}</Link>}
              </div>
            </div>
            {organization?.description?.trim() && <p className="whitespace-pre-wrap text-sm leading-7 text-foreground">{organization.description}</p>}
            {(organization?.website || clientAccounts.length > 0) && (
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-foreground">
                {organization?.website && (
                  <a href={websiteHref(organization.website)} target="_blank" rel="noreferrer" className="break-all hover:underline">
                    {organization.website.replace(/^https?:\/\//i, "").replace(/\/$/, "")}
                  </a>
                )}
                {clientAccounts.map(({ platform, account }) => (
                  <a key={platform} href={account?.url || undefined} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:underline">
                    <SocialIcon platform={platform} />
                    {account?.handle}
                  </a>
                ))}
              </div>
            )}
          </section>
        )}

        <footer className="!mt-10 flex flex-col gap-4 border-t border-border pt-6 text-xs text-foreground/55 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/" aria-label="VisualCNS home"><BrandLockup logoSize={24} /></Link>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span>© {new Date().getFullYear()} Visual Core Nine Systems</span>
            {LEGAL_LINKS.map((item) => (
              <span key={item.href} className="flex items-center gap-x-3">
                <span aria-hidden="true">·</span>
                <Link href={item.href} className="text-foreground/70 underline decoration-foreground/25 underline-offset-4 transition-colors hover:text-primary hover:decoration-primary">{item.name}</Link>
              </span>
            ))}
          </div>
        </footer>
      </div>
      <MediaLightbox items={previewItems} activeId={previewId} onChange={setPreviewId} />
    </main>
  )
}

function ClientLogo({ organization, name, className }: { organization: Organization | null; name: string; className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden rounded-xs bg-muted font-semibold text-foreground", className)}>
      {organization?.logoUrl
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={organization.logoUrl} alt="" className="size-full object-cover" />
        : name.charAt(0).toUpperCase()}
    </span>
  )
}
