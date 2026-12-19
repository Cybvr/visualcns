"use client"

import { useState } from "react"
import { doc, updateDoc } from "firebase/firestore"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { SettingsGroup } from "@/components/settings/settings-ui"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { db } from "@/lib/firebase"

/** General notification preferences: the in-app activity feed. */
export function ActivityFeedControl() {
  const { user, appUser, isViewingAs } = useAuth()
  const [saving, setSaving] = useState(false)

  if (!user || !appUser?.role || user.uid !== appUser.uid || isViewingAs) return null

  const uid = user.uid
  const checked = appUser.activityFeedEnabled !== false

  async function save(enabled: boolean) {
    setSaving(true)
    try {
      await updateDoc(doc(db, "users", uid), { activityFeedEnabled: enabled })
    } catch {
      toast.error("Could not save notification settings.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <SettingsGroup title="General">
      <Table aria-label="General notification preferences">
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="px-4">Notification</TableHead>
            <TableHead scope="col" className="w-24 px-4 text-center">In App</TableHead>
            <TableHead scope="col" className="w-24 px-4 text-center">Email</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <th scope="row" className="px-4 py-3 text-left settings-text font-medium">Activity feed</th>
            <TableCell className="px-4 text-center">
              <Switch aria-label="Activity feed in-app notifications" checked={checked}
                disabled={saving} onCheckedChange={enabled => void save(enabled)} />
            </TableCell>
            <TableCell className="px-4 text-center text-muted-foreground">
              <span aria-hidden="true">—</span><span className="sr-only">Not available</span>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </SettingsGroup>
  )
}
