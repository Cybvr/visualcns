/** Saves a picture or video to the person's device. */
export async function saveMedia(url: string, name: string) {
  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error("Couldn't read the file.")
    const blob = await response.blob()
    const video = blob.type.startsWith("video/")
    const extension = blob.type.split("/")[1]?.split(/[;+]/)[0].replace("jpeg", "jpg").replace("quicktime", "mov") || (video ? "mp4" : "jpg")
    const link = document.createElement("a")
    const local = URL.createObjectURL(blob)
    link.href = local
    link.download = `${name.toLowerCase().replace(/\W+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || (video ? "video" : "image")}.${extension}`
    link.click()
    // Some phones read the file a moment after the click.
    window.setTimeout(() => URL.revokeObjectURL(local), 60_000)
  } catch {
    // Some hosts don't let a page read the file; opening it still lets it be saved.
    window.open(url, "_blank", "noopener")
  }
}
