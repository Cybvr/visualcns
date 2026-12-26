"use client"

import { mediaKindForUrl } from "@/lib/media"
import { useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"

import { PostCard } from "@/components/dashboard/post-card"
import { CLIENT_FILE_MAX_BYTES, uploadFileToStorage } from "@/lib/documents"

export type SocialDraftCardProps = {
  title: string
  image?: string
  /** The line beside the buttons, such as the audience and button. */
  meta?: ReactNode
  /** The card's own menu, beside Upload. */
  headerAction?: ReactNode
  /** Publishes the draft; without it the card has no Publish button. */
  onPublish?: () => void
  /** Save a new image on the draft; an empty URL clears it. */
  onImageChange?: (url: string) => Promise<void>
  /** Told when someone wants the words changed, so their step can open an editor. */
  onEdit?: () => void
}

/**
 * One social draft, post or ad, drawn by the shared post card: its title,
 * its picture, and what can be done to it. Shared by the
 * Social Media and Ads steps so the two read as one surface.
 */
export function SocialDraftCard({ title, image, meta, headerAction, onPublish, onImageChange, onEdit }: SocialDraftCardProps) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function upload(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith("image/")) return toast.error("Choose an image.")
    if (file.size > CLIENT_FILE_MAX_BYTES) return toast.error("That image is too large.")
    setBusy(true)
    try {
      await onImageChange?.(await uploadFileToStorage(file))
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
        onEdit={onEdit}
        headerAction={headerAction}
        // A draft has not gone anywhere yet, so it only offers Schedule when one was given.
        onAction={onPublish}
        onMediaClick={onImageChange ? () => input.current?.click() : onEdit}
        mediaBusy={busy}
        post={{
          title,
          note: meta,
          mediaUrl: image,
          mediaType: image ? mediaKindForUrl(image) : "image",
        }}
      />
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(event) => void upload(event.target.files?.[0])} />
    </>
  )
}
