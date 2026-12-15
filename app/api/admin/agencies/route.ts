import { NextResponse } from "next/server"

function retired() {
  return NextResponse.json({ error: "Manage companies and their teams from the company dashboard." }, { status: 410 })
}

export { retired as GET, retired as PATCH, retired as DELETE }
