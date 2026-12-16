"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { Plus } from "lucide-react"

import { FilterBar, type FilterBarProps } from "@/components/dashboard/filter-bar"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type CreateAction = { label: string; disabled?: boolean } & (
  | { href: string; onClick?: never }
  | { href?: never; onClick: () => void }
)

/** The plus glyph has ~3px of air inside its box, so the left padding is trimmed to make the two sides look even. */
const NEW_BUTTON_CLASS = "has-[>svg]:pl-2 has-[>svg]:pr-3"

export type TableFilterBarProps = FilterBarProps & {
  createAction?: CreateAction
}

/** Clients-style toolbar shared by dashboard lists and tables. */
export function TableFilterBar({ className, actions, createAction, ...props }: TableFilterBarProps) {
  // The company shell's breadcrumb row owns the page's CTAs; the New button lives there.
  const [breadcrumbSlot, setBreadcrumbSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setBreadcrumbSlot(document.getElementById("company-title-actions"))
  }, [])

  const createButton = createAction && (
    createAction.href ? (
      <Button asChild data-primary className={NEW_BUTTON_CLASS}>
        <Link href={createAction.href} aria-label={createAction.label}>
          <Plus className="size-4" aria-hidden="true" />{createAction.label}
        </Link>
      </Button>
    ) : (
      <Button
        type="button"
        data-primary
        aria-label={createAction.label}
        disabled={createAction.disabled}
        onClick={createAction.onClick}
        className={NEW_BUTTON_CLASS}
      >
        <Plus className="size-4" aria-hidden="true" />{createAction.label}
      </Button>
    )
  )

  // Phones: with the shell's header in place its ⊕ is the New button, so the search bar doesn't repeat it.
  const mobileCreate = breadcrumbSlot ? undefined : createButton

  return (
    <>
      <FilterBar
        {...props}
        className={cn("mb-0 min-h-0", className)}
        actions={actions}
        desktopActions={breadcrumbSlot ? undefined : createButton}
        mobileCreate={props.mobileCreate ?? mobileCreate}
      />
      {breadcrumbSlot && createButton ? createPortal(createButton, breadcrumbSlot) : null}
    </>
  )
}
