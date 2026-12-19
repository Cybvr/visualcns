"use client"

import { useState } from "react"
import { doc, updateDoc } from "firebase/firestore"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { NotificationChannel, NotificationList, NotificationRow } from "@/components/account/notification-settings-ui"
import { SettingsGroup } from "@/components/settings/settings-ui"
import { Switch } from "@/components/ui/switch"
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
    <SettingsGroup title="General" titleClassName="notification-settings-group-label" card={false}>
      <NotificationList>
        <NotificationRow>
          <span className="min-w-0">
            <span className="notification-settings-item-label block">Activity feed</span>
            <span className="notification-settings-description block">Recent activity across your workspace.</span>
          </span>
          <NotificationChannel label="In app">
            <Switch aria-label="Activity feed in-app notifications" checked={checked}
              disabled={saving} onCheckedChange={enabled => void save(enabled)} />
          </NotificationChannel>
          <NotificationChannel label="Email" />
        </NotificationRow>
      </NotificationList>
    </SettingsGroup>
  )
}
