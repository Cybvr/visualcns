"use client"

import { useState, type ComponentType } from "react"
import {
  ArrowRight,
  Asterisk,
  BadgeCheck,
  Blocks,
  ChevronDown,
  FileText,
  MoreHorizontal,
  Orbit,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react"
import { toast } from "sonner"

import { EmptySearchState } from "@/components/dashboard/empty-state"
import { SectionHeader } from "@/components/dashboard/section-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

type PluginKind = "connector" | "skill"
type PluginStatus = "connected" | "expired" | "active"
type PluginIconKey = "apollo" | "hubspot" | "notion" | "skill"

type Plugin = {
  id: string
  name: string
  kind: PluginKind
  author: string
  status: PluginStatus
  icon: PluginIconKey
  tone: string
  verified?: boolean
}

const PLUGIN_ICONS: Record<PluginIconKey, ComponentType<{ className?: string }>> = {
  apollo: Asterisk,
  hubspot: Orbit,
  notion: FileText,
  skill: Sparkles,
}

const KIND_LABELS: Record<PluginKind, string> = {
  connector: "Connector",
  skill: "Skill",
}

const STATUS_META: Record<PluginStatus, { label: string; className: string }> = {
  connected: { label: "Connected", className: "bg-emerald-500/15 text-emerald-700" },
  expired: { label: "Sign-in expired", className: "bg-amber-500/15 text-amber-700" },
  active: { label: "Active", className: "bg-emerald-500/15 text-emerald-700" },
}

const INITIAL_PLUGINS: Plugin[] = [
  { id: "apollo", name: "Apollo.io", kind: "connector", author: "Apollo.io", status: "expired", icon: "apollo", tone: "bg-[#ffcb05] text-[#161616]", verified: true },
  { id: "hubspot", name: "HubSpot", kind: "connector", author: "HubSpot", status: "connected", icon: "hubspot", tone: "bg-[#ff7a59] text-white", verified: true },
  { id: "notion", name: "Notion", kind: "connector", author: "Notion", status: "connected", icon: "notion", tone: "bg-[#161616] text-white", verified: true },
  { id: "brief-writer", name: "Brief writer", kind: "skill", author: "VisualCNS", status: "active", icon: "skill", tone: "bg-violet-500/15 text-violet-700", verified: true },
  { id: "follow-up", name: "Follow-up drafts", kind: "skill", author: "VisualCNS", status: "active", icon: "skill", tone: "bg-sky-500/15 text-sky-700" },
]

/** Prototype of the company's Plugins page: local data and interactions only. */
export function PluginsView() {
  const [plugins, setPlugins] = useState(INITIAL_PLUGINS)
  const [query, setQuery] = useState("")
  const [tab, setTab] = useState<"all" | PluginKind>("all")
  const [attentionOnly, setAttentionOnly] = useState(false)

  const term = query.trim().toLowerCase()
  const visible = plugins.filter((plugin) => {
    if (tab !== "all" && plugin.kind !== tab) return false
    if (attentionOnly && plugin.status !== "expired") return false
    if (!term) return true
    return [plugin.name, plugin.author, KIND_LABELS[plugin.kind]].join(" ").toLowerCase().includes(term)
  })

  function showAll() {
    setQuery("")
    setTab("all")
    setAttentionOnly(false)
  }

  function reconnect(plugin: Plugin) {
    setPlugins((current) => current.map((item) => item.id === plugin.id ? { ...item, status: "connected" } : item))
    toast.success(`${plugin.name} reconnected.`)
  }

  function remove(plugin: Plugin) {
    setPlugins((current) => current.filter((item) => item.id !== plugin.id))
    toast.success(`${plugin.name} removed.`)
  }

  return (
    <div className="w-full pb-8 pt-1">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search"
            aria-label="Search plugins"
            className="h-11 rounded-xl border-0 bg-muted/50 pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden focus-visible:ring-2 focus-visible:ring-ring"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="size-9 shrink-0 rounded-lg text-muted-foreground hover:text-foreground" aria-label="Plugins options" title="Plugins options">
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onSelect={() => toast("Plugin settings are part of this prototype.")}>Plugin settings</DropdownMenuItem>
            <DropdownMenuItem onSelect={showAll}>Show all plugins</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Tabs value={tab} onValueChange={(value) => setTab(value as "all" | PluginKind)} className="w-fit gap-0">
          <TabsList aria-label="Plugin type" className="h-9 bg-muted">
            <TabsTrigger value="all" className="px-3">All</TabsTrigger>
            <TabsTrigger value="connector" className="px-3">Connectors</TabsTrigger>
            <TabsTrigger value="skill" className="px-3">Skills</TabsTrigger>
          </TabsList>
        </Tabs>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Show only plugins that need attention"
          title="Show only plugins that need attention"
          aria-pressed={attentionOnly}
          onClick={() => setAttentionOnly((current) => !current)}
          className={cn("size-9 shrink-0 rounded-lg text-muted-foreground hover:text-foreground", attentionOnly && "bg-muted text-foreground")}
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
        </Button>
        <div className="ml-auto">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" className="h-9 gap-1.5 px-3">
                <Plus className="size-4" aria-hidden="true" />
                Add
                <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>Add a plugin</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => { setTab("connector"); setQuery(""); setAttentionOnly(false) }}>
                <Blocks className="size-4" aria-hidden="true" />
                Browse connectors
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => { setTab("skill"); setQuery(""); setAttentionOnly(false) }}>
                <Sparkles className="size-4" aria-hidden="true" />
                Browse skills
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => toast("The plugin directory is part of this prototype.")}>Browse all plugins</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <section aria-labelledby="your-plugins" className="mt-7">
        <SectionHeader title="Your plugins" id="your-plugins">
          <button
            type="button"
            onClick={showAll}
            className="flex items-center gap-1.5 rounded-sm text-sm font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            Show all
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </SectionHeader>

        {visible.length === 0 ? (
          <EmptySearchState
            className="mt-3"
            label={plugins.length === 0 ? "No plugins installed yet. Add one to get started." : "No plugins match your search or filters."}
          />
        ) : (
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {visible.map((plugin) => {
              const Icon = PLUGIN_ICONS[plugin.icon]
              const status = STATUS_META[plugin.status]
              return (
                <li key={plugin.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", plugin.tone)} aria-hidden="true">
                      <Icon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-foreground">{plugin.name}</span>
                        {plugin.verified && <BadgeCheck className="size-4 shrink-0 text-foreground" aria-label="Verified" />}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {KIND_LABELS[plugin.kind]} · By {plugin.author}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
                    <Badge variant="secondary" className={cn("border-transparent", status.className)}>{status.label}</Badge>
                    {plugin.status === "expired" && (
                      <Button type="button" size="sm" variant="secondary" onClick={() => reconnect(plugin)} className="h-8 px-3">
                        Reconnect
                      </Button>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 rounded-lg text-muted-foreground hover:text-foreground"
                          aria-label={`More options for ${plugin.name}`}
                          title={`More options for ${plugin.name}`}
                        >
                          <MoreHorizontal className="size-4" aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        {plugin.status === "expired" && (
                          <DropdownMenuItem onSelect={() => reconnect(plugin)}>Reconnect</DropdownMenuItem>
                        )}
                        <DropdownMenuItem onSelect={() => toast("Plugin settings are part of this prototype.")}>Settings</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => remove(plugin)}>Remove plugin</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
