import { randomUUID } from "crypto"

import { adminServices } from "@/lib/firebase-admin"
import type { AiMeter } from "@/lib/server/ai-meter"

/*
 * Marketing images with OpenAI's image model (gpt-image-2). One call makes an
 * image from a text prompt; we upload the bytes to Firebase Storage and hand back
 * a download URL the posts and ads can show. Model, size and quality are env
 * tunable: low quality keeps post/ad thumbnails cheap and quick. Note OpenAI's
 * floor is about 655k pixels, so sizes below ~816x816 are rejected.
 */

const IMAGE_MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2"
const IMAGE_SIZE = process.env.OPENAI_IMAGE_SIZE || "1024x1024"
const IMAGE_QUALITY = process.env.OPENAI_IMAGE_QUALITY || "low"

/** Generate one image from a prompt, store it, and return a Firebase Storage download URL. */
export async function generateMarketingImage(key: string, prompt: string, pathPrefix: string, meter?: AiMeter): Promise<string> {
  if (!key) throw new Error("Image generation isn't set up yet. Please contact support.")

  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: IMAGE_MODEL, prompt, size: IMAGE_SIZE, quality: IMAGE_QUALITY, n: 1 }),
    signal: AbortSignal.timeout(120000),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => "")
    throw new Error(`Image model error ${response.status}. ${detail.slice(0, 200)}`)
  }

  // gpt-image models always return base64, never a URL.
  const body = (await response.json()) as { data?: { b64_json?: string }[]; usage?: Parameters<AiMeter["image"]>[0] }
  const b64 = body.data?.[0]?.b64_json
  if (!b64) throw new Error("The image model returned no image.")
  if (body.usage) meter?.image(body.usage)
  const buffer = Buffer.from(b64, "base64")

  const { storage } = adminServices()
  const bucket = storage.bucket()
  const token = randomUUID()
  const path = `${pathPrefix}/${Date.now()}_${randomUUID().slice(0, 8)}.png`
  await bucket.file(path).save(buffer, { contentType: "image/png", metadata: { metadata: { firebaseStorageDownloadTokens: token } } })
  return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`
}
