"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Check, ChevronsUpDown, Plus, UserPlus } from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useSidebar } from "@/components/ui/sidebar"
import { accountSlot, addAccount, savedAccounts, switchAccount, type SavedAccount } from "@/lib/accounts"
import { cn } from "@/lib/utils"

type OrganizationOption = { id: string; name: string; slug: string; logoUrl: string }

/** A short list is quicker to read than to search. */
const SEARCH_FROM = 8

function OrganizationLogo({ name, logoUrl, className }: { name: string; logoUrl?: string; className?: string }) {
  return (
    <Avatar className={cn("size-6 shrink-0 rounded-md bg-white", className)}>
      {logoUrl && <AvatarImage src={logoUrl} alt="" className="object-cover" referrerPolicy="no-referrer" />}
      <AvatarFallback className="rounded-md bg-primary surface-caption text-primary-foreground">{name.trim().charAt(0).toUpperCase() || "?"}</AvatarFallback>
    </Avatar>
  )
}

/**
 * Which organization this dashboard is for, and the way to another one.
 */
export function OrganizationSwitcher({ iconOnly = false, className }: { iconOnly?: boolean; className?: string }) {
  const { company } = useCompanyPage()
  const { user, isViewingAs } = useAuth()
  const { setOpenMobile } = useSidebar()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [organizations, setOrganizations] = useState<OrganizationOption[]>([])
  const [accounts, setAccounts] = useState<SavedAccount[]>([])

  useEffect(() => { if (open) setAccounts(savedAccounts()) }, [open])

  useEffect(() => {
    setOrganizations([])
    // Viewing as someone else: the list would be the admin's, not theirs.
    if (!user || isViewingAs) return
    let active = true
    user.getIdToken()
      .then((token) => fetch("/api/account/organizations", { headers: { Authorization: `Bearer ${token}` } }))
      .then((response) => (response.ok ? response.json() : { organizations: [] }))
      .then((data: { organizations?: OrganizationOption[] }) => { if (active) setOrganizations(data.organizations ?? []) })
      .catch(() => undefined)
    return () => { active = false }
  }, [user, isViewingAs, company.id])

  const label = (
    <>
      <OrganizationLogo name={company.name} logoUrl={company.logoUrl} />
      {!iconOnly && <span className="min-w-0 flex-1 truncate text-left text-foreground">{company.name}</span>}
    </>
  )
  const frame = cn("flex min-w-0 items-center gap-2 rounded-md", iconOnly ? "size-9 justify-center" : "h-9 w-full px-1.5", className)

  if ((!user || isViewingAs) && !organizations.some((item) => item.id !== company.id)) {
    return <div className={frame} title={company.name}>{label}</div>
  }

  function choose(item: OrganizationOption) {
    setOpen(false)
    setOpenMobile(false)
    if (item.id !== company.id) router.push(`/dashboard/${encodeURIComponent(item.slug || item.id)}`)
  }

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${company.name}. Switch organization`}
          title={iconOnly ? company.name : undefined}
          className={cn(frame, "outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-sidebar-accent")}
        >
          {label}
          {!iconOnly && <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <Command>
          {organizations.length >= SEARCH_FROM && <CommandInput placeholder="Search organizations" />}
          <CommandList>
            <CommandEmpty>No organizations found.</CommandEmpty>
            <CommandGroup>
              {organizations.map((item) => (
                <CommandItem key={item.id} value={`${item.name} ${item.id}`} onSelect={() => choose(item)} className="gap-2">
                  <OrganizationLogo name={item.name} logoUrl={item.logoUrl} />
                  <span className="min-w-0 flex-1 truncate">{item.name}</span>
                  {item.id === company.id && <Check className="size-4 shrink-0" aria-label="Current organization" />}
                </CommandItem>
              ))}
            </CommandGroup>
            {user && !isViewingAs && (
              <CommandGroup>
                <CommandItem value="Create company" onSelect={() => {
                  setOpen(false)
                  setOpenMobile(false)
                  router.push("/onboarding?mode=add-company")
                }}>
                  <Plus aria-hidden="true" />
                  Create company
                </CommandItem>
              </CommandGroup>
            )}
            {user && !isViewingAs && (
              <CommandGroup className="border-t border-border">
                {accounts.length > 1 && accounts.map((account) => (
                  <CommandItem key={account.slot} value={`${account.name} ${account.email} ${account.uid}`} onSelect={() => { if (account.slot === accountSlot) setOpen(false); else switchAccount(account) }} className="gap-2">
                    <Avatar className="size-6 shrink-0 bg-white">
                      {account.photoURL && <AvatarImage src={account.photoURL} alt="" referrerPolicy="no-referrer" />}
                      <AvatarFallback className="surface-caption">{(account.name || account.email).charAt(0).toUpperCase() || "?"}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 flex-1 truncate">{account.email || account.name}</span>
                    {account.slot === accountSlot && <Check className="size-4 shrink-0" aria-label="Current account" />}
                  </CommandItem>
                ))}
                <CommandItem value="Add account" onSelect={addAccount}>
                  <UserPlus aria-hidden="true" />
                  Add account
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
