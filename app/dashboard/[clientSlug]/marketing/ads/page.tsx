"use client"

import { useState } from "react"
import { ImageIcon } from "lucide-react"

import { useSectionCount } from "@/components/company/company-page-context"
import { AdCard, AdVideoDraft, FieldsDialog, StepPage, adFields, type Act } from "@/components/company/sections/marketing-flow"
import { AdPostCard } from "@/components/company/sections/marketing-cards"
import { CollectionView } from "@/components/dashboard/collection-view"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import type { Ad, FlowState } from "@/lib/marketing-flow"

/** Ads: one ad for each audience, aimed at the same companies. */
export default function AdsPage() {
  return <StepPage render={(flow, act) => <AdsList flow={flow} act={act} />} />
}

function AdsList({ flow, act }: { flow: FlowState; act: Act }) {
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Ad | null>(null)
  const ads = flow.ads ?? []
  useSectionCount(ads.length)
  const audienceOf = (ad: Ad) => flow.audiences?.find((item) => item.id === ad.audienceId)?.name
  return (
    <>
      {ads.filter((ad) => ad.videoId).map((ad) => (
        <div key={ad.videoId} className="mb-4"><AdVideoDraft adId={ad.id} /></div>
      ))}
      <CollectionView
        items={ads}
        getKey={(ad) => ad.id}
        searchFields={(ad) => [ad.headline, ad.text, ad.cta, audienceOf(ad)]}
        searchPlaceholder="Search ads"
        viewKey="marketing-ads"
        cardsOnMobile
        fixedView="list"
        sorts={[
          { value: "headline", label: "Headline", get: (ad) => (ad.headline || ad.text).toLowerCase(), ascLabel: "A-Z", descLabel: "Z-A" },
          { value: "audience", label: "Audience", get: (ad) => (audienceOf(ad) ?? "").toLowerCase(), ascLabel: "A-Z", descLabel: "Z-A" },
        ]}
        defaultSort="headline"
        defaultDirection="asc"
        createAction={{ label: "New ad", onClick: () => setAdding(true) }}
        empty={{ icon: ImageIcon, title: "No ads yet", description: "Write an ad for one of your audiences." }}
        gridItem={(ad) => <AdCard ad={ad} flow={flow} act={act} />}
        gridClassName="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        card={(ad) => ({
          title: ad.headline || ad.text,
          imageUrl: ad.image,
          imageAlt: ad.headline,
          icon: <ImageIcon className="size-4 text-muted-foreground" aria-hidden="true" />,
          placeholder: <ImageIcon className="size-8 text-muted-foreground/60" aria-hidden="true" />,
          onClick: () => setEditing(ad),
          ariaLabel: `Edit ${ad.headline || "ad"}`,
        })}
        row={(ad) => ({ subtitle: audienceOf(ad) })}
        itemActions={(ad) => ({
          noun: "ad",
          name: ad.headline || "Ad",
          onOpen: () => setEditing(ad),
          extra: <DropdownMenuItem onSelect={() => setEditing(ad)}>Edit</DropdownMenuItem>,
          onDelete: () => act({ action: "remove", step: "ads", id: ad.id }),
          deleteMessage: "This ad will be removed.",
        })}
        listItem={(ad) => <div className="mx-auto max-w-3xl pt-3"><AdPostCard ad={ad} flow={flow} act={act} showVideo={false} /></div>}
      />
      <FieldsDialog open={adding} onOpenChange={setAdding} title="New ad" fields={adFields(flow)} submitLabel="Add" onSubmit={(values) => act({ action: "add", step: "ads", ...values })} />
      <FieldsDialog
        open={editing !== null}
        onOpenChange={(open) => { if (!open) setEditing(null) }}
        title="Edit ad"
        fields={adFields(flow)}
        initial={editing ? { text: editing.text, headline: editing.headline, cta: editing.cta, audienceId: editing.audienceId } : undefined}
        submitLabel="Save"
        onSubmit={(values) => act({ action: "ad", id: editing!.id, ...values })}
      />
    </>
  )
}

