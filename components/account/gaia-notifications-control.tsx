"use client"

import { useEffect, useState } from "react"
import { doc, FieldPath, updateDoc } from "firebase/firestore"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { NotificationChannel, NotificationList, NotificationRow } from "@/components/account/notification-settings-ui"
import { SettingsGroup } from "@/components/settings/settings-ui"
import { Switch } from "@/components/ui/switch"
import { db } from "@/lib/firebase"
import { canNotify } from "@/lib/gaia-reply-notification"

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

/** Gaia notifications: replies, product updates and personalized tips. */
export function GaiaNotificationsControl() {
  const { user, appUser, isViewingAs } = useAuth()
  const [saving, setSaving] = useState(false)
  // The choice is saved to the account, but each browser also has to allow notifications.
  const [allowed, setAllowed] = useState(false)
  useEffect(() => {
    const sync = () => setAllowed(canNotify() && Notification.permission === "granted")
    sync()
    window.addEventListener("focus", sync)
    return () => window.removeEventListener("focus", sync)
  }, [])

  if (!user || !appUser?.role || user.uid !== appUser.uid || isViewingAs) return null

  const uid = user.uid
  const inAppMaster = appUser.activityFeedEnabled !== false
  const preferences = appUser.gaiaNotifications ?? {}
  const repliesChecked = allowed && preferences.replies?.inApp === true

  async function save(key: "replies" | "updates" | "tips", channel: "inApp" | "email", enabled: boolean) {
    setSaving(true)
    try {
      await updateDoc(doc(db, "users", uid), new FieldPath("gaiaNotifications", key, channel), enabled)
    } catch {
      toast.error("Could not save notification settings.")
    } finally {
      setSaving(false)
    }
  }

  async function saveReplies(enabled: boolean) {
    if (enabled) {
      if (!canNotify()) {
        toast.error("This browser can't show notifications. On iPhone, add VisualCNS to your Home Screen first.")
        return
      }
      const permission = await Notification.requestPermission()
      setAllowed(permission === "granted")
      if (permission !== "granted") {
        toast.error("Allow notifications for this site in your browser settings, then try again.")
        return
      }
    }
    await save("replies", "inApp", enabled)
  }

  return (
    <SettingsGroup title="Gaia notifications" titleClassName="notification-settings-group-label" card={false}>
      <NotificationList>
        <NotificationRow title="Gaia replies" description="When Gaia finishes a reply while you're in another tab or app. VisualCNS has to be open." on={repliesChecked}>
          <NotificationChannel label="In app">
            <Switch aria-label="Gaia replies notifications" checked={repliesChecked}
              disabled={saving} onCheckedChange={enabled => void saveReplies(enabled)} />
          </NotificationChannel>
          <NotificationChannel label="Email" />
        </NotificationRow>
        {ROWS.map(row => {
          const preference = preferences[row.key] ?? {}
          const inAppChecked = inAppMaster && preference.inApp !== false
          const emailChecked = preference.email !== false
          return (
            <NotificationRow key={row.key} title={row.title} description={row.description} on={inAppChecked || emailChecked}>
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
