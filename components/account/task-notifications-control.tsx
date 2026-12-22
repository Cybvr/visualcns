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
  { key: "failed", title: "Failed tasks", description: "When a task could not finish. Covers every task." },
  { key: "waiting", title: "Tasks waiting for approval", description: "When a task needs your approval to run. Covers every task." },
] as const

/** Emails about tasks, for all of them at once. Super admins only, since nobody else is sent these. */
export function TaskNotificationsControl() {
  const { user, appUser, isViewingAs } = useAuth()
  const [saving, setSaving] = useState(false)

  if (!user || appUser?.role !== "superadmin" || user.uid !== appUser.uid || isViewingAs) return null

  const uid = user.uid
  const preferences = appUser.taskNotifications ?? {}

  async function save(key: "failed" | "waiting", enabled: boolean) {
    setSaving(true)
    try {
      await updateDoc(doc(db, "users", uid), new FieldPath("taskNotifications", key, "email"), enabled)
    } catch {
      toast.error("Could not save notification settings.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <SettingsGroup title="Tasks" titleClassName="notification-settings-group-label" card={false}>
      <NotificationList>
        {ROWS.map((row) => {
          const checked = preferences[row.key]?.email !== false
          return (
            <NotificationRow key={row.key} title={row.title} description={row.description} on={checked}>
              <NotificationChannel label="In app" />
              <NotificationChannel label="Email">
                <Switch aria-label={`${row.title} emails`} checked={checked}
                  disabled={saving} onCheckedChange={(enabled) => void save(row.key, enabled)} />
              </NotificationChannel>
            </NotificationRow>
          )
        })}
      </NotificationList>
    </SettingsGroup>
  )
}
