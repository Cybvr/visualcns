"use client"

import { useEffect, useRef, useState } from "react"
import { useParams, useRouter } from "next/navigation"

import { useCompanyPage } from "@/components/company/company-page-context"
import { ItemMissing, ItemPage, ItemRowInput, ItemRowSelect, useItemDraft, useItemRoute } from "@/components/company/item-page"
import { LaunchAdDialog } from "@/components/company/sections/marketing-cards"
import { AdMediaTools, FlowProjectContext, useFlow } from "@/components/company/sections/marketing-flow"
import { AD_BUTTONS } from "@/lib/marketing-flow"

/** One ad, on its own page. */
export default function AdPage() {
  const { project } = useItemRoute("ads")
  return (
    <FlowProjectContext.Provider value={project ? { id: project, title: "" } : null}>
      <LoadedAd />
    </FlowProjectContext.Provider>
  )
}

function LoadedAd() {
  const { id } = useParams<{ id: string }>()
  const route = useItemRoute("ads")
  const { flow, error, signedOut } = useFlow()
  const [opened, setOpened] = useState(false)
  const ready = Boolean(flow && (id === "new" || flow.ads?.some((item) => item.id === id)))
  // Once open it stays open, so deleting or moving it doesn't flash an error on the way out.
  useEffect(() => { if (ready) setOpened(true) }, [ready])
  if (flow && (ready || opened)) return <AdEditor key={`${route.project}:${id}`} openId={id} />
  return <ItemMissing route={route} loading={!flow && !error && !signedOut} message={error || (signedOut ? "Please sign in." : "This ad isn't here any more.")} />
}

function AdEditor({ openId }: { openId: string }) {
  const { company } = useCompanyPage()
  const router = useRouter()
  const route = useItemRoute("ads")
  const { flow, api, set, act } = useFlow()
  const [id, setId] = useState(openId)
  // Read after a first save in the same tap, when the page hasn't drawn with the new id yet.
  const latestId = useRef(openId)
  const currentId = () => latestId.current
  const ad = flow?.ads?.find((item) => item.id === id)
  const { draft, dirty, change, markSaved } = useItemDraft({
    title: ad?.headline ?? "", body: ad?.text ?? "", image: ad?.image ?? "", cta: ad?.cta ?? "Learn more", link: ad?.link ?? "", audienceId: ad?.audienceId ?? "",
  })
  const [launching, setLaunching] = useState(false)
  const audiences = flow?.audiences ?? []
  // An older ad can say something that isn't on the list; it stays until another is picked.
  const words = ad?.cta && !AD_BUTTONS.includes(ad.cta) ? [ad.cta, ...AD_BUTTONS] : AD_BUTTONS
  const buttons = [{ value: "", label: "No button" }, ...words.map((word) => ({ value: word, label: word }))]

  async function save() {
    const fresh = !ad
    const { flow: next } = await api({
      ...(fresh ? { action: "add", step: "ads" } : { action: "ad", id }),
      headline: draft.title, text: draft.body, image: draft.image, cta: draft.cta, link: draft.link, audienceId: draft.audienceId,
    })
    const made = fresh ? next.ads!.at(-1)! : next.ads!.find((item) => item.id === id)
    if (fresh) {
      latestId.current = made!.id
      setId(made!.id)
      window.history.replaceState(null, "", route.hrefFor(made!.id))
    }
    set(next)
    // The button's words and the link come back tidied up.
    const kept = { ...draft, cta: made?.cta ?? draft.cta, link: made?.link ?? "" }
    change(kept)
    markSaved(kept)
  }

  return (
    <>
      <ItemPage
        noun="Ad"
        status={ad?.launched ? "Launched" : "Draft"}
        draft={draft}
        onChange={change}
        dirty={dirty}
        onSave={save}
        saved={Boolean(ad)}
        titlePlaceholder="Headline"
        bodyPlaceholder="Ad text"
        titleMax={80}
        bodyMax={300}
        video
        mediaTools={({ saveFirst, ...menu }) => (
          <AdMediaTools key={ad?.videoId} adId={ad?.id} videoId={ad?.videoId} act={act} selected={draft.image} savedId={async () => { await saveFirst(); return currentId() }} {...menu} />
        )}
        preview={{ kind: "ad", brand: { name: company.name, logoUrl: company.logoUrl }, title: draft.title, body: draft.body, image: draft.image, cta: draft.cta }}
        rows={(
          <>
            <ItemRowSelect label="Button" value={draft.cta} options={buttons} onChange={(cta) => change({ cta })} />
            <ItemRowInput label="Link" placeholder="Where it goes" value={draft.link} onChange={(link) => change({ link })} maxLength={300} type="url" />
            {audiences.length > 0 && <ItemRowSelect label="Audience" value={audiences.some((item) => item.id === draft.audienceId) ? draft.audienceId : ""} options={[{ value: "", label: "Everyone" }, ...audiences.map((item) => ({ value: item.id, label: item.name }))]} onChange={(audienceId) => change({ audienceId })} />}
          </>
        )}
        main={ad?.launched
          ? { label: "Mark as not launched", onClick: () => void act({ action: "review", step: "ads", id, done: false }) }
          : { label: "Launch ad", onClick: () => setLaunching(true) }}
        shareId={ad?.shareId}
        onShareChange={async (anyone) => set((await api({ action: "share", step: "ads", id, anyone })).flow)}
        onDuplicate={async () => {
          const { flow: next } = await api({ action: "duplicate", step: "ads", id: currentId() })
          set(next)
          router.push(route.hrefFor(next.ads!.at(-1)!.id))
        }}
        onDelete={async () => set((await api({ action: "remove", step: "ads", id })).flow)}
        route={route}
        id={id}
      />
      {ad && <LaunchAdDialog ad={ad} act={act} open={launching} onOpenChange={setLaunching} />}
    </>
  )
}
