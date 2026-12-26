"use client"

import { mediaKindForUrl } from "@/lib/media"
import { ImageIcon } from "lucide-react"

import { useSectionCount } from "@/components/company/company-page-context"
import { AdCard, StepPage, type Act } from "@/components/company/sections/marketing-flow"
import { useOpenItem } from "@/components/company/use-open-item"
import { AdPostCard } from "@/components/company/sections/marketing-cards"
import { CollectionView } from "@/components/dashboard/collection-view"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import type { Ad, FlowState } from "@/lib/marketing-flow"

/** Ads: one ad for each audience, aimed at the same companies. */
export default function AdsPage() {
  return <StepPage render={(flow, act) => <AdsList flow={flow} act={act} />} />
}

function AdsList({ flow, act }: { flow: FlowState; act: Act }) {
  const openItem = useOpenItem()
  const open = (id: string) => openItem?.("ads", id)
  const ads = flow.ads ?? []
  useSectionCount(ads.length)
  const audienceOf = (ad: Ad) => flow.audiences?.find((item) => item.id === ad.audienceId)?.name
  return (
    <>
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
        createAction={{ label: "New ad", onClick: () => open("new") }}
        empty={{ icon: ImageIcon, title: "No ads yet", description: "Write an ad for one of your audiences." }}
        gridItem={(ad) => <AdCard ad={ad} flow={flow} act={act} />}
        gridClassName="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        card={(ad) => ({
          title: ad.headline || ad.text,
          imageUrl: ad.image && mediaKindForUrl(ad.image) === "image" ? ad.image : undefined,
          imageAlt: ad.headline,
          icon: <ImageIcon className="size-4 text-muted-foreground" aria-hidden="true" />,
          placeholder: <ImageIcon className="size-8 text-muted-foreground/60" aria-hidden="true" />,
          onClick: () => open(ad.id),
          ariaLabel: `Edit ${ad.headline || "ad"}`,
        })}
        row={(ad) => ({ subtitle: audienceOf(ad) })}
        itemActions={(ad) => ({
          noun: "ad",
          name: ad.headline || "Ad",
          onOpen: () => open(ad.id),
          extra: <DropdownMenuItem onSelect={() => open(ad.id)}>Edit</DropdownMenuItem>,
          onDelete: () => act({ action: "remove", step: "ads", id: ad.id }),
          deleteMessage: "This ad will be removed.",
        })}
        listItem={(ad) => <div className="mx-auto max-w-3xl pt-3"><AdPostCard ad={ad} flow={flow} act={act} /></div>}
      />
    </>
  )
}

