"use client"

import { StoreFlow } from "@/components/company/sections/ecommerce-sections"

/** eCommerce → Customers: the people who bought from the store. */
export default function StoreCustomersPage() {
  return <StoreFlow initialScreen="customers" />
}
