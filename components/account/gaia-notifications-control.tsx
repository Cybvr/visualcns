"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Bell, Moon, Smartphone, type LucideIcon } from "lucide-react"
import { doc, FieldPath, updateDoc } from "firebase/firestore"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { NotificationChannel, NotificationList, NotificationRow } from "@/components/account/notification-settings-ui"
import { SettingsGroup } from "@/components/settings/settings-ui"
import { Switch } from "@/components/ui/switch"
import { db } from "@/lib/firebase"
import { quietHours } from "@/lib/gaia-notify"
import { canNotify, turnOnNotifications } from "@/lib/gaia-reply-notification"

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

/** Whether and when Gaia notifies you, how new messages are counted, and product updates and tips. */
export function GaiaNotificationsControl({ part }: { /** The three main settings, or what else Gaia can tell you about. */ part: "main" | "topics" }) {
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

  const save = (key: "replies" | "updates" | "tips", channel: "inApp" | "email", enabled: boolean) => saveField([key, channel], enabled)

  async function saveField(path: string[], value: boolean | string) {
    setSaving(true)
    try {
      await updateDoc(doc(db, "users", uid), new FieldPath("gaiaNotifications", ...path), value)
    } catch {
      toast.error("Could not save notification settings.")
    } finally {
      setSaving(false)
    }
  }

  async function saveReplies(enabled: boolean) {
    if (enabled) {
      setSaving(true)
      const problem = await turnOnNotifications(user!)
      setSaving(false)
      setAllowed(canNotify() && Notification.permission === "granted")
      if (problem) toast.error(problem)
      return
    }
    await save("replies", "inApp", enabled)
  }

  const quiet = quietHours(preferences.quietHours)
  const TIME = "h-9 rounded-lg border border-border bg-background px-2 tabular-nums text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"

  if (part === "main") return (
    <SettingsGroup title="Notifications" titleClassName="notification-settings-group-label" card={false}>
      <NotificationList>
        <Setting icon={Bell} title="Get notified"
          action={<Switch aria-label="Get notified" checked={repliesChecked} disabled={saving} onCheckedChange={enabled => void saveReplies(enabled)} />} />
        <Setting icon={Smartphone} title="Show counts as numbers"
          action={<Switch aria-label="Show counts as numbers" checked={preferences.countsAsNumbers !== false} disabled={saving} onCheckedChange={enabled => void saveField(["countsAsNumbers"], enabled)} />} />
        <Setting icon={Moon} title="Quiet hours"
          action={<Switch aria-label="Quiet hours" checked={quiet.on} disabled={saving} onCheckedChange={enabled => void saveField(["quietHours", "on"], enabled)} />}>
          {quiet.on && (
            <span className="mt-3 flex items-center gap-2 text-foreground">
              <input key={`from-${quiet.from}`} type="time" aria-label="Quiet hours start" className={TIME} defaultValue={quiet.from} disabled={saving}
                onBlur={event => { if (event.target.value && event.target.value !== quiet.from) void saveField(["quietHours", "from"], event.target.value) }} />
              to
              <input key={`to-${quiet.to}`} type="time" aria-label="Quiet hours end" className={TIME} defaultValue={quiet.to} disabled={saving}
                onBlur={event => { if (event.target.value && event.target.value !== quiet.to) void saveField(["quietHours", "to"], event.target.value) }} />
            </span>
          )}
        </Setting>
      </NotificationList>
    </SettingsGroup>
  )

  return (
    <SettingsGroup title="Gaia notifications" titleClassName="notification-settings-group-label" card={false}>
      <NotificationList>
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

function Setting({ icon: Icon, title, action, children }: { icon: LucideIcon; title: string; action: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3.5">
      <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <span className="notification-settings-item-label block">{title}</span>
        {children}
      </div>
      {action}
    </div>
  )
}
