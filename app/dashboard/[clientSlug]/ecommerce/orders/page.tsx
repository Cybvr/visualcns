"use client"

import { StoreFlow } from "@/components/company/sections/ecommerce-sections"

/** eCommerce → Orders: the store's orders, newest first. */
export default function OrdersPage() {
  return <StoreFlow initialScreen="orders" />
}
