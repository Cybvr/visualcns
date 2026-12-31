import { redirect } from "next/navigation"

export default function LegacyDiscountCodesPage() {
  redirect("/admin/settings/discount-codes")
}
