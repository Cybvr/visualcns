import { NextResponse } from "next/server"

// Keep paid lookups bounded per server instance. Set a project quota in Google Cloud too.
let windowStart = 0
let searches = 0

export async function POST(request: Request) {
  const key = process.env.GOOGLE_PLACES_API_KEY
  if (!key) return NextResponse.json({ unavailable: true })
  const body = await request.json().catch(() => null)
  const query = typeof body?.query === "string" ? body.query.trim() : ""
  if (!query || query.length > 120) return new Response(null, { status: 400 })
  if (Date.now() - windowStart > 60000) {
    windowStart = Date.now()
    searches = 0
  }
  if (++searches > 20) return new Response(null, { status: 429 })
  try {
    const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "places.displayName,places.formattedAddress,places.websiteUri,places.regularOpeningHours.weekdayDescriptions,places.nationalPhoneNumber,places.rating,places.userRatingCount",
      },
      body: JSON.stringify({ textQuery: query, pageSize: 3 }),
      signal: AbortSignal.timeout(7000),
    })
    if (!response.ok) throw new Error()
    const data = await response.json()
    return NextResponse.json({ places: data.places ?? [] })
  } catch {
    return NextResponse.json({ unavailable: true })
  }
}
