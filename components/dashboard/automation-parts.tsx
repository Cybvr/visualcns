"use client"

import { useEffect, useState } from "react"
import { BriefcaseBusiness, CircleAlert, CircleCheck, Loader2, Megaphone, Plus, ShoppingBag, Target, UsersRound, Zap, type LucideIcon } from "lucide-react"

import { AUTOMATION_GROUPS, AUTOMATION_STATES, AUTOMATION_TEMPLATES, RUN_STATUSES, automationState, automationTemplate, lastRunLabel, type AutomationGroup, type AutomationRun, type AutomationTemplate } from "@/lib/automations"
import { watchAutomationRuns } from "@/lib/automation-runs"
import type { Project } from "@/lib/projects"
import { cn } from "@/lib/utils"

const GROUP_ICONS: Record<AutomationGroup, LucideIcon> = { Sales: Target, Customers: UsersRound, Marketing: Megaphone, Ecommerce: ShoppingBag, Operations: BriefcaseBusiness }

// No dark: versions. The dashboard panel is always light, even when the app theme is dark.
const GROUP_COLORS: Record<AutomationGroup, string> = {
  Sales: "bg-[#E4F8FB] text-[#0EA5C4]",
  Customers: "bg-[#F1ECFE] text-[#8B5CF6]",
  Marketing: "bg-[#FDECEF] text-[#E5486B]",
  Ecommerce: "bg-[#FEF6E0] text-[#C98A00]",
  Operations: "bg-[#EAF2FE] text-[#3B82F6]",
}

/** Shown before there are any automations, one from each of three groups. */
const STARTERS = ["find-leads", "social-posts", "weekly-summary"]

export function AutomationIcon({ template, hoverPlus = false }: { template?: string; hoverPlus?: boolean }) {
  // Custom automations, and old ones whose template is gone, get the plain icon.
  const group = AUTOMATION_TEMPLATES.find((item) => item.key === template)?.group
  const Icon = group ? GROUP_ICONS[group] : Zap
  return (
    <span className={cn("relative flex size-10 shrink-0 items-center justify-center rounded-xl", group ? GROUP_COLORS[group] : "bg-muted text-foreground")}>
      <Icon className={cn("size-4 transition-opacity", hoverPlus && "group-hover:opacity-0")} aria-hidden="true" />
      {hoverPlus && <Plus className="absolute inset-0 m-auto size-4 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />}
    </span>
  )
}

/** What an automation does, in one sentence. */
export function automationSentence(project: Project) {
  return project.description || automationTemplate(project)?.instruction || "Say what this should do"
}

export function AutomationStatus({ project }: { project: Project }) {
  const state = AUTOMATION_STATES[automationState(project)]
  return <span className="inline-flex items-center gap-2 whitespace-nowrap"><span className={cn("size-2 rounded-full", state.dot)} aria-hidden="true" />{state.label}</span>
}

/** A few templates to start from, before there are any automations. */
export function AutomationAsk({ onUse }: { onUse: (template: string) => void }) {
  return (
    <section aria-label="Start from a template" className="w-full">
      <div className="grid w-full gap-3 md:grid-cols-2 xl:grid-cols-3">
        {AUTOMATION_TEMPLATES.filter((template) => STARTERS.includes(template.key)).map((template) => (
          <AutomationTemplateCard key={template.key} template={template} onUse={() => onUse(template.key)} />
        ))}
      </div>
    </section>
  )
}

export function AutomationStats({ projects }: { projects: Project[] }) {
  const states = projects.map(automationState)
  const attention = states.filter((state) => state === "attention").length
  const items = [
    { label: "Active", value: states.filter((state) => state === "active").length + attention, icon: Zap },
    { label: "Completed", value: projects.reduce((total, project) => total + (project.automationStats?.actions ?? 0), 0), icon: CircleCheck },
    { label: "Needs fixing", value: attention, icon: CircleAlert },
  ]
  return <StatTiles items={items} />
}

/** Counts, one compact row each in three columns. */
export function StatTiles({ items }: { items: { label: string; value: number; icon: LucideIcon }[] }) {
  return (
    <dl className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
      {items.map(({ label, value }) => (
        <div key={label} className="flex min-w-0 items-baseline justify-start gap-2">
          <dt className="truncate text-xs text-muted-foreground">{label}</dt>
          <dd className="shrink-0 text-xs font-semibold tabular-nums text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Every template, in its group, numbered 1 to 3. Blank starts a custom one. */
export function AutomationTemplates({ onUse }: { onUse?: (template?: string) => void }) {
  return (
    <div className="mt-5 space-y-8">
      {onUse && (
        <button
          type="button"
          onClick={() => onUse()}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border text-sm font-medium text-foreground outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="size-4" aria-hidden="true" />Start from blank
        </button>
      )}
      {AUTOMATION_GROUPS.map((group) => (
        <section key={group} aria-labelledby={`templates-${group}`}>
          <h3 id={`templates-${group}`} className="mb-2 text-sm font-semibold text-foreground">{group}</h3>
          <ol className="grid gap-x-8 gap-y-1 md:grid-cols-3">
            {AUTOMATION_TEMPLATES.filter((template) => template.group === group).map((template) => (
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
        <span className="block text-sm font-semibold text-foreground">{template.title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{template.instruction}</span>
      </span>
    </>
  )
  return onUse ? (
    <button
      type="button"
      onClick={onUse}
      aria-label={`Use ${template.title}`}
      className="group flex w-full cursor-pointer items-start gap-3 rounded-xl p-3 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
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
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{template.instruction}</p>
    </button>
  )
}

export function RunStatus({ run }: { run: AutomationRun }) {
  const status = RUN_STATUSES[run.status]
  return <span className="inline-flex shrink-0 items-center gap-2"><span className={cn("size-2 shrink-0 rounded-full", status.dot)} aria-hidden="true" />{status.label}</span>
}

export function runDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
}

/** A company's runs, newest first. With a project, only its own. Loads again when `version` changes. */
export function useAutomationRuns(companyId: string, projectId?: string, version?: number) {
  const [runs, setRuns] = useState<AutomationRun[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
    return watchAutomationRuns(companyId,
      (found) => setRuns(projectId ? found.filter((run) => run.projectId === projectId) : found),
      () => setFailed(true),
    )
  }, [companyId, projectId, version])

  return { runs, failed }
}

/** What every automation did, newest first. */
export function AutomationActivity({ companyId }: { companyId: string }) {
  const { runs, failed } = useAutomationRuns(companyId)
  if (failed) return <p className="py-8 text-center text-sm text-muted-foreground">Activity couldn&apos;t be loaded.</p>
  if (!runs) return <div className="my-4 h-24 animate-pulse rounded-lg bg-muted/50" role="status" aria-label="Loading activity" />
  if (!runs.length) return <p className="py-8 text-center text-sm text-muted-foreground">No runs yet.</p>
  return (
    <ul className="divide-y divide-border">
      {runs.map((run) => (
        <li key={run.id} className="flex items-start gap-3 py-4 text-sm">
          {run.status === "successful"
            ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-label="Done" />
            : run.status === "running"
              ? <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-sky-500" aria-label="Running" />
              : <CircleAlert className={cn("mt-0.5 size-4 shrink-0", run.status === "waiting" ? "text-amber-500" : "text-red-600")} aria-label={RUN_STATUSES[run.status].label} />}
          <div className="min-w-0 flex-1">
            <p className="font-medium text-foreground">{run.title}</p>
            <p className="text-muted-foreground">{run.summary}</p>
          </div>
          <time dateTime={run.at} className="shrink-0 text-muted-foreground">{lastRunLabel(run.at)}</time>
        </li>
      ))}
    </ul>
  )
}
