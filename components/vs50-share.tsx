"use client"

import { FaFacebook, FaInstagram, FaLinkedinIn, FaRegEnvelope, FaXTwitter } from "react-icons/fa6"
import { toast } from "sonner"

const ORIGIN = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://www.visualcns.com"
const item = "inline-flex size-10 items-center justify-center text-foreground hover:text-muted-foreground"

/** Share icons for a VS50 edition. */
export function Vs50Share({ path, title }: { path: string; title: string }) {
  const link = `${ORIGIN}${path}`
  const url = encodeURIComponent(link)
  const text = encodeURIComponent(title)
  const links = [
    { label: "Share on Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${url}`, icon: FaFacebook },
    { label: "Share on X", href: `https://x.com/intent/post?text=${text}&url=${url}`, icon: FaXTwitter },
    { label: "Share on LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`, icon: FaLinkedinIn },
    { label: "Share by email", href: `mailto:?subject=${text}&body=${url}`, icon: FaRegEnvelope },
  ]

  // Instagram has no web share link, so copy the address to paste there.
  async function copyForInstagram() {
    try {
      await navigator.clipboard.writeText(link)
      toast.success("Link copied. Paste it into Instagram.")
    } catch {
      toast.error("Could not copy the link")
    }
  }

  return (
    <div className="-ml-2.5 mt-6 flex items-center gap-4 sm:gap-8">
      {links.map(({ label, href, icon: Icon }) => (
        <a
          key={label}
          href={href}
          aria-label={label}
          className={item}
          {...(href.startsWith("mailto:") ? {} : { target: "_blank", rel: "noreferrer" })}
        >
          <Icon className="size-5" aria-hidden="true" />
        </a>
      ))}
      <button type="button" aria-label="Copy link for Instagram" className={item} onClick={() => void copyForInstagram()}>
        <FaInstagram className="size-5" aria-hidden="true" />
      </button>
    </div>
  )
}
