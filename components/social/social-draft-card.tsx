"use client"

import { useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"

import { PostCard } from "@/components/dashboard/post-card"
import { CLIENT_FILE_MAX_BYTES, uploadFileToStorage } from "@/lib/documents"
import { cn } from "@/lib/utils"

export type SocialDraftCardProps = {
  title: string
  text: string
  image?: string
  /** A line under the title, such as the audience and button. */
  meta?: ReactNode
  /** The card's own menu, beside Upload. */
  headerAction?: ReactNode
  /** Whose business the draft speaks for. */
  brand?: { name: string; logoUrl?: string }
  /** Publishes the draft; without it the card has no Publish button. */
  onPublish?: () => void
  /** Save a new image on the draft; an empty URL clears it. */
  onImageChange: (url: string) => Promise<void>
  /** Told when someone wants the words changed, so their step can open an editor. */
  onEdit?: () => void
}

/**
 * One social draft, post or ad, drawn by the shared queue card: whose it is, what
 * it says, a square of its picture, and what can be done to it. Shared by the
 * Social Media and Ads steps so the two read as one surface.
 */
export function SocialDraftCard({ title, text, image, meta, headerAction, brand, onPublish, onImageChange, onEdit }: SocialDraftCardProps) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function upload(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith("image/")) return toast.error("Choose an image.")
    if (file.size > CLIENT_FILE_MAX_BYTES) return toast.error("That image is too large.")
    setBusy(true)
    try {
      await onImageChange(await uploadFileToStorage(file))
    } catch {
      toast.error("Couldn't upload that image.")
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ""
    }
  }

  return (
    <>
      <PostCard
        brand={brand ?? { name: "" }}
        onEdit={onEdit}
        headerAction={headerAction}
        // A draft has not gone anywhere yet, so it only offers Publish when one was given.
        onPublish={onPublish}
        hidePublish={!onPublish}
        onMediaClick={busy ? undefined : () => input.current?.click()}
        post={{
          title,
          caption: text,
          meta,
          mediaUrl: image,
          mediaType: "image",
          status: (
            <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", image ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-amber-500/10 text-amber-700 dark:text-amber-400")}>
              {image ? "Image ready" : "Needs image"}
            </span>
          ),
        }}
      />
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(event) => void upload(event.target.files?.[0])} />
    </>
  )
}
