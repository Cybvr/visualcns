import { NextResponse, type NextRequest } from "next/server"

import { authorizeSocial, canPublish, companyAccountIds, listOf, socialApi, socialApiKey, socialFailure, text } from "@/lib/server/social-api"
import type { GoogleBusinessInfo, GoogleBusinessProfile, GoogleHoursPeriod, GooglePhoto, GooglePost, GoogleReview } from "@/lib/social"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * A company's Google Business Profile, through SocialAPI.
 * - GET ?companyId=               the listing, its rating and its hours
 * - PUT { companyId, changes }    edits the listing; Google reviews each edit before it goes live
 */

type Raw = Record<string, unknown>

const record = (value: unknown): Raw => (value && typeof value === "object" && !Array.isArray(value) ? value as Raw : {})
const numberOrNull = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null)

function failure(error: unknown) {
  const { body, status } = socialFailure(error)
  return NextResponse.json(body, { status })
}

/** The company's connected Google account, if it has one. */
async function googleAccount(db: FirebaseFirestore.Firestore, companyId: string) {
  const accounts = await companyAccountIds(db, companyId)
  return accounts.find((account) => account.platform === "google") ?? null
}

function hours(value: unknown): GoogleHoursPeriod[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => {
    const period = record(item)
    return { open_day: text(period.open_day), open_time: text(period.open_time), close_day: text(period.close_day), close_time: text(period.close_time) }
  }).filter((period) => period.open_day)
}

function address(value: unknown) {
  const place = record(value)
  const lines = Array.isArray(place.address_lines) ? place.address_lines.map(text) : []
  return [...lines, text(place.locality), text(place.administrative_area), text(place.postal_code)].filter(Boolean).join(", ")
}

const PHOTOS = 12
const REVIEWS = 5
const POSTS = 5

const http = (value: unknown) => (typeof value === "string" && /^https?:\/\//.test(value) ? value : "")

function photos(value: unknown): GooglePhoto[] {
  return listOf(value).map((item) => {
    const media = record(item.media)
    return { id: text(item.id), url: http(media.url) || http(item.thumbnail_url), category: text(item.category), type: text(media.type) }
  }).filter((photo) => photo.url && photo.type !== "video").slice(0, PHOTOS).map(({ id, url, category }) => ({ id, url, category }))
}

function reviewList(value: unknown): GoogleReview[] {
  return listOf(value).slice(0, REVIEWS).map((item) => {
    const author = record(item.author)
    return {
      id: text(item.id),
      author: text(author.name) || "A Google user",
      avatar: http(author.avatar_url),
      rating: numberOrNull(item.rating) ?? 0,
      text: text(item.text),
      createdAt: text(item.created_at),
      reply: text(record(item.reply).text),
    }
  })
}

/** The latest published posts on this location, newest first. */
function postList(value: unknown, accountId: string): GooglePost[] {
  return listOf(value).flatMap((item): GooglePost[] => {
    const targets = Array.isArray(item.targets) ? item.targets.map(record) : []
    const target = targets.find((entry) => text(entry.account_id) === accountId)
    if (!target || text(target.status) !== "published") return []
    const media = Array.isArray(item.media) ? item.media.map(record) : []
    const image = media.map((entry) => http(entry.url) || http(entry.source)).find(Boolean) || ""
    return [{ id: text(item.id), text: text(target.text) || text(item.text), image, url: http(target.permalink), publishedAt: text(target.published_at) || text(item.published_at) }]
  }).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, POSTS)
}

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    const { db, agencyId, org, role } = await authorizeSocial(request, companyId)
    const info: GoogleBusinessInfo = { configured: Boolean(await socialApiKey(agencyId)), canEdit: canPublish(role, org), accountId: "", status: "", profile: null }
    if (!info.configured) return NextResponse.json(info)

    const saved = await googleAccount(db, companyId)
    if (!saved) return NextResponse.json(info)
    info.accountId = saved.id

    const account = listOf(await socialApi(agencyId, "/accounts")).find((item) => text(item.id) === saved.id)
    if (!account) {
      info.status = "disconnected"
      return NextResponse.json(info)
    }
    info.status = text(account.status) || "active"
    const loginId = text(account.login_id)
    if (!loginId) return NextResponse.json(info)

    const account_ = encodeURIComponent(saved.id)
    // Only the listing itself is required; photos, reviews and posts show when Google has them.
    const [locations, reviews, media, posts] = await Promise.all([
      socialApi(agencyId, `/platforms/google/logins/${encodeURIComponent(loginId)}/locations`),
      socialApi(agencyId, `/inbox/reviews/${account_}`, { query: { limit: String(REVIEWS), order: "newest" } }).catch(() => ({})),
      socialApi(agencyId, `/platforms/google/accounts/${account_}/media`, { query: { limit: String(PHOTOS) } }).catch(() => ({})),
      socialApi(agencyId, "/posts", { query: { platform: "google", account_ids: saved.id, limit: "20" } }).catch(() => ({})),
    ])
    const list = Array.isArray(locations.locations) ? locations.locations.map(record) : []
    const location = list.find((item) => text(item.assigned_account_id) === saved.id)
    if (!location) return NextResponse.json(info)
    const details = record(location.details)
    const summary = record(record(reviews).summary)

    const profile: GoogleBusinessProfile = {
      name: text(location.name),
      description: text(location.bio),
      category: text(location.category) || text(record(details.primary_category).display_name),
      phone: text(details.primary_phone),
      website: text(details.website_uri),
      address: address(details.storefront_address),
      mapsUri: text(location.maps_uri),
      reviewUri: text(details.new_review_uri),
      openStatus: text(details.open_status),
      hours: hours(details.regular_hours),
      rating: numberOrNull(summary.average_rating),
      reviewCount: numberOrNull(summary.total_count),
      pendingEdits: details.has_pending_edits === true,
      photos: photos(media),
      reviews: reviewList(reviews),
      posts: postList(posts, saved.id),
    }
    info.profile = profile
    return NextResponse.json(info)
  } catch (error) {
    return failure(error)
  }
}

const DAYS = new Set(["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"])
const TIME = /^([01]\d|2[0-4]):[0-5]\d$/

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { companyId?: unknown; changes?: unknown }
    const companyId = typeof body.companyId === "string" ? body.companyId.trim() : ""
    const { db, agencyId, org, role } = await authorizeSocial(request, companyId)
    if (!canPublish(role, org)) return NextResponse.json({ error: "Your company admin manages this listing." }, { status: 403 })
    const saved = await googleAccount(db, companyId)
    if (!saved) return NextResponse.json({ error: "Connect Google Business first." }, { status: 404 })

    // Send only what changed: SocialAPI clears any field sent empty.
    const changes = record(body.changes)
    const update: Raw = {}
    if (typeof changes.name === "string" && changes.name.trim()) update.title = changes.name.trim()
    if (typeof changes.description === "string") update.description = changes.description.trim()
    if (typeof changes.phone === "string" && changes.phone.trim()) update.phone_numbers = { primary_phone: changes.phone.trim() }
    if (typeof changes.website === "string") update.website_uri = changes.website.trim()
    if (Array.isArray(changes.hours)) {
      const periods = hours(changes.hours)
      const valid = periods.every((period) => DAYS.has(period.open_day) && DAYS.has(period.close_day) && TIME.test(period.open_time) && TIME.test(period.close_time))
      if (!valid) return NextResponse.json({ error: "Check the opening hours." }, { status: 400 })
      update.regular_hours = { periods }
    }
    if (!Object.keys(update).length) return NextResponse.json({ error: "Nothing to change." }, { status: 400 })

    await socialApi(agencyId, `/platforms/google/accounts/${encodeURIComponent(saved.id)}`, { method: "PUT", body: update })
    return NextResponse.json({ ok: true })
  } catch (error) {
    return failure(error)
  }
}
