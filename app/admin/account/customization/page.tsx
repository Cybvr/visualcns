"use client"

import { redirect } from "next/navigation"
import { useAuth } from "@/components/auth-provider"

export default function LegacyCustomizationPage() {
  const { loading, isAdmin } = useAuth()
  if (loading) return null
  redirect(isAdmin ? "/admin/settings/theme" : "/admin/account")
}
