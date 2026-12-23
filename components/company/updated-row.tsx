"use client"

import { formatDistanceToNow } from "date-fns"
import { RefreshCw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** When saved numbers were last read, and the button that reads them again. */
export function UpdatedRow({ updatedAt, refreshing, onRefresh }: { updatedAt: number; refreshing: boolean; onRefresh: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span role="status" className="text-sm text-muted-foreground">{refreshing ? "Getting the latest numbers" : `Updated ${formatDistanceToNow(updatedAt, { addSuffix: true })}`}</span>
      <Button type="button" variant="outline" disabled={refreshing} onClick={onRefresh}><RefreshCw className={cn(refreshing && "animate-spin motion-reduce:animate-none")} aria-hidden />Refresh</Button>
    </div>
  )
}
