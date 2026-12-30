"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { sendEmailVerification } from "firebase/auth"
import { toast } from "sonner"

import { useAgent, type AgentMessage } from "@/components/agent/agent-context"
import { useAuth } from "@/components/auth-provider"
import { authErrorMessage } from "@/components/auth-ui"
import { claimGaiaStart } from "@/lib/users"

const SEND_AGAIN = "Send again"
const CHECK_EVERY = 5_000

type GaiaStart = { wait: { messages: AgentMessage[]; onSend: (text: string) => void } | null; starting: boolean }
export const GaiaStartContext = createContext<GaiaStart>({ wait: null, starting: false })

/** The first run's details are already with Gaia, so pages shouldn't ask for them again. */
export const useGaiaStarting = () => useContext(GaiaStartContext).starting

/**
 * What someone told Gaia at /gaia, sent as their first message here. Free AI needs a
 * confirmed email, so until then this has a written wait for the chat to show.
 */
export function useGaiaStart(companyId: string): GaiaStart {
  const { user, appUser, isViewingAs } = useAuth()
  const { startChat, setOpen } = useAgent()
  const [confirmed, setConfirmed] = useState(false)
  const [taken, setTaken] = useState(false)
  const [began, setBegan] = useState(false)

  const start = !isViewingAs && !taken && appUser?.gaiaStart?.companyId === companyId ? appUser.gaiaStart.message : ""
  const waiting = Boolean(start && user?.email && !user.emailVerified && !confirmed)
  const uid = user?.uid

  useEffect(() => {
    if (!start || waiting || !uid) return
    claimGaiaStart(uid, companyId)
      .then((message) => { setTaken(true); if (message) { setBegan(true); startChat(message) } })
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
    const starting = Boolean(start) || began
    if (!waiting) return { wait: null, starting }
    const messages: AgentMessage[] = [
      { id: "gaia-start", role: "user", content: start },
      { id: "gaia-wait", role: "assistant", intro: true, content: `I’ve sent a link to ${user?.email}. Tap it and I’ll start.`, choices: { options: [SEND_AGAIN], multiple: false } },
    ]
    return { wait: { messages, onSend }, starting }
  }, [waiting, start, began, user?.email, onSend])
}
