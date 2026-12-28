"use client"

import type { ComponentProps, ReactNode } from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { XIcon } from "lucide-react"
import { useDragToClose } from "@/hooks/use-drag-to-close"
import { cn } from "@/lib/utils"

/**
 * Menu drawer: slides up from the bottom on phones, where pulling it
 * down closes it, and shows as a centered panel on larger screens.
 */
export function BottomSheet({ open, onOpenChange, title, description, leading, children, className }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  /** Shown before the title, like the item's picture. */
  leading?: ReactNode
  children: ReactNode
  className?: string
}) {
  const dragRef = useDragToClose(() => onOpenChange(false), { media: "(max-width: 639px)" })
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/40" />
        <DialogPrimitive.Content
          ref={dragRef}
          className={cn(
            "dashboard-body bg-background fixed z-50 flex max-h-[90dvh] flex-col overflow-hidden shadow-xl outline-none",
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom data-[state=open]:duration-300 data-[state=closed]:duration-200",
            "inset-x-0 bottom-0 rounded-t-[28px] px-4 pt-2",
            "sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[28px] sm:pt-5 sm:data-[state=open]:slide-in-from-bottom-4 sm:data-[state=closed]:slide-out-to-bottom-4",
            className,
          )}
        >
          <div aria-hidden className="mx-auto mb-4 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/25 sm:hidden" />
          <div className="flex shrink-0 items-start justify-between gap-3 px-1">
            {leading}
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="truncate text-xl text-foreground">{title}</DialogPrimitive.Title>
              {description ? <DialogPrimitive.Description className="mt-0.5 text-sm! text-muted-foreground">{description}</DialogPrimitive.Description> : <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>}
            </div>
            <DialogPrimitive.Close className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-foreground/80 transition-colors hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-ring">
              <XIcon className="size-5" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          </div>
          {/* Only the contents scroll, so the title and close button stay in view. */}
          <div className="-mx-4 mt-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

/** Grouped list of actions inside a BottomSheet. */
export function SheetActionGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("divide-y divide-background overflow-hidden rounded-2xl bg-muted/60", className)}>{children}</div>
}

export function SheetAction({ icon, children, trailing, destructive, className, ...props }: ComponentProps<"button"> & { icon: ReactNode; trailing?: ReactNode; destructive?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-14 w-full items-center gap-4 px-4 text-left text-base! transition-colors hover:bg-muted disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0",
        destructive ? "text-destructive" : "text-foreground [&>svg:first-child]:text-foreground/70",
        className,
      )}
      {...props}
    >
      {icon}
      <span className="flex-1">{children}</span>
      {trailing}
    </button>
  )
}
