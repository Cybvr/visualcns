"use client"

import { useState, type FormEvent } from "react"
import { EmailAuthProvider, reauthenticateWithCredential, sendEmailVerification, sendPasswordResetEmail, updatePassword } from "firebase/auth"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { authErrorMessage } from "@/components/auth-ui"
import { SettingsGroup, SettingsRow, SettingsSaveButton, SettingsValue, settingsInputClass } from "@/components/settings/settings-ui"
import { Input } from "@/components/ui/input"
import { auth } from "@/lib/firebase"

function formatSignIn(value?: string) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
}

/** Signed-in user's security: sign-in methods, email verification, password and last sign-in. */
export function SecuritySettings() {
  const { user } = useAuth()
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [confirm, setConfirm] = useState("")
  const [saving, setSaving] = useState(false)
  const [sending, setSending] = useState<"verify" | "reset" | null>(null)

  if (!user) return null

  const providers = user.providerData.map(provider => provider.providerId)
  const hasPassword = providers.includes("password")
  const methods = [hasPassword && "Email and password", providers.includes("google.com") && "Google"].filter(Boolean).join(", ")
  const email = user.email ?? ""

  async function changePassword(event: FormEvent) {
    event.preventDefault()
    if (!user || !email) return
    if (next.length < 8) { toast.error("Use at least 8 characters."); return }
    if (next !== confirm) { toast.error("The new passwords don't match."); return }
    setSaving(true)
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(email, current))
      await updatePassword(user, next)
      setCurrent(""); setNext(""); setConfirm("")
      toast.success("Password changed.")
    } catch (error) {
      toast.error(authErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  async function verify() {
    if (!user) return
    setSending("verify")
    try {
      await sendEmailVerification(user)
      toast.success(`Verification email sent to ${email}.`)
    } catch (error) {
      toast.error(authErrorMessage(error))
    } finally {
      setSending(null)
    }
  }

  async function reset() {
    setSending("reset")
    try {
      await sendPasswordResetEmail(auth, email)
      toast.success(`Password reset email sent to ${email}.`)
    } catch (error) {
      toast.error(authErrorMessage(error))
    } finally {
      setSending(null)
    }
  }

  const linkClass = "shrink-0 text-foreground underline underline-offset-4 disabled:opacity-60"

  return (
    <div className="flex flex-col gap-5">
      <SettingsGroup title="Sign-in">
        <SettingsRow label="Email">
          <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
            <SettingsValue>{email}</SettingsValue>
            {email && (user.emailVerified
              ? <span className="shrink-0 text-muted-foreground">Verified</span>
              : <button type="button" className={linkClass} disabled={sending !== null} onClick={() => void verify()}>
                  {sending === "verify" ? "Sending…" : "Verify"}
                </button>)}
          </span>
        </SettingsRow>
        <SettingsRow label="Signs in with"><SettingsValue>{methods}</SettingsValue></SettingsRow>
        <SettingsRow label="Last sign-in"><SettingsValue>{formatSignIn(user.metadata.lastSignInTime)}</SettingsValue></SettingsRow>
      </SettingsGroup>

      {hasPassword && email && (
        <form onSubmit={changePassword}>
          <SettingsGroup title="Password" note={
            <>Forgot your current password? <button type="button" className={linkClass} disabled={sending !== null} onClick={() => void reset()}>
              {sending === "reset" ? "Sending…" : "Email me a reset link"}
            </button></>
          }>
            <SettingsRow label="Current" htmlFor="security-current-password">
              <Input id="security-current-password" type="password" autoComplete="current-password" required value={current}
                onChange={event => setCurrent(event.target.value)} disabled={saving} className={settingsInputClass} />
            </SettingsRow>
            <SettingsRow label="New" htmlFor="security-new-password">
              <Input id="security-new-password" type="password" autoComplete="new-password" required minLength={8} value={next}
                onChange={event => setNext(event.target.value)} disabled={saving} className={settingsInputClass} />
            </SettingsRow>
            <SettingsRow label="Confirm" htmlFor="security-confirm-password">
              <Input id="security-confirm-password" type="password" autoComplete="new-password" required minLength={8} value={confirm}
                onChange={event => setConfirm(event.target.value)} disabled={saving} className={settingsInputClass} />
            </SettingsRow>
          </SettingsGroup>
          <div className="mt-3">
            <SettingsSaveButton saving={saving} disabled={!current || !next || !confirm}>Change password</SettingsSaveButton>
          </div>
        </form>
      )}
    </div>
  )
}
