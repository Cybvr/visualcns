"use client"

import { useEffect, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"

import { MobileHome } from "@/components/company/mobile-home"
import { NgaiHomeComposer } from "@/components/company/ngai-home-composer"
import { isCompanySection, useCompanyPage } from "@/components/company/company-page-context"

/**
 * The dashboard home: a greeting and a box to ask Ngai, which answers in the
 * docked panel beside it. The company's own details live on Business.
 */
export default function CompanyHomePage() {
  const { sectionHref } = useCompanyPage()
  const searchParams = useSearchParams()
  const router = useRouter()
  const redirected = useRef(false)

  // Older links put the section in ?tab=, and shared document links used /{slug}?doc=.
  // Task links intentionally stay on this page so TaskDetailSheet can open in place.
  const tab = searchParams.get("tab")
  const legacySettings = tab === "about"
  const legacySection = tab === "media" || tab === "documents" || tab === "finance" || tab === "drive" || tab === "notes"
    ? "documents"
    : isCompanySection(tab) && tab !== "about"
      ? tab
      : searchParams.get("doc")
        ? "documents"
        : null

  useEffect(() => {
    if ((!legacySection && !legacySettings) || redirected.current) return
    redirected.current = true
    const query = Object.fromEntries(searchParams.entries())
    delete query.tab
    if (legacySettings) {
      const homePath = sectionHref("about").split("?")[0]
      const nextSearch = new URLSearchParams(query).toString()
      router.replace(`${homePath}/settings${nextSearch ? `?${nextSearch}` : ""}`)
      return
    }
    router.replace(sectionHref(legacySection!, query))
  }, [legacySection, legacySettings, router, searchParams, sectionHref])

  if (legacySection || legacySettings) return null

  // Phones get the activity and setup checklist; larger screens the Ngai box.
  return (
    <>
      <MobileHome />
      <div className="max-md:hidden"><NgaiHomeComposer /></div>
    </>
  )
}
