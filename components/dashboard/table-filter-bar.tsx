"use client"

import { useContext } from "react"
import { FlowProjectContext } from "@/components/company/sections/marketing-flow"
import { createPortal } from "react-dom"
import Link from "next/link"
import { Plus } from "lucide-react"

import { FilterBar, type FilterBarProps } from "@/components/dashboard/filter-bar"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useTitleActionsSlot } from "@/components/company/page-actions"

type CreateAction = { label: string; disabled?: boolean } & (
  | { href: string; onClick?: never }
  | { href?: never; onClick: () => void }
)

/** The plus glyph has ~3px of air inside its box, so the left padding is trimmed to make the two sides look even. */
const NEW_BUTTON_CLASS = "sm:has-[>svg]:pl-2 sm:has-[>svg]:pr-3 max-sm:size-11 max-sm:[&_svg]:size-5"

export type TableFilterBarProps = FilterBarProps & {
  createAction?: CreateAction
}

/** Clients-style toolbar shared by dashboard lists and tables. */
export function TableFilterBar({ className, actions, createAction, ...props }: TableFilterBarProps) {
  const project = useContext(FlowProjectContext)
  const hasMobileSearch = props.showSearch !== false && props.mobileSearch !== false
  const breadcrumbSlot = useTitleActionsSlot(true, hasMobileSearch)

  const createButton = !project && createAction && (
    createAction.href ? (
      <Button asChild data-primary className={NEW_BUTTON_CLASS}>
        <Link href={createAction.href} aria-label={createAction.label}>
          <Plus className="size-4" aria-hidden="true" /><span className="max-sm:hidden">New</span>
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
        <Plus className="size-4" aria-hidden="true" /><span className="max-sm:hidden">New</span>
      </Button>
    )
  )

  return (
    <>
      <FilterBar
        {...props}
        className={cn("mb-0 min-h-0", className)}
        actions={actions}
        desktopActions={breadcrumbSlot ? undefined : createButton}
        mobileCreate={props.mobileCreate ?? createButton}
      />
      {breadcrumbSlot && createButton ? createPortal(createButton, breadcrumbSlot) : null}
    </>
  )
}
