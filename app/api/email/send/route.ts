import { readSent, sendMail } from "@/lib/server/send-mail"

export const maxDuration = 300

export function GET(request: Request) {
  return readSent(request, false)
}

export function POST(request: Request) {
  return sendMail(request, false)
}
