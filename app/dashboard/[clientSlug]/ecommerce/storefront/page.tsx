"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

import { useCompanyPage } from "@/components/company/company-page-context"

/** eCommerce → Storefront: sends the viewer to the public store page buyers visit. */
export default function StorefrontPage() {
  const router = useRouter()
  const { company } = useCompanyPage()
  const href = `/${encodeURIComponent(company.slug || company.id)}/store`
  useEffect(() => { router.replace(href) }, [router, href])
  return <p className="mt-6 text-sm text-muted-foreground">Opening your storefront...</p>
}
