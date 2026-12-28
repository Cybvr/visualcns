"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import { ChevronRight } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useCreditCards } from "./credit-cards"
import { CreditCardPicker } from "./credit-card-picker"
import { publishableKey } from "@/components/company/credit-payment"
import { useLocalCurrency } from "@/components/use-local-currency"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { SheetContent } from "@/components/ui/sheet"
import { useIsMobile } from "@/hooks/use-mobile"
import { creditPacks } from "@/lib/credit-packs"
import { billingMoney } from "@/lib/subscription"
import { cn } from "@/lib/utils"

/** The "Buy credits" row and its packs: a dialog, or a bottom drawer on phones. Dollars are paid on the checkout page, Naira on Paystack. */
export function BuyCredits({ companyId, planTitle }: { companyId: string; planTitle?: string }) {
  const { user } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const phone = useIsMobile()
  // The same currency as the plan prices.
  const currency = useLocalCurrency()
  const packs = creditPacks(currency)
  const price = (item: (typeof packs)[number]) => billingMoney(item.amount, currency)
  const [picked, setPicked] = useState("credits-5000")
  const [paying, setPaying] = useState(false)
  const pack = packs.find((item) => item.id === picked) ?? packs[1]

  const [open, setOpen] = useState(false)
  const embedded = currency === "USD" && !!publishableKey

  const methods = useCreditCards(companyId, open && embedded)
  const [choice, setChoice] = useState<string>()
  const selected = choice === undefined ? methods.cards.find(card => card.preferred) ?? methods.cards[0] : methods.cards.find(card => card.id === choice)

  async function pay() {
    if (!user) return
    setPaying(true)
    try {
      const response = await fetch("/api/billing/credits", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ companyId, packId: pack.id, currency, embedded, returnTo: pathname }),
      })
      const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string; orderId?: string }
      if (response.ok && body.orderId) {
        if (selected) {
          try { sessionStorage.setItem("credit-card:" + body.orderId, selected.id) } catch { /* Stripe can still offer saved cards. */ }
        }
        router.push(`${pathname}/checkout?order=${body.orderId}`)
        return
      }
      if (!response.ok || !body.url) throw new Error(body.error || "Something went wrong. Please try again.")
      window.location.assign(body.url)
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Something went wrong. Please try again.")
      setPaying(false)
    }
  }

  const picker = (
    <>
      <DialogHeader className={cn("gap-0.5 text-left", phone && "pt-2")}>
        <DialogTitle className="surface-title pr-8">Need more usage?</DialogTitle>
        <p className="surface-body">Choose an amount to start. You can always buy more later.</p>
      </DialogHeader>
      <p className="rounded-2xl bg-muted px-4 py-2.5 surface-body [overflow-wrap:anywhere]">
        Usage credits go to <strong className="font-semibold text-foreground">your {planTitle && planTitle !== "Your plan" ? planTitle : "plan"}</strong>
        {user?.email && <span> · {user.email}</span>}
      </p>
      <div className="grid min-w-0 shrink-0 auto-cols-[minmax(7.5rem,1fr)] md:auto-cols-[minmax(6rem,1fr)] grid-flow-col gap-2 overflow-x-auto p-0.5">
        {packs.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={paying}
            aria-pressed={item.id === pack.id}
            onClick={() => setPicked(item.id)}
            className={cn("aspect-square w-full whitespace-nowrap rounded-md bg-card px-2 text-left surface-body outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring", item.id === pack.id ? "bg-primary/10" : "hover:bg-muted")}
          >
            <span className="block text-foreground">{item.credits.toLocaleString("en")} credits</span>
            <span className="block text-muted-foreground">{price(item)}</span>
          </button>
        ))}
      </div>
      {embedded && (
        <div className="space-y-2">
          <CreditCardPicker
            cards={methods.cards}
            selected={selected}
            disabled={paying || methods.busy}
            choose={setChoice}
            add={() => {
              setOpen(false)
              router.push(pathname.replace(/\/usage\/?$/, "/billing#payments"))
            }}
          />
          {methods.error && <p role="alert" className="surface-caption">{methods.error}</p>}
        </div>
      )}
      <p className="surface-caption">
        You’ll be charged {price(pack)} once when you confirm payment at checkout. Purchased AI credits never expire
        and are used after your plan’s included credits run out.{" "}
        <Link href="/terms" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
          Terms of Service
        </Link>
      </p>
      <Button type="button" onClick={() => void pay()} disabled={paying || (embedded && methods.busy)} className="ml-auto w-fit">
        {paying ? "Opening checkout…" : `${embedded ? "Continue · " : "Pay "}${price(pack)}`}
      </Button>
    </>
  )

  return (
    <Dialog open={open} onOpenChange={value => { if (!paying) { setOpen(value); if (!value) setChoice(undefined) } }}>
      <DialogTrigger className="flex h-14 w-full items-center justify-between px-4 text-foreground outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        Buy credits
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
      </DialogTrigger>
      {phone ? (
        <SheetContent side="bottom" aria-describedby={undefined} className="mx-auto max-h-[92dvh] max-w-xl gap-3 overflow-y-auto overscroll-contain rounded-t-3xl px-4 pb-4">{picker}</SheetContent>
      ) : (
        <DialogContent aria-describedby={undefined} className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-xl gap-3 overflow-y-auto overscroll-contain p-5">{picker}</DialogContent>
      )}
    </Dialog>
  )
}
