"use client"

import { DollarSign, Package, TrendingUp } from "lucide-react"

import { Stats } from "@/components/company/sections/section-stats"
import { StoreFlow, useStoreScope } from "@/components/company/sections/ecommerce-sections"
import { money, useStoreData } from "@/lib/store"

/** eCommerce → Products: the store's numbers, then the product list and editor. */
export default function ProductsPage() {
  const { stats } = useStoreData(useStoreScope())
  return (
    <div className="mt-5 pb-8">
      <Stats className="mt-0" items={[
        { label: "Products", value: stats.products, icon: Package },
        { label: "Total Sales", value: stats.totalSales.toLocaleString(), icon: TrendingUp },
        { label: "Revenue", value: money(stats.revenue), icon: DollarSign },
      ]} />
      <StoreFlow />
    </div>
  )
}
