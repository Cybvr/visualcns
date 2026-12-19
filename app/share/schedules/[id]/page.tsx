"use client"

import { useParams } from "next/navigation"

import { SharedCampaignView } from "@/components/shared-campaign"

/** The schedule's public page. */
export default function SharedSchedulePage() {
  const { id = "" } = useParams<{ id: string }>()
  return <SharedCampaignView id={id} />
}
