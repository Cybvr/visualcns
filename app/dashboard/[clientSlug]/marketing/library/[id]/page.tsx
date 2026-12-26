"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { Copy, Ellipsis, FileCheck, MessageCircle, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { useCompanyPage } from "@/components/company/company-page-context"
import { ItemHeader, SheetRows } from "@/components/company/item-page"
import { articleText, copyArticle, useArticles, type ArticleRequest } from "@/components/company/sections/use-articles"
import { useItemActionDialogs } from "@/components/dashboard/item-menu"
import { useHideHeader, useHideMobileFooter, useRecordTitle } from "@/components/dashboard/page-title-context"
import { RichTextEditor } from "@/components/dashboard/rich-text-editor"
import { BottomSheet, SheetAction } from "@/components/ui/bottom-sheet"
import { Button } from "@/components/ui/button"
import type { Article } from "@/lib/marketing-flow"

/** One article from the Library, on its own page. */
export default function ArticlePage() {
  const { id } = useParams<{ id: string }>()
  const { sectionHref } = useCompanyPage()
  const { articles, error, request } = useArticles()
  const article = articles?.find((item) => item.id === id)

  if (error && !article) return <p role="alert" className="mt-6 text-destructive">{error}</p>
  if (!articles) return <div className="mt-6 h-96 w-full animate-pulse rounded-xl bg-muted/50" aria-busy="true" />
  if (!article) {
    return (
      <div className="mt-10 text-center">
        <p className="text-muted-foreground">This article isn&apos;t in the Library.</p>
        <Button asChild variant="outline" className="mt-4"><Link href={sectionHref("library")}>Back to Library</Link></Button>
      </div>
    )
  }
  // A new key when Gaia changed it, so the page shows the new words.
  return <ArticleEditor key={`${article.id}:${article.updatedAt}`} article={article} request={request} />
}

function ArticleEditor({ article, request }: { article: Article; request: ArticleRequest }) {
  const { sectionHref } = useCompanyPage()
  const router = useRouter()
  const gaia = useOptionalAgent()
  const [title, setTitle] = useState(article.title)
  const [body, setBody] = useState(article.body)
  const [status, setStatus] = useState(article.status)
  const [note, setNote] = useState("")
  const [menu, setMenu] = useState(false)
  const dialogs = useItemActionDialogs()
  useRecordTitle(title || "Untitled article")
  useHideHeader(true)
  useHideMobileFooter(true)

  // Saves a moment after typing stops, and at once when leaving, so nothing has to be pressed.
  const latest = useRef({ title, body, status })
  latest.current = { title, body, status }
  const saved = useRef(JSON.stringify(latest.current))
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const deleted = useRef(false)
  const save = useRef(async () => {})
  save.current = () => {
    const run = queue.current.then(async () => {
      const next = JSON.stringify(latest.current)
      if (deleted.current || next === saved.current) return
      setNote("Saving...")
      try {
        await request({ action: "save", id: article.id, ...latest.current, title: latest.current.title.trim() || "Untitled article" })
        saved.current = next
        setNote("Saved")
      } catch (error) {
        setNote("Not saved")
        toast.error(error instanceof Error ? error.message : "Couldn't save that.")
      }
    })
    queue.current = run
    return run
  }
  useEffect(() => {
    const timer = setTimeout(() => void save.current(), 800)
    return () => clearTimeout(timer)
  }, [title, body, status])
  useEffect(() => {
    const flush = () => { if (document.visibilityState === "hidden") void save.current() }
    document.addEventListener("visibilitychange", flush)
    return () => {
      document.removeEventListener("visibilitychange", flush)
      void save.current()
    }
  }, [])

  async function remove() {
    deleted.current = true
    try {
      await queue.current
      await request({ action: "remove", id: article.id })
      router.push(sectionHref("library"))
    } catch (error) {
      deleted.current = false
      toast.error(error instanceof Error ? error.message : "Couldn't delete that.")
    }
  }

  async function useInGaia() {
    await save.current()
    gaia?.startChat(`Read the article "${title.trim() || "Untitled article"}" in our Library. I want to work from it.`)
  }

  return (
    <div className="flex min-h-full min-w-0 flex-1 flex-col">
      <ItemHeader label={[note === "Not saved" ? note : status, `${wordCount(body)} words`].join(" · ")} onBack={() => router.push(sectionHref("library"))}>
        <Button type="button" variant="ghost" size="icon" className="size-10" aria-label="More" onClick={() => setMenu(true)}><Ellipsis className="size-dashboard-icon" aria-hidden="true" /></Button>
      </ItemHeader>
      <RichTextEditor
        value={body}
        onChange={setBody}
        toolbar="page"
        ariaLabel="Article"
        placeholder="Start writing"
        aboveContent={
          <h1 className="pt-4 text-foreground">
            <textarea
              value={title}
              onChange={(event) => setTitle(event.target.value.replace(/\n/g, " "))}
              placeholder="Add a title"
              aria-label="Title"
              maxLength={200}
              rows={1}
              className="block w-full resize-none bg-transparent outline-none [field-sizing:content] placeholder:text-muted-foreground"
            />
          </h1>
        }
      />
      <BottomSheet open={menu} onOpenChange={setMenu} title="Article">
        <SheetRows>
          <SheetAction icon={<FileCheck aria-hidden="true" />} onClick={() => { setStatus(status === "Published" ? "Draft" : "Published"); setMenu(false) }}>{status === "Published" ? "Mark as draft" : "Mark as published"}</SheetAction>
          {gaia && <SheetAction icon={<MessageCircle aria-hidden="true" />} onClick={() => { setMenu(false); void useInGaia() }}>Use in Gaia</SheetAction>}
          <SheetAction icon={<Copy aria-hidden="true" />} onClick={() => { copyArticle(title, body); setMenu(false) }}>Copy</SheetAction>
          {dialogs && <SheetAction icon={<Trash2 aria-hidden="true" />} destructive onClick={() => { setMenu(false); dialogs.remove({ noun: "article", name: title || "Untitled article", onDelete: remove }) }}>Delete</SheetAction>}
        </SheetRows>
      </BottomSheet>
    </div>
  )
}

const wordCount = (html: string) => articleText(html).split(/\s+/).filter(Boolean).length
