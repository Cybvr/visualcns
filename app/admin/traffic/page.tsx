import { redirect } from "next/navigation"

export default function TrafficPage() {
  redirect("/admin/analytics?tab=traffic")
}
