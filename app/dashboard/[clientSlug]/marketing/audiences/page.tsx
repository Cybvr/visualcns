"use client"

import { useState } from "react"
import { Users } from "lucide-react"

import { useSectionCount } from "@/components/company/company-page-context"
import { FieldsDialog, StepPage, type Act } from "@/components/company/sections/marketing-flow"
import { CollectionView } from "@/components/dashboard/collection-view"
import { Button } from "@/components/ui/button"
import type { FlowState } from "@/lib/marketing-flow"

/** Marketing → Audiences: the groups of people the company wants to reach. */
export default function AudiencesPage() {
  return <StepPage render={(flow, act) => <AudiencesList flow={flow} act={act} />} />
}

function AudiencesList({ flow, act }: { flow: FlowState; act: Act }) {
  const [open, setOpen] = useState(false)
  const audiences = flow.audiences ?? []
  useSectionCount(audiences.length)
  return (
    <>
      <CollectionView
        items={audiences}
        getKey={(audience) => audience.id}
        searchFields={(audience) => [audience.name]}
        searchPlaceholder="Search audiences"
        viewKey="marketing-audiences"
        fixedView="list"
        createAction={{ label: "New audience", onClick: () => setOpen(true) }}
        empty={{ icon: Users, title: "No audiences yet", description: "Add the groups of people you want to reach.", action: <Button onClick={() => setOpen(true)}>New audience</Button> }}
        card={(audience) => ({
          title: audience.name,
          icon: <Users className="size-4 text-muted-foreground" aria-hidden="true" />,
          placeholder: <Users className="size-8 text-muted-foreground/60" aria-hidden="true" />,
        })}
        itemActions={(audience) => ({
          noun: "audience",
          name: audience.name,
          onDelete: () => act({ action: "remove", step: "audiences", id: audience.id }),
          deleteMessage: `${audience.name} will be removed from your audiences.`,
        })}
      />
      <FieldsDialog open={open} onOpenChange={setOpen} title="New audience" fields={[{ name: "name", placeholder: "Audience", required: true }]} submitLabel="Add" onSubmit={(values) => act({ action: "add", step: "audiences", ...values })} />
    </>
  )
}
