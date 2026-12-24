"use client"

import { Fragment, useState, type MouseEvent } from "react"
import Link from "next/link"
import { Check, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { enterprisePlan, PLANS_COMPARISON, planRows, type ComparisonCell } from "@/lib/plans"
import { cn } from "@/lib/utils"

/** The table's columns, in the same order as each row's cells. */
const PLANS = [
  ...planRows.map((row) => ({ name: row.service, description: row.description ?? "" })),
  { name: enterprisePlan.title, description: enterprisePlan.description },
]
/** The column whose button is filled in, to match the "Most popular" card. */
const POPULAR = "Growth"

function Cell({ value }: { value: ComparisonCell }) {
  if (value === true) return <Check className="mx-auto size-5 text-emerald-600" aria-label="Included" />
  if (value === false) return <X className="mx-auto size-4 text-muted-foreground" aria-label="Not included" />
  return <span className="inline-block rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-medium text-foreground">{value}</span>
}

/**
 * Show one selectable plan on phones and all four side by side on larger screens. The plan names
 * and buttons stay at the top while the table scrolls under them.
 */
export function PricingCompare({ ctaFor, stickyTop = "top-20" }: {
  /** Where each plan's button goes, and what it does on the way (e.g. add to cart). */
  ctaFor: (plan: string) => { href: string; onClick?: (event: MouseEvent<HTMLAnchorElement>) => void; label: string }
  /** The sticky header's offset under the page's own header. */
  stickyTop?: string
}) {
  const [selected, setSelected] = useState(0)

  return (
    <section aria-labelledby="compare-heading" className="space-y-4">
      <h2 id="compare-heading" className="text-3xl tracking-tight">Compare plans</h2>
      <table className="w-full max-md:table-fixed border-collapse text-sm">
        <thead>
          <tr>
            <th scope="col" className={cn("sticky z-20 bg-background py-4 text-left align-bottom max-md:w-1/2 max-md:pr-2", stickyTop)}>
              <span className="sr-only">Feature</span>
              <label className="block font-medium md:hidden">
                Select plan
                <select
                  className="mt-2 block w-full rounded-md border bg-background p-2 text-base font-normal"
                  value={selected}
                  onChange={(event) => setSelected(Number(event.target.value))}
                >
                  {PLANS.map((plan, index) => <option key={plan.name} value={index}>{plan.name}</option>)}
                </select>
              </label>
            </th>
            {PLANS.map((plan, index) => {
              const cta = ctaFor(plan.name)
              return (
                <th key={plan.name} scope="col" className={cn("sticky z-10 md:w-[18%] bg-background md:px-2 py-4 text-center align-bottom font-normal", index !== selected && "max-md:hidden", stickyTop)}>
                  <div className="text-xl md:text-2xl text-foreground">{plan.name}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{plan.description}</div>
                  <Button asChild size="sm" variant={plan.name === POPULAR ? "default" : "outline"} className="mt-3 w-full max-w-36">
                    <Link href={cta.href} onClick={cta.onClick}>{cta.label}</Link>
                  </Button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {PLANS_COMPARISON.map((section) => (
            <Fragment key={section.title}>
              <tr>
                <th scope="colgroup" colSpan={5} className="pb-3 pt-10 text-left text-2xl font-normal tracking-tight text-foreground">
                  {section.title}
                </th>
              </tr>
              {section.rows.map((row) => (
                <tr key={row.label} className="border-t border-border">
                  <th scope="row" className="bg-background py-3.5 pr-4 text-left font-medium text-foreground">{row.label}</th>
                  {row.cells.map((cell, index) => (
                    <td key={PLANS[index]?.name ?? index} className={cn("px-2 py-3.5 text-center", index !== selected && "max-md:hidden")}><Cell value={cell} /></td>
                  ))}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </section>
  )
}
