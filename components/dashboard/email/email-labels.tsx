"use client"

import { useState, type FormEvent, type ReactNode } from "react"
import { Check, Minus, Pencil, Plus, Tag, Trash2, X } from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import type { EmailLabel } from "./types"

/** Curated presets from Gmail's official allowed label color palette. */
export const GMAIL_LABEL_COLORS: Array<{ name: string; backgroundColor: string; textColor: string }> = [
  { name: "Slate", backgroundColor: "#e7e7e7", textColor: "#464646" },
  { name: "Blue", backgroundColor: "#c9daf8", textColor: "#1c4587" },
  { name: "Teal", backgroundColor: "#98d7e4", textColor: "#0d3b44" },
  { name: "Green", backgroundColor: "#b9e4d0", textColor: "#076239" },
  { name: "Amber", backgroundColor: "#fce8b3", textColor: "#7a4706" },
  { name: "Red", backgroundColor: "#f6c5be", textColor: "#822111" },
  { name: "Purple", backgroundColor: "#e4d7f5", textColor: "#41236d" },
  { name: "Pink", backgroundColor: "#fcdee8", textColor: "#83334c" },
]

export function EmailLabelBadge({
  label,
  onClick,
  onRemove,
  className,
}: {
  label: EmailLabel
  onClick?: () => void
  onRemove?: () => void
  className?: string
}) {
  const hasColor = Boolean(label.backgroundColor && label.textColor)
  const colorStyle = hasColor
    ? { backgroundColor: label.backgroundColor, color: label.textColor }
    : undefined

  return (
    <span
      style={colorStyle}
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 surface-caption",
        !hasColor && "border border-border bg-muted text-foreground/80",
        className,
      )}
    >
      {onClick ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            onClick()
          }}
          className="truncate text-left outline-none hover:underline focus-visible:underline"
        >
          {label.name}
        </button>
      ) : (
        <span className="truncate">{label.name}</span>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            onRemove()
          }}
          aria-label={`Remove label ${label.name}`}
          title={`Remove ${label.name}`}
          className="shrink-0 rounded-sm p-0.5 opacity-70 outline-none transition-opacity hover:opacity-100 focus-visible:ring-1 focus-visible:ring-current"
        >
          <X className="size-3" aria-hidden="true" />
        </button>
      )}
    </span>
  )
}

export function EmailLabelPicker({
  labels,
  messageLabelIds,
  onToggleLabel,
  onCreateLabel,
  onManageLabels,
  disabled = false,
  trigger,
  align = "end",
}: {
  labels: EmailLabel[]
  /** For each label, pass the set of label IDs on the target messages, or one per selected message for mixed states. */
  messageLabelIds: string[][]
  onToggleLabel: (labelId: string, apply: boolean) => Promise<void> | void
  onCreateLabel: (input: { name: string; backgroundColor?: string; textColor?: string }) => Promise<EmailLabel | null>
  onManageLabels?: () => void
  disabled?: boolean
  trigger?: ReactNode
  align?: "start" | "center" | "end"
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState("")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState("")

  const filteredLabels = labels.filter((label) =>
    !query.trim() || label.name.toLowerCase().includes(query.trim().toLowerCase()),
  )

  function labelState(labelId: string): "all" | "some" | "none" {
    if (messageLabelIds.length === 0) return "none"
    const count = messageLabelIds.filter((ids) => ids.includes(labelId)).length
    if (count === 0) return "none"
    return count === messageLabelIds.length ? "all" : "some"
  }

  async function handleToggle(labelId: string) {
    if (busyId || messageLabelIds.length === 0) return
    const apply = labelState(labelId) !== "all"
    setBusyId(labelId)
    setError("")
    try {
      await onToggleLabel(labelId, apply)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update label.")
    } finally {
      setBusyId(null)
    }
  }

  async function handleQuickCreate(event: FormEvent) {
    event.preventDefault()
    const name = newName.trim()
    if (!name || creating) return
    setCreating(true)
    setError("")
    try {
      const created = await onCreateLabel({ name })
      if (created) {
        setNewName("")
        if (messageLabelIds.length > 0) await onToggleLabel(created.id, true)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create label.")
    } finally {
      setCreating(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) { setQuery(""); setError("") } }}>
      <PopoverTrigger asChild>
        {trigger ?? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            disabled={disabled}
            aria-label="Labels"
            title="Labels"
          >
            <Tag className="size-4" aria-hidden="true" />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent align={align} className="w-64 p-2">
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="surface-caption text-foreground">Label as</span>
          {onManageLabels && (
            <button
              type="button"
              onClick={() => { setOpen(false); onManageLabels() }}
              className="surface-caption text-muted-foreground hover:text-foreground"
            >
              Manage
            </button>
          )}
        </div>
        {labels.length > 5 && (
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter labels..."
            className="mb-1.5 h-8 surface-caption"
            aria-label="Filter labels"
          />
        )}
        {error && <p role="alert" className="mb-1.5 px-1 surface-caption text-destructive">{error}</p>}
        <div className="max-h-52 space-y-0.5 overflow-y-auto">
          {filteredLabels.length === 0 ? (
            <p className="px-2 py-3 text-center surface-caption text-muted-foreground">
              {labels.length === 0 ? "No labels yet." : "No matching labels."}
            </p>
          ) : (
            filteredLabels.map((label) => {
              const state = labelState(label.id)
              const isBusy = busyId === label.id
              return (
                <button
                  key={label.id}
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() => void handleToggle(label.id)}
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
                >
                  <span
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded border",
                      state === "none" ? "border-border bg-background" : "border-primary bg-primary text-primary-foreground",
                    )}
                    aria-hidden="true"
                  >
                    {state === "all" && <Check className="size-3" />}
                    {state === "some" && <Minus className="size-3" />}
                  </span>
                  <span
                    className="size-2.5 shrink-0 rounded-full ring-1 ring-black/10"
                    style={{ backgroundColor: label.backgroundColor || "#e7e7e7" }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate">{label.name}</span>
                  {isBusy && <span className="surface-caption text-muted-foreground">...</span>}
                </button>
              )
            })
          )}
        </div>
        <form onSubmit={handleQuickCreate} className="mt-2 flex items-center gap-1 border-t border-border pt-2">
          <Input
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="New label..."
            className="h-8 surface-caption"
            maxLength={100}
            aria-label="New label name"
          />
          <Button type="submit" size="sm" variant="secondary" className="h-8 px-2" disabled={creating || !newName.trim()} aria-label="Create label">
            <Plus className="size-3.5" aria-hidden="true" />
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}

function ColorSwatchPicker({
  selectedBg,
  onSelect,
}: {
  selectedBg?: string
  onSelect: (color?: { backgroundColor: string; textColor: string }) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Label color">
      <button
        type="button"
        onClick={() => onSelect(undefined)}
        aria-label="Default color"
        aria-checked={!selectedBg}
        role="radio"
        className={cn(
          "flex size-6 items-center justify-center rounded-full border border-border bg-muted surface-caption text-muted-foreground",
          !selectedBg && "ring-2 ring-primary ring-offset-1",
        )}
        title="Default"
      >
        {!selectedBg && <Check className="size-3" aria-hidden="true" />}
      </button>
      {GMAIL_LABEL_COLORS.map((swatch) => {
        const active = selectedBg?.toLowerCase() === swatch.backgroundColor.toLowerCase()
        return (
          <button
            key={swatch.backgroundColor}
            type="button"
            onClick={() => onSelect(swatch)}
            aria-label={swatch.name}
            aria-checked={active}
            role="radio"
            title={swatch.name}
            style={{ backgroundColor: swatch.backgroundColor, color: swatch.textColor }}
            className={cn(
              "flex size-6 items-center justify-center rounded-full ring-1 ring-black/10",
              active && "ring-2 ring-primary ring-offset-1",
            )}
          >
            {active && <Check className="size-3" aria-hidden="true" />}
          </button>
        )
      })}
    </div>
  )
}

export function EmailLabelsDialog({
  open,
  onOpenChange,
  labels,
  onCreateLabel,
  onUpdateLabel,
  onDeleteLabel,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  labels: EmailLabel[]
  onCreateLabel: (input: { name: string; backgroundColor?: string; textColor?: string }) => Promise<EmailLabel | null>
  onUpdateLabel: (id: string, input: { name?: string; backgroundColor?: string; textColor?: string }) => Promise<EmailLabel | null>
  onDeleteLabel: (id: string) => Promise<void>
}) {
  const [name, setName] = useState("")
  const [color, setColor] = useState<{ backgroundColor: string; textColor: string } | undefined>(undefined)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState("")
  const [editColor, setEditColor] = useState<{ backgroundColor: string; textColor: string } | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [confirmDelete, setConfirmDelete] = useState<EmailLabel | null>(null)

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || busy) return
    setBusy(true)
    setError("")
    try {
      const created = await onCreateLabel({ name: trimmed, ...color })
      if (created) {
        setName("")
        setColor(undefined)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create label.")
    } finally {
      setBusy(false)
    }
  }

  function startEdit(label: EmailLabel) {
    setEditingId(label.id)
    setEditName(label.name)
    setEditColor(label.backgroundColor && label.textColor ? { backgroundColor: label.backgroundColor, textColor: label.textColor } : undefined)
    setError("")
  }

  async function handleSaveEdit(event: FormEvent) {
    event.preventDefault()
    if (!editingId || !editName.trim() || busy) return
    setBusy(true)
    setError("")
    try {
      await onUpdateLabel(editingId, { name: editName.trim(), ...(editColor || {}) })
      setEditingId(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update label.")
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!confirmDelete || busy) return
    setBusy(true)
    setError("")
    try {
      await onDeleteLabel(confirmDelete.id)
      if (editingId === confirmDelete.id) setEditingId(null)
      setConfirmDelete(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete label.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => { if (!busy) { onOpenChange(next); if (!next) { setEditingId(null); setError("") } } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Manage Gmail labels</DialogTitle>
            <DialogDescription>Create, rename, color, or remove labels synced with your Google mailbox.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
            <div className="flex items-center gap-2">
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="New label name"
                maxLength={100}
                aria-label="New label name"
              />
              <Button type="submit" size="sm" disabled={busy || !name.trim()}>
                <Plus className="size-4" aria-hidden="true" />Create
              </Button>
            </div>
            <ColorSwatchPicker selectedBg={color?.backgroundColor} onSelect={setColor} />
          </form>

          {error && <p role="alert" className="surface-caption text-destructive">{error}</p>}

          <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
            {labels.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">No custom Gmail labels yet.</p>
            ) : (
              labels.map((label) => (
                <div key={label.id} className="rounded-md border border-border px-3 py-2">
                  {editingId === label.id ? (
                    <form onSubmit={handleSaveEdit} className="space-y-2.5">
                      <div className="flex items-center gap-2">
                        <Input
                          value={editName}
                          onChange={(event) => setEditName(event.target.value)}
                          maxLength={100}
                          aria-label="Edit label name"
                          autoFocus
                        />
                        <Button type="submit" size="sm" disabled={busy || !editName.trim()}>Save</Button>
                        <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setEditingId(null)}>Cancel</Button>
                      </div>
                      <ColorSwatchPicker selectedBg={editColor?.backgroundColor} onSelect={setEditColor} />
                    </form>
                  ) : (
                    <div className="flex items-center gap-2">
                      <EmailLabelBadge label={label} />
                      <span className="flex-1" />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        onClick={() => startEdit(label)}
                        aria-label={`Edit ${label.name}`}
                        title={`Edit ${label.name}`}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        onClick={() => setConfirmDelete(label)}
                        aria-label={`Delete ${label.name}`}
                        title={`Delete ${label.name}`}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete !== null} onOpenChange={(next) => { if (!next && !busy) setConfirmDelete(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete label &ldquo;{confirmDelete?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the label from Gmail and unlabels any messages that have it. The emails themselves are not deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(event) => { event.preventDefault(); void handleDelete() }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {busy ? "Deleting…" : "Delete label"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
