"use client"

import { useState } from "react"
import { doc, FieldPath, updateDoc } from "firebase/firestore"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { NotificationChannel, NotificationList, NotificationRow } from "@/components/account/notification-settings-ui"
import { SettingsGroup } from "@/components/settings/settings-ui"
import { Switch } from "@/components/ui/switch"
import { db } from "@/lib/firebase"

const ROWS = [
  {
    key: "updates",
    title: "Product updates",
    description: "New tools and features from VisualCNS.",
  },
  {
    key: "tips",
    title: "Personalized tips",
    description: "Tips based on your conversations with Gaia.",
  },
] as const

/** Gaia notifications: product updates and personalized tips. */
export function GaiaNotificationsControl() {
  const { user, appUser, isViewingAs } = useAuth()
  const [saving, setSaving] = useState(false)

  if (!user || !appUser?.role || user.uid !== appUser.uid || isViewingAs) return null

  const uid = user.uid
  const inAppMaster = appUser.activityFeedEnabled !== false
  const preferences = appUser.gaiaNotifications ?? {}

  async function save(key: "updates" | "tips", channel: "inApp" | "email", enabled: boolean) {
    setSaving(true)
    try {
      await updateDoc(doc(db, "users", uid), new FieldPath("gaiaNotifications", key, channel), enabled)
    } catch {
      toast.error("Could not save notification settings.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <SettingsGroup title="Gaia notifications" titleClassName="notification-settings-group-label" card={false}>
      <NotificationList>
        {ROWS.map(row => {
          const preference = preferences[row.key] ?? {}
          const inAppChecked = inAppMaster && preference.inApp !== false
          const emailChecked = preference.email !== false
          return (
            <NotificationRow key={row.key}>
              <span className="min-w-0">
                <span className="notification-settings-item-label block">{row.title}</span>
                <span className="notification-settings-description block">{row.description}</span>
              </span>
              <NotificationChannel label="In app">
                <Switch aria-label={`${row.title} in-app notifications`} checked={inAppChecked}
                  disabled={saving || !inAppMaster} onCheckedChange={enabled => void save(row.key, "inApp", enabled)} />
              </NotificationChannel>
              <NotificationChannel label="Email">
                <Switch aria-label={`${row.title} emails`} checked={emailChecked}
                  disabled={saving || (!emailChecked && !user.email)} onCheckedChange={enabled => void save(row.key, "email", enabled)} />
              </NotificationChannel>
            </NotificationRow>
          )
        })}
      </NotificationList>
    </SettingsGroup>
  )
}
