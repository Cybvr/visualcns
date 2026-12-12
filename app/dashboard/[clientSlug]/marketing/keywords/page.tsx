"use client"

import { useState } from "react"
import { Tag } from "lucide-react"

import { useSectionCount } from "@/components/company/company-page-context"
import { FieldsDialog, StepPage, keywordsOf, type Act } from "@/components/company/sections/marketing-flow"
import { CollectionView } from "@/components/dashboard/collection-view"
import { Button } from "@/components/ui/button"
import type { FlowState } from "@/lib/marketing-flow"

/** Marketing → Keywords: the company's own keywords and the ones research found. */
export default function KeywordsPage() {
  return <StepPage render={(flow, act) => <KeywordsList flow={flow} act={act} />} />
}

function KeywordsList({ flow, act }: { flow: FlowState; act: Act }) {
  const [open, setOpen] = useState(false)
  // Your keywords and the ones research found, as one list (deduped, yours first).
  const words = keywordsOf(flow)
  const seen = new Set(words.map((word) => word.toLowerCase()))
  useSectionCount(words.length)
  const save = (next: string[]) => act({ action: "keywords", keywords: next })

  async function add(value: string) {
    const fresh = value.split(",").map((item) => item.trim()).filter((item) => item && !seen.has(item.toLowerCase()))
    if (fresh.length) await save([...words, ...fresh])
  }

  return (
    <>
      <CollectionView
        items={words}
        getKey={(word) => word}
        searchFields={(word) => [word]}
        searchPlaceholder="Search keywords"
        viewKey="marketing-keywords"
        fixedView="list"
        createAction={{ label: "New keyword", onClick: () => setOpen(true) }}
        empty={{ icon: Tag, title: "No keywords yet", description: "Add the terms you want to rank and be found for.", action: <Button onClick={() => setOpen(true)}>New keyword</Button> }}
        card={(word) => ({
          title: word,
          icon: <Tag className="size-4 text-muted-foreground" aria-hidden="true" />,
          placeholder: <Tag className="size-8 text-muted-foreground/60" aria-hidden="true" />,
        })}
        itemActions={(word) => ({
          noun: "keyword",
          name: word,
          onRename: (name) => save(words.map((item) => (item === word ? name.trim() : item)).filter(Boolean)),
          onDelete: () => save(words.filter((item) => item !== word)),
          deleteMessage: `${word} will be removed from your keywords.`,
        })}
      />
      <FieldsDialog open={open} onOpenChange={setOpen} title="New keyword" fields={[{ name: "keyword", placeholder: "Keyword", required: true }]} submitLabel="Add" onSubmit={(values) => add(values.keyword)} />
    </>
  )
}
