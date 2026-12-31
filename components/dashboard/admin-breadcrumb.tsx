import type { ReactNode } from "react"
import { EllipsisVertical, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import Link from "next/link"

import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"

type AdminCreateButtonProps = {
  label: string
  disabled?: boolean
} & ({ href: string; onClick?: never } | { href?: never; onClick: () => void })

export function AdminCreateButton({ label, disabled, href, onClick }: AdminCreateButtonProps) {
  if (href) {
    return (
      <Button asChild size="icon">
        <Link href={href} aria-label={label} title={label}><Plus aria-hidden="true" /></Link>
      </Button>
    )
  }
  return (
    <Button type="button" size="icon" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <Plus aria-hidden="true" />
    </Button>
  )
}

const PARENT_HREFS = { Companies: "/admin/companies", Contacts: "/admin/users", Email: "/admin/email/inbox" }

type AdminBreadcrumbProps = {
  parent?: keyof typeof PARENT_HREFS | { label: string; href: string }
  title: string
  children?: ReactNode
  action?: ReactNode
  more?: ReactNode
}

export function AdminBreadcrumb({ parent, title, children, action, more }: AdminBreadcrumbProps) {
  const up = typeof parent === "string" ? { label: parent, href: PARENT_HREFS[parent] } : parent
  const trail = (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        <BreadcrumbItem className="shrink-0">
          <BreadcrumbLink asChild><Link href="/admin">Home</Link></BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        {up && (
          <>
            <BreadcrumbItem className="shrink-0">
              <BreadcrumbLink asChild>
                <Link href={up.href}>{up.label}</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
          </>
        )}
        <BreadcrumbItem className="min-w-0 text-foreground">
          {children ? (
            <>
              <BreadcrumbPage className="sr-only">{title}</BreadcrumbPage>
              {children}
            </>
          ) : (
            <BreadcrumbPage className="truncate">{title}</BreadcrumbPage>
          )}
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
  if (!action && !more) return trail
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
      {trail}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {action}
        {more && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" aria-label="More actions">
                <EllipsisVertical aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">{more}</DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  )
}
