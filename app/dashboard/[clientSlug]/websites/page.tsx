"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { Globe, Pencil } from "lucide-react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { NextStep, Stats } from "@/components/company/sections/section-stats"
import { SectionAddButton } from "@/components/company/section-add-button"
import { CollectionView } from "@/components/dashboard/collection-view"
import { useGaiaChats } from "@/components/ngai/use-ngai-chats"
import { SiteThumbnail } from "@/components/ngai/site-thumbnail"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { gaiaPublishedUrl, openInBuilder } from "@/lib/ngai"

type Domain = { status?: string }

/**
 * The viewer's Gaia builder chats, in the same list as Campaigns. Published sites
 * open live; drafts open in the builder. This is the Websites group's landing
 * page, so it also carries the "what next" step and the headline numbers.
 */
export default function WebsitesPage() {
  const { company } = useCompanyPage()
  const { user, authReady, chats, failed } = useGaiaChats(50)
  const [domains, setDomains] = useState<Domain[] | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    user.getIdToken()
      .then((token) => fetch(`/api/domains?companyId=${encodeURIComponent(company.id)}`, { headers: { Authorization: `Bearer ${token}` } }))
      .then((response) => response.json().catch(() => ({})))
      .then((data) => { if (active) setDomains(Array.isArray(data.domains) ? data.domains : []) })
      .catch(() => { if (active) setDomains([]) })
    return () => { active = false }
  }, [company.id, user])

  if (authReady && !user) {
    return (
      <div className="flex flex-col items-center gap-4 py-24 text-center text-muted-foreground">
        <p>Sign in to see your websites.</p>
        <Button asChild>
          <Link href={`/${encodeURIComponent(company.slug || company.id)}/sign-in`}>Sign in</Link>
        </Button>
      </div>
    )
  }

  if (failed) return <p className="py-24 text-center text-muted-foreground">Couldn&apos;t load your websites. Try again in a moment.</p>

  // Opens the builder already signed in as this user.
  const openBuilder = (path: string) => void openInBuilder(path, async () => user ? user.getIdToken() : null)
  const newSite = () => openBuilder("/admin")

  const sites = chats ?? []
  const live = sites.filter((site) => site.slug)
  const draft = sites.find((site) => !site.slug)
  const connected = (domains ?? []).filter((domain) => domain.status === "connected").length

  const step: { title: string; text: string; cta: string; onClick: () => void } | null = !sites.length
    ? { title: "Build your website", text: "Describe your business and get a fast website you can edit yourself, in minutes.", cta: "Start building", onClick: () => openBuilder("/admin") }
    : !live.length && draft
      ? { title: `Publish ${draft.title}`, text: "Your site is ready to go live. Pick a name and it gets its own address straight away.", cta: "Open and publish", onClick: () => openBuilder(`/chat/${encodeURIComponent(draft.id)}`) }
      : null

  return (
    <div className="mt-5">
      <h2 className="sr-only">Websites</h2>
      <NextStep step={!authReady || chats === null || domains === null ? undefined : step} />
      <Stats items={[
        { label: "Websites", value: chats === null ? "–" : sites.length },
        { label: "Live", value: chats === null ? "–" : live.length },
        { label: "Domains connected", value: domains === null ? "–" : connected },
      ]} />
      <CollectionView
        className="mt-4"
        items={chats ?? []}
        loading={!authReady || chats === null}
        getKey={(chat) => chat.id}
        searchFields={(chat) => [chat.title, chat.slug]}
        searchPlaceholder="Search websites"
        viewKey="company-websites"
        actions={<SectionAddButton label="New website" onClick={newSite} />}
        empty={{
          icon: Globe,
          title: "No websites yet",
          action: <SectionAddButton label="New website" onClick={newSite} />,
        }}
        date={(chat) => chat.updatedAt}
        itemActions={(chat) => ({
          noun: "website",
          name: chat.title,
          extra: chat.slug ? (
            <DropdownMenuItem onSelect={() => openBuilder(`/chat/${encodeURIComponent(chat.id)}`)}>
              <Pencil aria-hidden="true" />
              Edit
            </DropdownMenuItem>
          ) : undefined,
        })}
        card={(chat) => {
          const liveUrl = chat.slug ? gaiaPublishedUrl(chat.slug) : null
          return {
            title: chat.title,
            icon: <Globe className="size-4 text-muted-foreground" aria-hidden="true" />,
            placeholder: <Globe className="size-8 text-muted-foreground/60" aria-hidden="true" />,
            preview: <SiteThumbnail code={chat.code} title={chat.title} />,
            onClick: () => {
              if (liveUrl) window.open(liveUrl, "_blank", "noopener,noreferrer")
              else openBuilder(`/chat/${encodeURIComponent(chat.id)}`)
            },
            ariaLabel: `Open ${chat.title}`,
          }
        }}
        row={(chat) => ({ subtitle: chat.slug ? gaiaPublishedUrl(chat.slug).replace("https://", "") : "Draft" })}
      />
      {chats && chats.length >= 50 && (
        <p className="mt-4 text-center text-sm">
          <button type="button" onClick={() => openBuilder("/admin/projects")} className="text-muted-foreground underline-offset-4 hover:underline">
            See all your websites
          </button>
        </p>
      )}
    </div>
  )
}
