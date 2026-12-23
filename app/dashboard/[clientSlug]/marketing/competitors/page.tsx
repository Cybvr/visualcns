"use client"

import { useState } from "react"
import { Swords } from "lucide-react"

import { useSectionCount } from "@/components/company/company-page-context"
import { Favicon, FieldsDialog, StepPage, type Act } from "@/components/company/sections/marketing-flow"
import { CollectionView } from "@/components/dashboard/collection-view"
import { Button } from "@/components/ui/button"
import { hostOf, type FlowState } from "@/lib/marketing-flow"

/** Marketing → Competitors: the companies the company is up against. */
export default function CompetitorsPage() {
  return <StepPage render={(flow, act) => <CompetitorsList flow={flow} act={act} />} />
}

function CompetitorsList({ flow, act }: { flow: FlowState; act: Act }) {
  const [open, setOpen] = useState(false)
  const competitors = flow.competitors?.competitors ?? []
  useSectionCount(competitors.length)
  const nameOf = (item: { name: string; url: string }) => item.name || hostOf(item.url) || item.url
  return (
    <>
      <CollectionView
        items={competitors}
        getKey={(item) => item.url}
        searchFields={(item) => [item.name, item.url]}
        searchPlaceholder="Search competitors"
        viewKey="marketing-competitors"
        fixedView="list"
        createAction={{ label: "New competitor", onClick: () => setOpen(true) }}
        empty={{ icon: Swords, title: "No competitors yet", description: "Add the companies you're up against.", action: <Button onClick={() => setOpen(true)}>New competitor</Button> }}
        card={(item) => ({
          title: nameOf(item),
          icon: <Favicon url={item.url} name={nameOf(item)} />,
          placeholder: <Favicon url={item.url} name={nameOf(item)} large />,
        })}
        row={(item) => ({ subtitle: <a href={item.url} target="_blank" rel="noreferrer" className="hover:underline">{hostOf(item.url) || item.url}</a> })}
        itemActions={(item) => ({
          noun: "competitor",
          name: nameOf(item),
          onDelete: () => act({ action: "remove", step: "competitors", id: item.url }),
          deleteMessage: `${nameOf(item)} will be removed from your competitors.`,
        })}
      />
      <FieldsDialog open={open} onOpenChange={setOpen} title="New competitor" fields={[{ name: "name", placeholder: "Company name" }, { name: "url", placeholder: "Website", required: true }]} submitLabel="Add" onSubmit={(values) => act({ action: "add", step: "competitors", ...values })} />
    </>
  )
}
