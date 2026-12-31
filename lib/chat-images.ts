export type ChatImage = { alt: string; url: string }

/** A picture Gaia made. Only our own storage is shown, so a reply can't load an image from anywhere else. */
function chatImage(line: string): ChatImage | null {
  const match = /^!\[([^\]]*)\]\((https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/([^/]+)\/o\/chat-images%2F[^)\s]+)\)$/.exec(line.trim())
  const bucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
  return match && (!bucket || match[3] === bucket) ? { alt: match[1] || "Image", url: match[2] } : null
}

/** The pictures in a reply, and the words without them. */
export function splitChatImages(content: string) {
  const images: ChatImage[] = []
  const words = content.split("\n").filter((line) => {
    const image = chatImage(line)
    if (image) images.push(image)
    return !image
  })
  return { text: words.join("\n").trim(), images }
}

/** When a picture was made: its file name starts with the time. */
export function chatImageTime(url: string) {
  return Number(/%2F(\d{13})_[^%/]*$/.exec(url.split("?")[0])?.[1]) || 0
}
