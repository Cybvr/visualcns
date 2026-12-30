import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight, ArrowRight } from "lucide-react"
import type { BlogPost } from "@/lib/blog"

export const guideSlugs = ["buyers-ask-ai-first", "the-quiet-power-of-answering-every-review", "your-website-is-your-first-impression"]
export const checkSlug = "what-a-proper-online-presence-score-shows-you"

export function GuideShelf({posts}: {posts: BlogPost[]}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {guideSlugs.map((slug, i) => {
        const post = posts.find(item => item.slug === slug)
        if (!post) return null
        return (
          <Link key={slug} href={post.url} className={"group flex flex-col overflow-hidden rounded-2xl border bg-card transition-colors hover:border-primary " + (i ? "" : "sm:col-span-2 lg:row-span-2")}>
            {post.image && <div className={"relative grow overflow-hidden bg-muted " + (i ? "aspect-[16/10]" : "aspect-[16/9]")}>
              <Image src={post.image} alt="" fill sizes={i ? "(min-width:1024px) 270px, 90vw" : "(min-width:1024px) 550px, 90vw"} style={i === 2 ? {objectFit: "contain", backgroundColor: "#f4f3f1"} : undefined} className="object-cover transition-transform group-hover:scale-105 motion-reduce:transition-none" />
            </div>}
            <div className={"flex items-center justify-between gap-3 " + (i ? "p-4" : "p-5 sm:p-7")}>
              <span className={"font-bold leading-tight tracking-tight " + (i ? "text-xl" : "text-2xl sm:text-4xl")}>{post.title}</span>
              <ArrowUpRight aria-hidden className="size-6 shrink-0 text-primary" />
            </div>
          </Link>
        )
      })}
      <Link href={"/blog/" + checkSlug} className="flex items-center justify-between gap-4 rounded-2xl bg-primary p-5 text-primary-foreground hover:brightness-95 sm:col-span-2">
        <span><span className="block text-xl font-bold">Free local visibility check</span>Answer six questions and get a list of fixes.</span>
        <ArrowRight aria-hidden className="size-6 shrink-0" />
      </Link>
    </div>
  )
}
