"use client"

import { Check, ChevronDown, CreditCard, Plus } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import type { Card } from "./credit-cards"

const brands: Record<string, string> = {
  visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover", jcb: "JCB", diners: "Diners Club",
}

export function CardLabel({ card, expiry = false }: { card: Card; expiry?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      {Object.hasOwn(brands, card.brand) ? (
        <img src={`/payment-icons/${card.brand}.svg`} alt="" width={32} height={22} className="w-8 shrink-0" />
      ) : <CreditCard className="size-5" />}
      <span className="min-w-0">
        <span className="block truncate">{brands[card.brand] || card.brand} •••• {card.last4}</span>
        {expiry && <span className="surface-caption block">Expires {String(card.month).padStart(2, "0")}/{card.year}</span>}
      </span>
    </span>
  )
}

type Props = { cards: Card[]; selected?: Card; disabled: boolean; choose: (id: string) => void; add: () => void }

export function CreditCardPicker({ cards, selected, disabled, choose, add }: Props) {
  if (!cards.length) {
    return (
      <button type="button" onClick={add} disabled={disabled} className="flex w-full items-center gap-3 rounded-xl bg-muted px-4 py-3 text-left hover:bg-muted/80 disabled:opacity-60">
        <Plus className="size-5" />Add payment method
      </button>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger disabled={disabled} className="flex w-full items-center justify-between gap-2 rounded-xl bg-muted px-4 py-3 text-left hover:bg-muted/80 disabled:opacity-60">
        {selected ? <CardLabel card={selected} /> : <span className="flex items-center gap-3"><CreditCard className="size-5" />Other payment options</span>}
        <ChevronDown className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)] rounded-xl p-1.5">
        {cards.map(card => (
          <DropdownMenuItem key={card.id} onSelect={() => choose(card.id)}
            className="justify-between rounded-lg px-3 py-2 aria-checked:bg-muted" role="menuitemradio" aria-checked={selected?.id === card.id}>
            <CardLabel card={card} expiry />
            {selected?.id === card.id && <Check className="size-4" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem onSelect={() => choose("")} className="gap-3 px-3 py-2">
            <CreditCard />Other payment options
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={add} className="gap-3 px-3 py-2"><Plus />Add payment method</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
