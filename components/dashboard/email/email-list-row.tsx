"use client"

import { Download, EllipsisVertical, Tag, Trash2 } from "lucide-react"

import { CheckAvatar, MobileListRow, shortListDate } from "@/components/dashboard/compact-list-row"
import { hasItemActions, ItemActionsMenu } from "@/components/dashboard/item-menu"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { EmailLabelBadge } from "./email-labels"
import type { EmailLabel } from "./types"

export type EmailListRowProps = {
  title: string
  subject: string
  date?: string | null
  formattedDate?: string
  avatarInitials: string
  avatarTone: string
  selected?: boolean
  onOpen: () => void
  onDelete?: () => void
  onExport?: () => void
  deleteLabel: string
  deleteText?: string
  ariaLabel: string
  compact?: boolean
  selectable?: boolean
  selectionMode?: boolean
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
  unread?: boolean
  read?: boolean
  /** Short body snippet, shown on the mobile row. */
  preview?: string
  labels?: EmailLabel[]
  allLabels?: EmailLabel[]
  appliedLabelIds?: string[]
  onToggleLabel?: (labelId: string, apply: boolean) => void
  onManageLabels?: () => void
}


/** Mobile mail row and the shared dashboard card on wider screens. */
export function EmailListRow({
  title,
  subject,
  date,
  formattedDate,
  avatarInitials,
  avatarTone,
  selected,
  onOpen,
  onDelete,
  onExport,
  deleteLabel,
  deleteText = "Delete",
  ariaLabel,
  selectable = false,
  selectionMode = false,
  checked = false,
  onCheckedChange,
  unread = false,
  read = false,
  preview,
  labels,
  allLabels,
  appliedLabelIds = [],
  onToggleLabel,
  onManageLabels,
}: EmailListRowProps) {
  const canSelect = selectable && Boolean(onCheckedChange)
  const canLabel = Boolean(onToggleLabel && (allLabels?.length || onManageLabels))
  const actions = {
    noun: "email",
    name: subject || title,
    extra: canSelect || canLabel || onDelete || onExport ? <>
      {canSelect && <DropdownMenuItem onSelect={() => onCheckedChange?.(!checked)}>{checked ? "Deselect" : "Select"}</DropdownMenuItem>}
      {canLabel && (
        <DropdownMenuSub>
          <DropdownMenuSubTrigger><Tag className="size-4" aria-hidden="true" />Labels</DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="max-h-64 overflow-y-auto">
            {allLabels && allLabels.length > 0 ? allLabels.map((label) => {
              const applied = appliedLabelIds.includes(label.id)
              return (
                <DropdownMenuCheckboxItem
                  key={label.id}
                  checked={applied}
                  onSelect={(event) => {
                    event.preventDefault()
                    onToggleLabel?.(label.id, !applied)
                  }}
                >
                  <span className="size-2 shrink-0 rounded-full ring-1 ring-black/10" style={{ backgroundColor: label.backgroundColor || "#e7e7e7" }} aria-hidden="true" />
                  <span className="truncate">{label.name}</span>
                </DropdownMenuCheckboxItem>
              )
            }) : (
              <DropdownMenuItem disabled>No labels yet</DropdownMenuItem>
            )}
            {onManageLabels && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={onManageLabels}>Manage labels...</DropdownMenuItem>
              </>
            )}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      )}
      {onExport && <DropdownMenuItem onSelect={onExport}><Download className="size-4" />Export CSV</DropdownMenuItem>}
      {(canSelect || canLabel || onExport) && onDelete && <DropdownMenuSeparator />}
      {onDelete && <DropdownMenuItem variant="destructive" onSelect={onDelete} aria-label={deleteLabel}>{deleteText}</DropdownMenuItem>}
    </> : undefined,
  }
  const mobileLabelLine = labels && labels.length > 0 ? (
    <span className="inline-flex flex-wrap items-center gap-1 pt-0.5">
      {labels.slice(0, 3).map((label) => <EmailLabelBadge key={label.id} label={label} />)}
      {labels.length > 3 && <span className="text-[11px] text-muted-foreground">+{labels.length - 3}</span>}
    </span>
  ) : undefined
  const mobileRow = (
    <MobileListRow
      className={read ? "bg-muted" : undefined}
      avatar={checked ? (
        <CheckAvatar />
      ) : (
        <span className={cn("flex size-12 items-center justify-center rounded-full text-lg font-semibold", avatarTone)}>{avatarInitials.slice(0, 1)}</span>
      )}
      onAvatarClick={canSelect ? () => onCheckedChange?.(!checked) : undefined}
      avatarPressed={canSelect ? checked : undefined}
      avatarLabel={`${checked ? "Deselect" : "Select"} ${subject || title}`}
      title={title}
      titleClassName={unread ? "font-bold" : "font-normal"}
      meta={date ? <time dateTime={date}>{shortListDate(date)}</time> : undefined}
      metaClassName={unread ? "font-semibold text-primary" : undefined}
      lines={[subject || "(No subject)", preview, mobileLabelLine]}
      lineClassNames={[unread ? "font-semibold text-foreground" : "text-foreground/90"]}
      active={selected || checked}
      onClick={() => selectionMode && onCheckedChange ? onCheckedChange(!checked) : onOpen()}
      ariaLabel={unread ? `Unread. ${ariaLabel}` : ariaLabel}
    />
  )

  return (
    <>
    {mobileRow}
    <div className={cn("group relative hidden min-w-0 items-center gap-3 border-b border-border px-4 py-3 sm:flex", (selected || checked || read) && "bg-muted")}> 
      <button type="button" onClick={() => selectionMode && onCheckedChange ? onCheckedChange(!checked) : onOpen()} aria-label={unread ? `Unread. ${ariaLabel}` : ariaLabel} aria-pressed={checked} className="absolute inset-0 z-0 outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      {canSelect && (
        <input
          type="checkbox"
          checked={checked}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => onCheckedChange?.(event.target.checked)}
          aria-label={`${checked ? "Deselect" : "Select"} ${subject || title}`}
          className="relative z-10 size-4 shrink-0 accent-primary"
        />
      )}
      <span className={cn("pointer-events-none relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold", avatarTone)} aria-hidden="true">{avatarInitials.slice(0, 1)}</span>
      <div className="pointer-events-none relative z-10 flex min-w-0 flex-1 items-baseline gap-3">
        <p className={cn("w-40 shrink-0 truncate text-sm text-foreground", unread && "font-semibold")}>{title}</p>
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {labels && labels.length > 0 && (
            <span className="flex shrink-0 items-center gap-1">
              {labels.slice(0, 2).map((label) => <EmailLabelBadge key={label.id} label={label} />)}
              {labels.length > 2 && <span className="text-[11px] text-muted-foreground">+{labels.length - 2}</span>}
            </span>
          )}
          <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground"><span className={cn("text-foreground", unread && "font-semibold")}>{subject || "(No subject)"}</span>{preview && <><span> — </span>{preview}</>}</p>
        </div>
      </div>
      {/* The date gives way to a delete button while the row is hovered or focused. */}
      <div className="relative z-10 flex w-16 shrink-0 items-center justify-end">
        <time dateTime={date ?? undefined} className={cn("text-right text-xs font-semibold tabular-nums", unread ? "text-foreground" : "text-muted-foreground", onDelete && "group-focus-within:hidden group-hover:hidden")}>{date ? shortListDate(date) : formattedDate || "No date"}</time>
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={deleteLabel}
            title={deleteText}
            className="hidden size-8 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-destructive focus-visible:flex focus-visible:ring-2 focus-visible:ring-ring group-focus-within:flex group-hover:flex"
          >
            <Trash2 className="size-[18px]" aria-hidden="true" />
          </button>
        )}
      </div>
      {hasItemActions(actions) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={`Options for ${subject || title}`} title={`Options for ${subject || title}`} className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
              <EllipsisVertical className="size-5" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end"><ItemActionsMenu actions={actions} /></DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
    </>
  )
}
