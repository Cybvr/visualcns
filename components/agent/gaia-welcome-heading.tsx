import { useAgent } from "@/components/agent/agent-context"

export function GaiaWelcomeHeading({ detail }: { detail: string }) {
  const { firstName } = useAgent()
  const today = new Date()
  const hour = today.getHours()
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
  const date = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(today)

  return <>
    <p className="text-sm text-muted-foreground">{date}</p>
    <h1 className="mt-1 text-base font-medium leading-snug">
      {greeting}{firstName ? `, ${firstName}` : ""}. {detail}
    </h1>
  </>
}
