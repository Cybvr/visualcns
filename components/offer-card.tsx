"use client"

import { createElement, type ComponentType, type MouseEvent } from "react"
import Link from "next/link"
import type { IconType } from "react-icons"
import { Check } from "lucide-react"
import {
  FiActivity,
  FiBarChart2,
  FiClock,
  FiCode,
  FiCompass,
  FiEdit3,
  FiGlobe,
  FiImage,
  FiLayers,
  FiMap,
  FiMousePointer,
  FiRepeat,
  FiSend,
  FiServer,
  FiShield,
  FiShoppingCart,
  FiTool,
  FiTrendingUp,
  FiZap,
} from "react-icons/fi"

import { getToolIconSpecs } from "@/lib/tool-icons"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export const planIcons: Record<string, IconType> = {
  cart: FiShoppingCart,
  chart: FiBarChart2,
  clock: FiClock,
  code: FiCode,
  compass: FiCompass,
  edit: FiEdit3,
  globe: FiGlobe,
  image: FiImage,
  layers: FiLayers,
  layout: FiMousePointer,
  map: FiMap,
  orbit: FiRepeat,
  pulse: FiActivity,
  rocket: FiSend,
  server: FiServer,
  shield: FiShield,
  tool: FiTool,
  trending: FiTrendingUp,
  zap: FiZap,
}

export function toSentenceCase(value: string) {
  const trimmed = value.trim().replace(/^and /, "")
  return trimmed ? `${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1)}` : trimmed
}

export function ToolChip({ tool }: { tool: string }) {
  const icons = getToolIconSpecs(tool)

  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 type-caption text-muted-foreground">
      {icons.length > 0 ? (
        <span className="flex items-center gap-1.5">
          {icons.map(({ icon: Icon, color, label, textMark }) => (
            <span key={`${tool}-${label}`} aria-label={label} title={label}>
              {Icon
                ? createElement(Icon as ComponentType<{ className?: string; color?: string }>, {
                    className: "size-3.5",
                    color,
                  })
                : (
                  <span
                    className="inline-flex h-4 min-w-4 items-center justify-center rounded-[4px] px-1 type-caption"
                    style={{ backgroundColor: `${color}18`, color }}
                  >
                    {textMark}
                  </span>
                )}
            </span>
          ))}
        </span>
      ) : null}
      <span>{tool}</span>
    </span>
  )
}

export type OfferCardProps = {
  title: string
  /** Who it's for, under the title, e.g. "For growing brands". */
  description?: string
  features: string[]
  /** As formatPrice gives it, e.g. "$15/mo", "₦200,000/yr" or "Free". */
  price: string
  /** A small pill over the price, e.g. "Most popular" or "Current". */
  badge?: string
  /** Tints the card, e.g. for the plan a company is on now. */
  highlighted?: boolean
  ctaLabel: string
  /** A link for the button. Leave out to make it a plain button that only runs onCtaClick. */
  ctaHref?: string
  onCtaClick?: (event: MouseEvent<HTMLElement>) => void
  ctaDisabled?: boolean
  /** Shows only this many features, with a "+N more" link to moreHref. */
  maxFeatures?: number
  moreHref?: string
  className?: string
}

/** Splits "$15/mo" into "$15" and "/mo", so the unit can sit small beside the amount. */
function splitPrice(price: string) {
  const match = price.match(/^(.*?)(\/(?:mo|yr|hr))?$/)
  return { amount: match?.[1] ?? price, unit: match?.[2] ?? "" }
}

/**
 * The one card for anything we sell: plans, Growth, support and builds, on the
 * pricing page, the home page and inside the app. Laid out top to bottom: name
 * (with any badge beside it) and who it's for, then the price and a full-width
 * button, then one feature per ruled line. The description always takes two
 * lines' room, so prices and buttons line up across a row.
 */
export function OfferCard({ title, description, features, price, badge, highlighted, ctaLabel, ctaHref, onCtaClick, ctaDisabled, maxFeatures, moreHref, className }: OfferCardProps) {
  const { amount, unit } = splitPrice(price)
  const shown = maxFeatures ? features.slice(0, maxFeatures) : features
  const hidden = features.length - shown.length
  const ctaClass = "mt-4 h-10 w-full rounded-full bg-foreground text-background hover:bg-foreground/85"

  return (
    <div className={cn("flex h-full flex-col rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm", highlighted && "border-primary bg-primary/5", className)}>
      <div className="flex items-start justify-between gap-2">
        <h3>{title}</h3>
        {badge && (
          <span className="mt-0.5 shrink-0 rounded-full bg-primary/10 px-2 py-0.5 type-caption text-primary">{badge}</span>
        )}
      </div>
      <p className="mt-0.5 line-clamp-2 min-h-10 text-muted-foreground">{description}</p>

      <p className="mt-3 flex items-baseline">
        <span className="type-display">{amount}</span>
        {unit && <span className="text-muted-foreground">{unit}</span>}
      </p>
      {ctaHref ? (
        <Button asChild className={ctaClass}>
          <Link href={ctaHref} onClick={onCtaClick} aria-disabled={ctaDisabled || undefined} className={cn(ctaDisabled && "pointer-events-none opacity-50")}>{ctaLabel}</Link>
        </Button>
      ) : (
        <Button type="button" className={ctaClass} disabled={ctaDisabled} onClick={onCtaClick}>{ctaLabel}</Button>
      )}

      {shown.length > 0 && (
        <ul className="mt-5 divide-y divide-border">
          {shown.map((feature) => (
            <li key={feature} className="flex items-start gap-2 py-2.5 first:pt-0">
              <Check className="mt-1 size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0">{feature}</span>
            </li>
          ))}
        </ul>
      )}
      {hidden > 0 && moreHref && (
        <Link href={moreHref} className="mt-2 text-primary underline-offset-4 hover:underline">
          +{hidden} more
        </Link>
      )}
    </div>
  )
}
