"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import { ChevronsUpDown, LayoutDashboard, LogOut, LifeBuoy, Moon, ShieldCheck, Sun, UserCog, X } from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { userRoleLabel } from "@/lib/users"
import { cn } from "@/lib/utils"
import { getOwnerOrganization, organizationRef } from "@/lib/organizations"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useIsMobile } from "@/hooks/use-mobile"

// Text size comes from the dashboard's own styles; phones get taller rows to tap.
const MENU_SPACING = "[&_[data-slot=dropdown-menu-item]]:py-2.5 md:[&_[data-slot=dropdown-menu-item]]:py-1.5"

export function NavUser({ variant = "sidebar", accountLabel = "Account", accountHref = "/admin/account", backToDashboard = false, onHelp, onCloseGaia }: { variant?: "sidebar" | "header"; accountLabel?: string; accountHref?: string; backToDashboard?: boolean; onHelp?: () => void; onCloseGaia?: () => void }) {
  const isMobile = useIsMobile()
  const { resolvedTheme, setTheme } = useTheme()
  const { user, appUser, role, isAdmin, isViewingAs, stopViewingAs, signOut } = useAuth()
  const [ownPageHref, setOwnPageHref] = useState("")

  // In the dashboard, admins get a link to their own company page.
  useEffect(() => {
    setOwnPageHref("")
    if (backToDashboard || !isAdmin || isViewingAs || !user) return
    let active = true
    getOwnerOrganization()
      .then((organization) => { if (active && organization) setOwnPageHref(`/dashboard/${encodeURIComponent(organizationRef(organization))}`) })
      .catch(() => {})
    return () => { active = false }
  }, [backToDashboard, isAdmin, isViewingAs, user])

  const name = appUser?.displayName || appUser?.company || user?.displayName || "Account"
  const email = appUser?.email || user?.email || ""
  const roleLabel = role === "superadmin" ? userRoleLabel(appUser?.role) : null
  const photoURL = appUser?.photoURL || user?.photoURL
  const initials =
    name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "U"


  const menu = (
    <>
      <DropdownMenuLabel className="p-0">
        <div className="flex items-center gap-2 px-1 py-1.5 text-left">
          <Avatar className="h-8 w-8 rounded-lg bg-white">
            {photoURL && <AvatarImage src={photoURL} alt={name} referrerPolicy="no-referrer" />}
            <AvatarFallback className="rounded-lg">{initials}</AvatarFallback>
          </Avatar>
          <div className="grid min-w-0 flex-1 text-left">
            <span className="truncate">{name}</span>
            <span className="truncate surface-caption text-muted-foreground">{email}</span>
            {roleLabel && <span className="truncate surface-caption text-muted-foreground">{roleLabel}</span>}
            {isViewingAs && <span className="truncate surface-caption text-amber-700">Viewing as {appUser?.role === "client" ? "client" : "admin"}</span>}
          </div>
        </div>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      {backToDashboard && isAdmin && (
        <DropdownMenuItem asChild>
          <Link href="/admin" onClick={stopViewingAs}>
            <ShieldCheck />
            Admin
          </Link>
        </DropdownMenuItem>
      )}
      {ownPageHref && (
        <DropdownMenuItem asChild>
          <Link href={ownPageHref}>
            <LayoutDashboard />
            Workspace
          </Link>
        </DropdownMenuItem>
      )}
      <DropdownMenuItem asChild>
        <Link href={accountHref}>
          <UserCog />
          {accountLabel}
        </Link>
      </DropdownMenuItem>
      {onHelp && <DropdownMenuItem onSelect={onHelp}><LifeBuoy />Help</DropdownMenuItem>}
      {/* A plain row with an icon, like the rest, so it matches their size. */}
      <DropdownMenuItem onSelect={(event) => { event.preventDefault(); setTheme(resolvedTheme === "dark" ? "light" : "dark") }}>
        {resolvedTheme === "dark" ? <Sun /> : <Moon />}
        {resolvedTheme === "dark" ? "Light mode" : "Dark mode"}
      </DropdownMenuItem>
      {onCloseGaia && <DropdownMenuItem className="md:hidden" onSelect={onCloseGaia}><X />Close Gaia</DropdownMenuItem>}
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={signOut}>
        <LogOut />
        Log out
      </DropdownMenuItem>
    </>
  )

  if (variant === "header") {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" className="size-9 rounded-full p-0 text-foreground hover:bg-muted/50" aria-label="Open profile menu" title={name}>
            <Avatar className="size-8 rounded-full bg-white">
              {photoURL && <AvatarImage src={photoURL} alt={name} referrerPolicy="no-referrer" />}
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={onCloseGaia ? "start" : "end"} side="bottom" sideOffset={8} className={cn("w-64 min-w-0 max-w-[calc(100vw-2rem)] rounded-lg", MENU_SPACING, onCloseGaia && "z-[110]")}>
          {menu}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="h-8 w-8 rounded-lg bg-white">
                {photoURL && <AvatarImage src={photoURL} alt={name} referrerPolicy="no-referrer" />}
                <AvatarFallback className="rounded-lg">{initials}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-muted-foreground">
                <span className="truncate">{name}</span>
                {roleLabel && <span className="truncate">{roleLabel}</span>}
              </div>
              <ChevronsUpDown className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            // The sidebar is always dark, and this menu opens from it.
            className={cn("dark w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg", MENU_SPACING)}
            side={isMobile ? "bottom" : "top"}
            align="end"
            sideOffset={4}
          >
            {menu}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
