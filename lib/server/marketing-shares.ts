import { randomBytes } from "node:crypto"

import type { CampaignCreative } from "@/lib/campaign-creatives"
import { adminServices } from "@/lib/firebase-admin"
import type { FlowState } from "@/lib/marketing-flow"

/*
 * Public links for one email, post or ad. The link's id is random and exists only
 * while sharing is on: switching it off deletes it, so an old link stops working.
 */

export const SHARES_COLLECTION = "marketingShares"

type Share = {
  companyId: string
  kind: "email" | "post" | "ad"
  /** The document it lives in: a Marketing run, or the post itself. */
  path: string
  itemId: string
}

export async function createShare(db: FirebaseFirestore.Firestore, share: Share) {
  const id = randomBytes(16).toString("hex")
  await db.collection(SHARES_COLLECTION).doc(id).create({ ...share, createdAt: new Date().toISOString() })
  return id
}

export async function removeShare(db: FirebaseFirestore.Firestore, id: string) {
  await db.collection(SHARES_COLLECTION).doc(id).delete()
}

/** What a visitor with the link sees. Who an email goes to is never part of it. */
export async function loadShare(id: string) {
  if (!/^[a-f0-9]{32}$/.test(id)) return null
  const { db } = adminServices()
  const share = (await db.collection(SHARES_COLLECTION).doc(id).get()).data() as Share | undefined
  if (!share) return null
  const [item, org] = await Promise.all([db.doc(share.path).get(), db.collection("organizations").doc(share.companyId).get()])
  const brand = { name: String(org.get("name") || ""), logoUrl: String(org.get("logoUrl") || "") || undefined }
  if (share.kind === "post") {
    const post = item.data() as CampaignCreative | undefined
    if (post?.shareId !== id) return null
    return { kind: "post" as const, brand, title: post.title, body: post.body ?? "", image: post.mediaUrl }
  }
  const flow = item.get("flow") as FlowState | undefined
  if (share.kind === "email") {
    const email = flow?.emails?.find((row) => row.id === share.itemId && row.shareId === id)
    return email ? { kind: "email" as const, brand, title: email.subject, body: email.body, image: email.image, previewText: email.previewText } : null
  }
  const ad = flow?.ads?.find((row) => row.id === share.itemId && row.shareId === id)
  return ad ? { kind: "ad" as const, brand, title: ad.headline, body: ad.text, image: ad.image, cta: ad.cta, link: ad.link } : null
}
