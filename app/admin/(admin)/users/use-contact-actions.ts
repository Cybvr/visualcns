import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { buildEmailComposeHref } from "@/lib/email-composer"
import type { AppUser } from "@/lib/users"

export function useContactActions() {
  const router = useRouter()
  const { viewAsUser } = useAuth()
  /** Company people open their own company; only a superadmin has the platform view. */
  function viewAsCompany(u: AppUser) {
    return (u.role === "client" || u.role === "admin") && Boolean(u.companyId)
  }

  function canViewAs(u: AppUser) {
    return viewAsCompany(u) || u.role === "superadmin"
  }

  function handleViewAs(u: AppUser) {
    if (!canViewAs(u)) return
    viewAsUser(u)
    router.push(viewAsCompany(u) ? `/dashboard/${encodeURIComponent(u.companyId as string)}` : "/admin/overview")
  }

  function emailHref(u: AppUser) {
    const recipientName = u.displayName?.trim() || undefined
    return buildEmailComposeHref({
      recipientEmail: u.email?.trim(),
      recipientName,
      body: `Hi ${recipientName?.split(/\s+/)[0] || "there"},\n\n`,
    })
  }

  return { canViewAs, handleViewAs, emailHref }
}
