"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { updateUser } from "@/lib/users"

/** What this person pinned in this company's menu: "tool:email", "project:<id>", "chat:<id>". Saved on their own account. */
export function useSidebarPins(companyId: string) {
  const { user, appUser, isViewingAs } = useAuth()
  const saved = JSON.stringify(appUser?.sidebarPins?.[companyId] ?? [])
  const [pins, setPins] = useState<string[]>(() => JSON.parse(saved))
  useEffect(() => setPins(JSON.parse(saved)), [saved])

  const uid = user?.uid
  const toggle = useCallback((key: string) => {
    if (!uid) return
    const next = pins.includes(key) ? pins.filter((pin) => pin !== key) : [...pins, key]
    setPins(next)
    updateUser(uid, { [`sidebarPins.${companyId}`]: next }).catch(() => {
      setPins(pins)
      toast.error("Couldn't save that pin.")
    })
  }, [companyId, pins, uid])

  // Viewing as someone else shows their menu; pinning would change your own.
  return { pins, toggle: uid && !isViewingAs ? toggle : undefined }
}
