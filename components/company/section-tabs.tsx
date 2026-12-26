"use client"

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

/** A company page's underlined tabs. One row that scrolls sideways on a phone, rather than wrapping into a pile. */
export function SectionTabs<T extends string>({ tabs, value, onChange }: { tabs: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as T)}>
      <TabsList variant="line" className="flex h-auto! w-full justify-start gap-5 overflow-x-auto p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((item) => <TabsTrigger key={item.value} value={item.value} className="h-auto shrink-0 flex-none px-0 pb-2 group-data-[orientation=horizontal]/tabs:after:bottom-0">{item.label}</TabsTrigger>)}
      </TabsList>
    </Tabs>
  )
}
