"use client"

import { StoreFlow } from "@/components/company/sections/ecommerce-sections"

/** eCommerce → Bank: where payouts are sent. */
export default function BankPage() {
  return <StoreFlow initialScreen="bank" />
}
