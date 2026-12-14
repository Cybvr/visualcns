"use client"

import { useParams } from "next/navigation"

import { SharedCampaignView } from "@/components/shared-campaign"

/** The campaign's public page. */
export default function SharedCampaignPage() {
  const { id = "" } = useParams<{ id: string }>()
  return <SharedCampaignView id={id} />
}
