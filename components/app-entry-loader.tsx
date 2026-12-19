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
    <main className="fixed inset-0 z-[100] flex items-center justify-center bg-white px-6 text-black" role="status" aria-live="polite">
      <div className="flex w-full max-w-56 flex-col items-center text-center">
        <Image src="/gaia/icon.svg" alt="" width={112} height={112} priority className="mb-2 size-28" />
        <div className="h-0.5 w-full overflow-hidden bg-neutral-200" role={progress === undefined ? undefined : "progressbar"} aria-label={progress === undefined ? undefined : "Dashboard loading steps"} aria-valuemin={progress === undefined ? undefined : 0} aria-valuemax={progress === undefined ? undefined : 100} aria-valuenow={progress === undefined ? undefined : progress} aria-hidden={progress === undefined ? true : undefined}>
          <div className={styles.indicator} data-phase={phase} style={progress === undefined ? undefined : { transform: `scaleX(${Math.max(0, Math.min(100, progress)) / 100})` }} />
        </div>
        <span className="mt-4 text-xs font-medium">Gaia by VisualCNS</span>
        <span className="sr-only">{status}</span>
      </div>
    </main>
  )
}
