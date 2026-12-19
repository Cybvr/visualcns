"use client"

import type { ButtonHTMLAttributes, ReactNode } from "react"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * The look every settings page shares: white rounded cards holding rows,
 * with the label on the left and the value on the right, a small heading
 * above a card and a grey note under it.
 */
export const settingsCardClass = "overflow-hidden rounded-3xl border border-border bg-card"

/** Inputs sit inside a row with no box of their own. */
export const settingsInputClass = "h-10 w-full min-w-0 border-0 bg-transparent px-0 text-sm max-md:text-[17px] shadow-none outline-none placeholder:text-muted-foreground focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent"

export function SettingsGroup({ title, note, children, id }: { title?: string; note?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-24">
      {title && <h2 className="px-4 pb-2 text-sm max-md:text-[17px] text-foreground">{title}</h2>}
      <div className={settingsCardClass}>{children}</div>
      {note && <p className="px-4 pt-2 text-sm max-md:text-[17px] text-muted-foreground">{note}</p>}
    </section>
  )
}

/** One line in a card: label on the left, the value or input on the right. */
export function SettingsRow({ label, htmlFor, children, align = "center" }: { label: ReactNode; htmlFor?: string; children: ReactNode; align?: "center" | "start" }) {
  return (
    <div className={cn("flex min-h-14 gap-3 border-b border-border px-4 text-sm max-md:text-[17px] last:border-b-0", align === "start" ? "items-start py-3" : "items-center")}>
      {htmlFor ? (
        <label htmlFor={htmlFor} className={cn("w-28 shrink-0 text-muted-foreground", align === "start" && "pt-2")}>{label}</label>
      ) : (
        <span className={cn("w-28 shrink-0 text-muted-foreground", align === "start" && "pt-2")}>{label}</span>
      )}
      <div className="flex min-w-0 flex-1 items-center">{children}</div>
    </div>
  )
}

/** A line of text inside a row, for values that can't be changed here. */
export function SettingsValue({ children }: { children: ReactNode }) {
  return <span className="min-w-0 truncate text-foreground">{children || <span className="text-muted-foreground">Not set</span>}</span>
}

/** A whole row that is a button or link, such as Sign out. */
export function SettingsAction({ icon, children, tone = "default", className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: ReactNode; tone?: "default" | "danger" }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "flex h-14 w-full items-center gap-4 border-b border-border px-4 text-left text-sm max-md:text-[17px] outline-none transition-colors last:border-b-0 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-60",
        tone === "danger" ? "text-destructive" : "text-foreground",
        className,
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </button>
  )
}

/** The full-width pill that saves a settings form. */
export function SettingsSaveButton({ saving, disabled, children = "Save changes" }: { saving?: boolean; disabled?: boolean; children?: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={disabled || saving}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm max-md:text-[17px] font-medium text-primary-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
    >
      {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  )
}

/** A big picture in the middle of the page, a line under it and a grey pill to change it. */
export function SettingsPicture({ image, fallback, caption, buttonLabel, onPick, busy, square = false }: {
  image?: string
  fallback: string
  caption?: ReactNode
  buttonLabel?: string
  onPick?: () => void
  busy?: boolean
  square?: boolean
}) {
  return (
    <div className="flex flex-col items-center text-center">
      <span className={cn("flex size-28 items-center justify-center overflow-hidden text-4xl font-semibold", square ? "rounded-3xl border border-border bg-card text-foreground" : "rounded-full bg-primary text-primary-foreground")}>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" referrerPolicy="no-referrer" className={square ? "size-full object-contain p-3" : "size-full object-cover"} />
        ) : (fallback.trim().charAt(0) || "?").toUpperCase()}
      </span>
      {caption && <p className="mt-4 text-sm max-md:text-[17px] text-muted-foreground">{caption}</p>}
      {onPick && buttonLabel && (
        <button
          type="button"
          disabled={busy}
          onClick={onPick}
          className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-muted px-5 text-sm max-md:text-[17px] font-medium text-foreground outline-none transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {buttonLabel}
        </button>
      )}
    </div>
  )
}
