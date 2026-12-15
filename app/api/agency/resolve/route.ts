import { NextResponse } from "next/server"

/** Compatibility for older clients that still look up white-label branding. */
export function GET() {
  return NextResponse.json({ agency: null })
}
