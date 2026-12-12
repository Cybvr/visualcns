"use client"

import { StoreFlow } from "@/components/company/sections/ecommerce-sections"

/** eCommerce → Payouts: what the store has earned and paid out. */
export default function PayoutsPage() {
  return <StoreFlow initialScreen="payouts" />
}
