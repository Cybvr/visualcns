"use client"

import { Stats } from "@/components/company/sections/section-stats"
import { StoreFlow, useStoreScope } from "@/components/company/sections/ecommerce-sections"
import { money, useStoreData } from "@/lib/store"

/** eCommerce → Products: the store's numbers, then the product list and editor. */
export default function ProductsPage() {
  const { stats } = useStoreData(useStoreScope())
  return (
    <>
      <Stats items={[
        { label: "Products", value: stats.products },
        { label: "Total Sales", value: stats.totalSales.toLocaleString() },
        { label: "Revenue", value: money(stats.revenue) },
      ]} />
      <StoreFlow />
    </>
  )
}
