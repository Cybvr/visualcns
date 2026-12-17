"use client"

import { forwardRef, type ComponentPropsWithoutRef } from "react"
import { Plus } from "lucide-react"

import { Button } from "@/components/ui/button"

interface SectionAddButtonProps extends ComponentPropsWithoutRef<"button"> {
  /** What it adds, for screen readers and the tooltip, e.g. "New note". */
  label: string
}

/** The one "New" button every company page uses: the default Button, like Settings. */
export const SectionAddButton = forwardRef<HTMLButtonElement, SectionAddButtonProps>(
  function SectionAddButton({ label, className, ...props }, ref) {
    return (
      <Button asChild className="in-data-mobile-search:size-11">
        <button ref={ref} type="button" aria-label={label} title={label} className={className} {...props}>
          <Plus className="size-4 in-data-mobile-search:size-5" aria-hidden="true" />
          <span className="in-data-mobile-search:hidden">New</span>
        </button>
      </Button>
    )
  },
)
