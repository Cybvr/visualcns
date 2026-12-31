import { redirect } from "next/navigation"

export default async function LegacyPlayground({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const { open } = await searchParams
  redirect(open ? "/admin/chat?open=" + encodeURIComponent(open) : "/admin/chat")
}
