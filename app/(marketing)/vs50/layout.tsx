import type { ReactNode } from "react"

// VS50 keeps its own type: the shared public heading sizes skip anything inside .vs50.
export default function Vs50Layout({ children }: { children: ReactNode }) {
  return <div className="vs50">{children}</div>
}
