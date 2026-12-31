"use client"

import { useEffect, useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import GaiaKnowledge from "./knowledge"
import GaiaOperations from "./operations"

export function AgentTabs() {
  const [tab, setTab] = useState("usage")

  useEffect(() => {
    function sync() {
      const hash = window.location.hash.slice(1)
      setTab(hash === "operations" || hash === "knowledge" ? hash : "usage")
    }
    sync()
    window.addEventListener("hashchange", sync)
    window.addEventListener("popstate", sync)
    return () => {
      window.removeEventListener("hashchange", sync)
      window.removeEventListener("popstate", sync)
    }
  }, [])

  return (
    <Tabs className="mt-5 gap-6" value={tab} onValueChange={(next) => {
      window.history.pushState(null, "", "#" + next)
      setTab(next)
    }}>
      <TabsList aria-label="Agent builder" className="max-w-full">
        <TabsTrigger value="usage">Usage</TabsTrigger>
        <TabsTrigger value="knowledge">Knowledge</TabsTrigger>
        <TabsTrigger value="operations">Operations</TabsTrigger>
      </TabsList>
      <TabsContent value="usage"><GaiaOperations usage /></TabsContent>
      {/* Keep unsaved edits while reviewing operations or usage. */}
      <TabsContent value="knowledge" forceMount className="data-[state=inactive]:hidden">
        <GaiaKnowledge />
      </TabsContent>
      <TabsContent value="operations"><GaiaOperations usage={false} /></TabsContent>
    </Tabs>
  )
}
