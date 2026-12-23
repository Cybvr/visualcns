"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

import { useCompanyPage } from "@/components/company/company-page-context"

/** Assets is now the Library's Media tab. Old links land on the Library. */
export default function AssetsPage() {
  const { sectionHref } = useCompanyPage()
  const router = useRouter()
  useEffect(() => {
    router.replace(sectionHref("library"))
  }, [router, sectionHref])
  return null
}
