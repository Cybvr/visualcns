import Image from "next/image"

import styles from "./app-entry-loader.module.css"

export type AppEntryPhase = "auth" | "workspace" | "complete"

export function AppEntryLoader({
  phase = "workspace",
  message,
  progress,
}: {
  phase?: AppEntryPhase
  message?: string
  progress?: number
}) {
  const status = message ?? (phase === "auth" ? "Signing you in" : phase === "complete" ? "Ready" : "Opening your workspace")

  return (
    <main className="fixed inset-0 z-[100] flex items-center justify-center bg-background px-6 text-foreground" role="status" aria-live="polite">
      <div className="flex w-full max-w-56 flex-col items-center text-center">
        <Image src="/visualhqlogo.svg" alt="" width={112} height={112} priority className="mb-8 size-[5.5rem] dark:brightness-0 dark:invert sm:size-28" />
        <div className="h-0.5 w-full overflow-hidden bg-muted" role={progress === undefined ? undefined : "progressbar"} aria-label={progress === undefined ? undefined : "Dashboard loading steps"} aria-valuemin={progress === undefined ? undefined : 0} aria-valuemax={progress === undefined ? undefined : 100} aria-valuenow={progress === undefined ? undefined : progress} aria-hidden={progress === undefined ? true : undefined}>
          <div className={styles.indicator} data-phase={phase} style={progress === undefined ? undefined : { transform: `scaleX(${Math.max(0, Math.min(100, progress)) / 100})` }} />
        </div>
        <p className="mt-4 text-base font-medium tracking-[-0.03em] sm:text-xl">VisualCNS</p>
        <span className="sr-only">{status}</span>
      </div>
    </main>
  )
}
