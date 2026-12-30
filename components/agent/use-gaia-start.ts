"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { sendEmailVerification } from "firebase/auth"
import { toast } from "sonner"

import { useAgent, type AgentMessage } from "@/components/agent/agent-context"
import { useAuth } from "@/components/auth-provider"
import { authErrorMessage } from "@/components/auth-ui"
import { claimGaiaStart } from "@/lib/users"

const SEND_AGAIN = "Send again"
const CHECK_EVERY = 5_000

/**
 * What someone told Gaia at /gaia, sent as their first message here. Free AI needs a
 * confirmed email, so until then this returns a written wait for the chat to show.
 */
export function useGaiaStart(companyId: string) {
  const { user, appUser, isViewingAs } = useAuth()
  const { startChat, setOpen } = useAgent()
  const [confirmed, setConfirmed] = useState(false)
  const [taken, setTaken] = useState(false)

  const start = !isViewingAs && !taken && appUser?.gaiaStart?.companyId === companyId ? appUser.gaiaStart.message : ""
  const waiting = Boolean(start && user?.email && !user.emailVerified && !confirmed)
  const uid = user?.uid

  useEffect(() => {
    if (!start || waiting || !uid) return
    claimGaiaStart(uid, companyId)
      .then((message) => { setTaken(true); if (message) startChat(message) })
      // Left where it is, so the next visit tries again.
      .catch((error) => console.error("Couldn't start Gaia", error))
  }, [start, waiting, uid, companyId, startChat])

  // The link opens elsewhere, so look for it while this page is on screen.
  useEffect(() => {
    if (!waiting || !user) return
    setOpen(true)
    const check = () => {
      if (document.visibilityState !== "visible") return
      user.reload().then(() => { if (user.emailVerified) setConfirmed(true) }).catch(() => undefined)
    }
    const timer = window.setInterval(check, CHECK_EVERY)
    document.addEventListener("visibilitychange", check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", check)
    }
  }, [waiting, user, setOpen])

  const onSend = useCallback((text: string) => {
    if (!user) return
    if (text !== SEND_AGAIN) { toast.info("Confirm your email first."); return }
    sendEmailVerification(user)
      .then(() => toast.success(`Email sent to ${user.email}.`))
      .catch((error) => toast.error(authErrorMessage(error)))
  }, [user])

  return useMemo(() => {
    if (!waiting) return null
    const messages: AgentMessage[] = [
      { id: "gaia-start", role: "user", content: start },
      { id: "gaia-wait", role: "assistant", intro: true, content: `I’ve sent a link to ${user?.email}. Tap it and I’ll start.`, choices: { options: [SEND_AGAIN], multiple: false } },
    ]
    return { messages, onSend }
  }, [waiting, start, user?.email, onSend])
}
