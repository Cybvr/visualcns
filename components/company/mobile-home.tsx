"use client"

import Link from "next/link"
import { Check, ChevronRight } from "lucide-react"

import { NgaiMark } from "@/components/agent/ngai-mark"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyNgai } from "@/components/company/ngai-panel"
import { has, useFlow } from "@/components/company/sections/marketing-flow"
import { useStoreScope } from "@/components/company/sections/ecommerce-sections"
import { useNgaiChats } from "@/components/ngai/use-ngai-chats"
import { useStoreData } from "@/lib/store"
import { cn } from "@/lib/utils"

type Step = { key: string; label: string; done: boolean; href: string }

/**
 * Home on a phone: a greeting, a card that opens Ngai, and the setup checklist.
 * The checklist reads the company's own progress: the Marketing run's steps and
 * the store (a product, its name, the bank for payouts, the first sale).
 */
export function MobileHome() {
  const { company, sections, sectionHref } = useCompanyPage()
  const ngai = useCompanyNgai()
  const { flow } = useFlow()
  const scope = useStoreScope()
  const { products, store, bank, orders, loading } = useStoreData(scope)
  const can = (key: string) => sections.some((item) => item.key === key)
  const { chats } = useNgaiChats(8)
  const firstName = ngai?.firstName

  const steps: Step[] = [
    can("marketing") && { key: "research", label: "Research your business", done: has(flow, "research"), href: sectionHref("marketing") },
    can("leads") && { key: "leads", label: "Find your first leads", done: has(flow, "customers"), href: sectionHref("leads") },
    can("outreach") && { key: "emails", label: "Write your outreach emails", done: has(flow, "emails"), href: sectionHref("outreach") },
    can("ads") && { key: "ads", label: "Write your ads", done: has(flow, "ads"), href: sectionHref("ads") },
    can("sites") && { key: "website", label: "Create your website", done: Boolean(chats?.length), href: sectionHref("sites") },
    can("products") && { key: "product", label: "Add your first product", done: products.length > 0, href: can("create-product") ? sectionHref("create-product") : sectionHref("products") },
    can("storefront") && { key: "store", label: "Name your store", done: Boolean(store.storeName && store.storeName !== "Store"), href: sectionHref("storefront") },
    can("bank") && { key: "bank", label: "Connect a bank for payouts", done: Boolean(bank.last4 || bank.bankName), href: sectionHref("bank") },
    can("orders") && { key: "sale", label: "Make your first sale", done: orders.length > 0, href: sectionHref("orders") },
  ].filter((step): step is Step => Boolean(step))
  const completed = steps.filter((step) => step.done).length

  return (
    <div className="flex flex-col gap-6 px-2 pt-4 md:hidden">
      <h2 className="text-[22px] font-medium leading-snug tracking-[-0.02em]">
        <span className="text-muted-foreground">{firstName ? `Hey ${firstName}!` : "Hey there!"}</span>{" "}
        Here&apos;s your activity
      </h2>

      {ngai && (
        <button
          type="button"
          onClick={() => { ngai.reset(); ngai.setOpen(true) }}
          className="relative flex w-full items-center gap-3 overflow-hidden rounded-2xl bg-[linear-gradient(120deg,#1e2a9c,#2337c6_55%,#0f1b7a)] px-4 py-4 text-left text-white shadow-[0_8px_24px_rgba(30,42,156,0.25)] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <NgaiMark className="size-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">Work with Ngai</span>
            <span className="block truncate text-sm text-white/80">Grow {company.name} with your AI marketer</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-white/80" aria-hidden="true" />
        </button>
      )}

      {steps.length > 0 && (
        <section aria-labelledby="mobile-setup-heading">
          <h3 id="mobile-setup-heading" className="text-lg font-semibold">Grow your business</h3>
          <p className="mt-1 text-muted-foreground">Use this guide to get {company.name} up and running</p>
          <span className="mt-3 inline-flex rounded-full border border-border px-3 py-1 text-sm tabular-nums text-muted-foreground">
            {loading && !flow ? "…" : `${completed} / ${steps.length} completed`}
          </span>
          <ol className="mt-4 overflow-hidden rounded-2xl border border-border bg-card">
            {steps.map((step) => (
              <li key={step.key} className="border-b border-border last:border-b-0">
                <Link href={step.href} className="flex items-center gap-4 px-4 py-4 outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/50">
                  <span
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-full",
                      step.done ? "bg-foreground text-background" : "border-2 border-dashed border-muted-foreground/60",
                    )}
                  >
                    {step.done && <Check className="size-4" strokeWidth={3} aria-hidden="true" />}
                  </span>
                  <span className={cn("min-w-0 flex-1 text-base", step.done && "text-muted-foreground")}>{step.label}</span>
                  <span className="sr-only">{step.done ? "Done" : "To do"}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  )
}
