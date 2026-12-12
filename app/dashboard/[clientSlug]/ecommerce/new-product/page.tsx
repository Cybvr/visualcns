"use client"

import { StoreFlow } from "@/components/company/sections/ecommerce-sections"

/** eCommerce → New Product: opens straight on the product-type picker. */
export default function NewProductPage() {
  return <StoreFlow initialScreen="types" />
}
