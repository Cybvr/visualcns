import { redirect } from "next/navigation"

import { oldDocumentPath } from "@/lib/navigation"

/** Finance is gone. Its old links open what they pointed to, or the Library. */
export default async function FinanceRedirect({ params, searchParams }: { params: Promise<{ clientSlug: string }>; searchParams: Promise<{ doc?: string }> }) {
  const { clientSlug } = await params
  const { doc } = await searchParams
  redirect(oldDocumentPath(clientSlug, doc))
}
