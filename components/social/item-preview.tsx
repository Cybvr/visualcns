import { mediaKindForUrl } from "@/lib/media"
import { cn } from "@/lib/utils"

export type PreviewItem = {
  kind: "email" | "post" | "ad"
  brand: { name: string; logoUrl?: string }
  title: string
  body: string
  image?: string
  /** Emails: the line inboxes show after the subject. */
  previewText?: string
  /** Ads: the button's words and where it goes. */
  cta?: string
  link?: string
}

/** How an email, post or ad reads to the person who gets it. Used by its page's Preview and its public link. */
export function ItemPreview({ item }: { item: PreviewItem }) {
  const { kind, brand, title, body, image, previewText, cta, link } = item
  const button = cta && <span className="shrink-0 rounded-full border border-border px-3 py-1 surface-caption">{cta}</span>
  return (
    <article className="overflow-hidden rounded-xl border border-border bg-background shadow-sm [overflow-wrap:anywhere]">
      <div className="flex items-center gap-3 p-4">
        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-foreground">
          {brand.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logoUrl} alt="" className="size-full object-cover" />
          ) : initialsFor(brand.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-foreground">{brand.name || "Your brand"}</p>
          <p className="truncate surface-caption text-muted-foreground">{kind === "ad" ? "Promoted" : kind === "email" ? previewText || "Email" : "Post"}</p>
        </div>
      </div>
      {kind === "email" && <p className="px-4 pb-4 text-foreground">{title || "No subject"}</p>}
      {kind === "email" && <Media url={image} />}
      <p className={cn("whitespace-pre-line px-4 pb-4 text-foreground", kind === "email" && image && "pt-4", !body.trim() && "text-muted-foreground")}>{body.trim() || "Nothing written yet."}</p>
      {kind !== "email" && <Media url={image} />}
      {kind === "ad" && (
        <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/60 px-4 py-3">
          <p className={cn("min-w-0", title ? "text-foreground" : "text-muted-foreground")}>{title || "Headline"}</p>
          {link && button ? <a href={link} target="_blank" rel="noreferrer" className="shrink-0">{button}</a> : button}
        </div>
      )}
    </article>
  )
}

function Media({ url }: { url?: string }) {
  if (!url) return null
  return mediaKindForUrl(url) === "video"
    ? <video src={url} controls playsInline className="w-full" />
    // eslint-disable-next-line @next/next/no-img-element
    : <img src={url} alt="" className="w-full" />
}

function initialsFor(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "•"
}
