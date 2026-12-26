"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { Copy, MessageCircle, MoreVertical } from "lucide-react"
import { toast } from "sonner"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { useCompanyPage } from "@/components/company/company-page-context"
import { PageActions } from "@/components/company/page-actions"
import { articleText, copyArticle, useArticles, type ArticleRequest } from "@/components/company/sections/use-articles"
import { ItemActionsMenu, ItemActionsRows } from "@/components/dashboard/item-menu"
import { useRecordTitle } from "@/components/dashboard/page-title-context"
import { RichTextEditor } from "@/components/dashboard/rich-text-editor"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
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
  useRecordTitle(title || "Untitled article")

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
    <div className="mx-auto mt-2 w-full min-w-0 max-w-3xl">
      <PageActions>
        <Button type="button" variant="outline" size="sm" onClick={() => setStatus(status === "Published" ? "Draft" : "Published")}>
          {status === "Published" ? "Mark as draft" : "Mark as published"}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="size-8 max-md:hidden" aria-label="More"><MoreVertical className="size-4" aria-hidden="true" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <ItemActionsMenu actions={{
              noun: "article",
              name: title || "Untitled article",
              extra: (
                <>
                  {gaia && <DropdownMenuItem onSelect={() => void useInGaia()}>Use in Gaia</DropdownMenuItem>}
                  <DropdownMenuItem onSelect={() => copyArticle(title, body)}>Copy</DropdownMenuItem>
                </>
              ),
              onDelete: remove,
            }} />
          </DropdownMenuContent>
        </DropdownMenu>
        {/* Phones: the same options as rows of the ⋮ sheet. */}
        <ItemActionsRows
          actions={{ noun: "article", name: title || "Untitled article", onDelete: remove }}
          extra={
            <>
              {gaia && <Button type="button" variant="ghost" className="md:hidden" onClick={() => void useInGaia()}><MessageCircle aria-hidden="true" />Use in Gaia</Button>}
              <Button type="button" variant="ghost" className="md:hidden" onClick={() => copyArticle(title, body)}><Copy aria-hidden="true" />Copy</Button>
            </>
          }
        />
      </PageActions>
      <RichTextEditor
        value={body}
        onChange={setBody}
        documentLayout
        ariaLabel="Article"
        placeholder="Write the article"
        aboveContent={
          <div className="px-5 pt-5 sm:px-8">
            <p className="text-muted-foreground" aria-live="polite">{[status, `${wordCount(body)} words`, note].filter(Boolean).join(" · ")}</p>
            <textarea
              value={title}
              onChange={(event) => setTitle(event.target.value.replace(/\n/g, " "))}
              placeholder="Title"
              aria-label="Title"
              maxLength={200}
              rows={1}
              className="mt-2 w-full resize-none bg-transparent text-foreground outline-none [field-sizing:content] placeholder:text-muted-foreground"
            />
          </div>
        }
      />
    </div>
  )
}

const wordCount = (html: string) => articleText(html).split(/\s+/).filter(Boolean).length
