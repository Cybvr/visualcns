"use client"

import { useEffect, useRef, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Check, List } from "lucide-react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { ItemMissing, ItemPage, ItemRowButton, ItemRowInput, SheetRows, useItemDraft, useItemRoute } from "@/components/company/item-page"
import { FlowProjectContext, forgetFlow, useFlow } from "@/components/company/sections/marketing-flow"
import { SendEmailComposer } from "@/components/company/sections/send-email-composer"
import { BottomSheet, SheetAction } from "@/components/ui/bottom-sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { getEmailLists, type EmailContactList } from "@/lib/email-lists"
import { companyMailbox } from "@/lib/mailbox"

/** One email, on its own page. */
export default function EmailPage() {
  const { project } = useItemRoute("outreach")
  return (
    <FlowProjectContext.Provider value={project ? { id: project, title: "" } : null}>
      <LoadedEmail />
    </FlowProjectContext.Provider>
  )
}

function LoadedEmail() {
  const { id } = useParams<{ id: string }>()
  const route = useItemRoute("outreach")
  const { flow, error, signedOut } = useFlow()
  const [opened, setOpened] = useState(false)
  const ready = Boolean(flow && (id === "new" || flow.emails?.some((item) => item.id === id)))
  // Once open it stays open, so deleting or moving it doesn't flash an error on the way out.
  useEffect(() => { if (ready) setOpened(true) }, [ready])
  if (flow && (ready || opened)) return <EmailEditor key={`${route.project}:${id}`} openId={id} />
  return <ItemMissing route={route} loading={!flow && !error && !signedOut} message={error || (signedOut ? "Please sign in." : "This email isn't here any more.")} />
}

function EmailEditor({ openId }: { openId: string }) {
  const { company } = useCompanyPage()
  const router = useRouter()
  const route = useItemRoute("outreach")
  const { flow, api, set, act } = useFlow()
  const [id, setId] = useState(openId)
  // Read after a first save in the same tap, when the page hasn't drawn with the new id yet.
  const latestId = useRef(openId)
  const currentId = () => latestId.current
  const email = flow?.emails?.find((item) => item.id === id)
  const { draft, dirty, change, markSaved } = useItemDraft({
    title: email?.subject ?? "", body: email?.body ?? "", image: email?.image ?? "",
    previewText: email?.previewText ?? "", listId: email?.listId ?? "", to: email?.to ?? "", personId: email?.personId ?? "",
  })
  const [lists, setLists] = useState<EmailContactList[] | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [sending, setSending] = useState(false)
  useEffect(() => {
    let active = true
    getEmailLists(companyMailbox(company.id)).then((rows) => { if (active) setLists(rows) }).catch(() => { if (active) setLists([]) })
    return () => { active = false }
  }, [company.id])

  const person = draft.personId ? flow?.people?.find((item) => item.id === draft.personId) : undefined
  const list = lists?.find((item) => item.id === draft.listId)
  const sendTo = draft.listId ? list?.name ?? (lists ? "List no longer exists" : "Loading list") : person ? person.name : draft.to

  async function save() {
    const fresh = !email
    const { flow: next } = await api({
      ...(fresh ? { action: "add" } : { action: "email", id }), step: "emails",
      subject: draft.title, body: draft.body, image: draft.image, previewText: draft.previewText, listId: draft.listId, to: draft.to, personId: draft.personId,
    })
    if (fresh) {
      const made = next.emails!.at(-1)!.id
      latestId.current = made
      setId(made)
      window.history.replaceState(null, "", route.hrefFor(made))
    }
    set(next)
    markSaved(draft)
  }

  return (
    <>
      <ItemPage
        noun="Email"
        status={email?.sent ? "Sent" : "Draft"}
        draft={draft}
        onChange={change}
        dirty={dirty}
        onSave={save}
        saved={Boolean(email)}
        titlePlaceholder="Subject"
        bodyPlaceholder="Write your email"
        titleMax={120}
        bodyMax={4000}
        preview={{ kind: "email", brand: { name: company.name, logoUrl: company.logoUrl }, title: draft.title, body: draft.body, image: draft.image, previewText: draft.previewText }}
        rows={(
          <>
            <ItemRowInput label="Preview text" placeholder="Shown in the inbox" value={draft.previewText} onChange={(previewText) => change({ previewText })} maxLength={200} />
            <ItemRowButton label="Send to" placeholder="Choose list" value={sendTo} onClick={() => setChoosing(true)} />
          </>
        )}
        main={{ label: email?.sent ? "Send again" : "Send email", onClick: () => setSending(true) }}
        shareId={email?.shareId}
        onShareChange={async (anyone) => set((await api({ action: "share", step: "emails", id, anyone })).flow)}
        onDuplicate={async () => {
          const { flow: next } = await api({ action: "duplicate", step: "emails", id: currentId() })
          set(next)
          router.push(route.hrefFor(next.emails!.at(-1)!.id))
        }}
        onMove={async (toProjectId) => {
          const moving = currentId()
          const { flow: next } = await api({ action: "move", step: "emails", id: moving, toProjectId })
          forgetFlow(company.id, toProjectId)
          set(next)
          router.replace(route.hrefFor(moving, toProjectId, false))
        }}
        onDelete={async () => set((await api({ action: "remove", step: "emails", id })).flow)}
        route={route}
        id={id}
      />
      <BottomSheet open={choosing} onOpenChange={setChoosing} title="Send to">
        <SheetRows>
          {!lists && <p role="status" className="pb-3">Loading lists</p>}
          {lists?.length === 0 && <p className="pb-3">No email lists yet.</p>}
          {lists?.map((item) => (
            <SheetAction key={item.id} icon={<List aria-hidden="true" />} trailing={item.id === draft.listId ? <Check aria-label="Chosen" /> : undefined} onClick={() => { change({ listId: item.id, to: "", personId: "" }); setChoosing(false) }}>{item.name}</SheetAction>
          ))}
        </SheetRows>
        <form className="mt-4 space-y-3 border-t border-border pt-4" onSubmit={(event) => { event.preventDefault(); setChoosing(false) }}>
          <label htmlFor="email-send-to">Or one person</label>
          <Input id="email-send-to" type="email" placeholder="Email address" maxLength={200} value={person ? person.email ?? "" : draft.to} onChange={(event) => change({ to: event.target.value, listId: "", personId: "" })} />
          <Button type="submit" className="w-full">Done</Button>
        </form>
      </BottomSheet>
      {sending && email && <SendEmailComposer email={email} person={person} act={act} onClose={() => setSending(false)} />}
    </>
  )
}
