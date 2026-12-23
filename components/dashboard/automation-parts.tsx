"use client"

import Image from "next/image"
import { Plus, Zap } from "lucide-react"

import { AUTOMATION_GROUPS, AUTOMATION_STATES, AUTOMATION_TEMPLATES, automationState, automationTemplate, OFFERED_TEMPLATES, type AutomationTemplate } from "@/lib/automations"
import type { Task } from "@/lib/tasks"
import { cn } from "@/lib/utils"

/** Shown before there are any automations, one from each of three groups. */
const STARTERS = ["find-leads", "welcome-notes", "weekly-summary"]

export function AutomationIcon({ template, hoverPlus = false }: { template?: string; hoverPlus?: boolean }) {
  // Custom automations, and old ones whose template is gone, get the plain icon.
  const icon = AUTOMATION_TEMPLATES.find((item) => item.key === template)?.icon
  const fade = cn("transition-opacity", hoverPlus && "group-hover:opacity-0")
  return (
    <span className={cn("relative flex size-10 shrink-0 items-center justify-center rounded-xl", !icon && "bg-muted text-foreground")}>
      {icon ? <Image src={icon} alt="" width={40} height={40} className={fade} /> : <Zap className={cn("size-4", fade)} aria-hidden="true" />}
      {hoverPlus && <Plus className="absolute inset-0 m-auto size-4 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />}
    </span>
  )
}

/** What an automation does, in one sentence. */
export function automationSentence(project: Task) {
  return project.description || automationTemplate(project)?.instruction || "Say what this should do"
}

const statusRings = {
  active: "border-emerald-600 border-t-transparent",
  paused: "border-amber-500 border-t-transparent",
  attention: "border-red-600 border-t-transparent",
  stopped: "border-muted-foreground",
  "not-started": "border-dotted border-muted-foreground",
  setup: "border-dotted border-muted-foreground",
}

export function AutomationStatus({ project, compact = false }: { project: Task; compact?: boolean }) {
  const key = automationState(project)
  const state = AUTOMATION_STATES[key]
  if (compact) return <span title={state.label} className={cn("inline-block size-3.5 shrink-0 rounded-full border-2", statusRings[key])}><span className="sr-only">{state.label}: </span></span>
  return <span className="inline-flex items-center gap-2 whitespace-nowrap"><span className={cn("size-2 rounded-full", state.dot)} aria-hidden="true" />{state.label}</span>
}

/** A few templates to start from, before there are any automations. */
export function AutomationAsk({ onUse }: { onUse: (template: string) => void }) {
  return (
    <section aria-label="Start from a template" className="w-full">
      <div className="grid w-full grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {OFFERED_TEMPLATES.filter((template) => STARTERS.includes(template.key)).map((template) => (
          <AutomationTemplateCard key={template.key} template={template} onUse={() => onUse(template.key)} />
        ))}
      </div>
    </section>
  )
}

/** Every template, in its group. */
export function AutomationTemplates({ onUse }: { onUse?: (template: string) => void }) {
  return (
    <div className="mt-5 space-y-8">
      {AUTOMATION_GROUPS.filter((group) => OFFERED_TEMPLATES.some((template) => template.group === group)).map((group) => (
        <section key={group} aria-labelledby={`templates-${group}`}>
          <h3 id={`templates-${group}`} className="mb-2 text-sm font-semibold text-foreground">{group}</h3>
          <ol className="grid grid-cols-1 gap-x-8 gap-y-1 md:grid-cols-3">
            {OFFERED_TEMPLATES.filter((template) => template.group === group).map((template) => (
              <li key={template.key}><AutomationTemplateRow template={template} onUse={onUse ? () => onUse(template.key) : undefined} /></li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}

function AutomationTemplateRow({ template, onUse }: { template: AutomationTemplate; onUse?: () => void }) {
  const content = (
    <>
      <AutomationIcon template={template.key} hoverPlus={Boolean(onUse)} />
      <span className="min-w-0 flex-1">
        <span className="block text-(length:--surface-body-size) leading-(--surface-body-line-height) font-semibold text-foreground">{template.title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground [overflow-wrap:anywhere] md:truncate">{template.description}</span>
      </span>
    </>
  )
  return onUse ? (
    <button
      type="button"
      onClick={onUse}
      aria-label={`Use ${template.title}`}
      className="group flex w-full cursor-pointer items-center gap-3 rounded-xl p-3 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      {content}
    </button>
  ) : (
    <div className="group flex w-full items-start gap-3 rounded-xl p-3">{content}</div>
  )
}

/** One template as a card, for the starters. */
export function AutomationTemplateCard({ template, onUse }: { template: AutomationTemplate; onUse: () => void }) {
  return (
    <button
      type="button"
      onClick={onUse}
      aria-label={`Use ${template.title}`}
      className="group block h-full w-full cursor-pointer rounded-xl bg-muted/40 p-5 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <AutomationIcon template={template.key} hoverPlus />
      <p className="mt-4 text-base font-medium text-foreground">{template.title}</p>
      <p className="mt-1 truncate text-sm leading-6 text-muted-foreground">{template.description}</p>
    </button>
  )
}
