"use client"

import { useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, BadgeCheck, Check, ChevronRight, CircleCheck, Clock, Copy, Download, FileArchive, FileText, ImagePlus, Landmark, Play, Plus, Receipt, Search, Send, Share2, Store, Ticket, UserRound, Users, Wallet, X } from "lucide-react"

import { CompanyDocuments } from "@/components/company/company-documents"
import { useCompanyPage } from "@/components/company/company-page-context"
import { fileLabel, feeOf, initials, money, netOf, useStoreData, type StoreBankAccount, type StoreCustomer, type StoreCustomerStats, type StoreInfo, type StoreOrder, type StorePayout, type StoreProduct, type StoreWallet } from "@/lib/store"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

/** Product-type catalog for the "Add product" step. UI config (carries icons), not store data. */
const TYPES = [
  { name: "Digital Product", detail: "Ebooks, templates, presets & ZIP files", icon: FileText },
  { name: "Online Course", detail: "Video lessons, modules & drip content", icon: Play },
  { name: "Event / Ticket", detail: "Workshops, webinars & live passes", icon: Ticket },
  { name: "Coaching / Service", detail: "1-on-1 calls, audits & custom services", icon: UserRound },
  { name: "Membership", detail: "Recurring monthly or annual access", icon: Store },
]

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

/** Props that make a Card behave like a button: pointer, keyboard, focus ring. */
function interactiveCard(onActivate: () => void) {
  return {
    role: "button" as const,
    tabIndex: 0,
    onClick: onActivate,
    onKeyDown: (event: ReactKeyboardEvent) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onActivate() } },
    className: "cursor-pointer py-0 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  }
}

export function InvoicesSection() {
  const { invoices, sectionHref } = useCompanyPage()
  const router = useRouter()

  return (
    <section className="mt-5">
      <CompanyDocuments invoices={invoices} contracts={[]} documents={[]} heading="Invoices" emptyTitle="No invoices yet" emptyDescription="Invoices for this company will appear here." onSelect={(kind, id) => router.push(sectionHref("documents", { doc: `${kind}:${id}` }))} />
    </section>
  )
}

function StoreLink({ store, onPreview }: { store: StoreInfo; onPreview: () => void }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard?.writeText(`https://${store.url}`).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }).catch(() => {})
  }
  return (
    <Card className="py-3">
      <CardContent className="flex items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 flex-col">
          <span className="text-xs uppercase tracking-wide text-muted-foreground">Your store</span>
          <span className="truncate text-sm font-medium">{store.url}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" onClick={copy} aria-label="Copy store link">{copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}</Button>
          <Button variant="ghost" size="sm" onClick={onPreview}>Preview</Button>
        </div>
      </CardContent>
    </Card>
  )
}

function StoreStats({ stats }: { stats: { products: number; totalSales: number; revenue: number } }) {
  const tiles = [
    { label: "Products", value: String(stats.products) },
    { label: "Total Sales", value: stats.totalSales.toLocaleString() },
    { label: "Revenue", value: `$${stats.revenue.toLocaleString()}`, accent: true },
  ]
  return (
    <div className="grid grid-cols-3 gap-3">
      {tiles.map((tile) => (
        <Card key={tile.label} className="py-0">
          <CardContent className="px-3 py-3">
            <p className="truncate text-sm text-muted-foreground">{tile.label}</p>
            <p className={`mt-1 text-lg font-semibold tabular-nums sm:text-xl ${tile.accent ? "text-primary" : ""}`}>{tile.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function ProductCard({ product, store, onOpen }: { product: StoreProduct; store: StoreInfo; onOpen: () => void }) {
  const [copied, setCopied] = useState(false)
  const copyLink = (event: ReactMouseEvent) => {
    event.stopPropagation()
    navigator.clipboard?.writeText(`https://${store.url}/${product.id}`).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }).catch(() => {})
  }
  const published = product.status === "Published"
  return (
    <Card {...interactiveCard(onOpen)}>
      <CardContent className="flex flex-col gap-3 p-3">
        <div className="flex gap-3">
          <img src={product.image} alt="" className="size-16 shrink-0 rounded-md object-cover" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="secondary">{product.type}</Badge>
              <Badge className={published ? "border-primary/30 bg-primary/10 text-primary" : "border-border bg-muted text-muted-foreground"}>{product.status}</Badge>
            </div>
            <h3 className="mt-1 truncate font-medium">{product.title}</h3>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="flex items-baseline gap-1.5">
                <span className="font-semibold">${product.price}</span>
                {product.compareAt && <s className="text-sm text-muted-foreground">${product.compareAt}</s>}
              </p>
              <span className="text-sm text-muted-foreground">{product.sales} sales</span>
            </div>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={copyLink}>{copied ? <Check /> : <Copy />} {copied ? "Copied link" : "Copy Link"}</Button>
      </CardContent>
    </Card>
  )
}

function RecentOrder({ product, order, onOpen }: { product: StoreProduct; order: StoreOrder; onOpen: () => void }) {
  return (
    <Card {...interactiveCard(onOpen)}>
      <CardContent className="flex items-center justify-between gap-3 p-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">Latest order · #{order.id}</p>
          <p className="truncate text-sm text-muted-foreground">{product.title} • {order.buyerName}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="font-semibold tabular-nums text-primary">+{money(netOf(order.amount, order.feeRate))}</span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </div>
      </CardContent>
    </Card>
  )
}

function StoreDashboard({ store, products, categories, stats, order, orderProduct, onAdd, onOpen, onPreviewStore, onOpenOrder, onOpenOrders, onOpenCustomers, onOpenPayouts }: {
  store: StoreInfo
  products: StoreProduct[]
  categories: string[]
  stats: { products: number; totalSales: number; revenue: number }
  order: StoreOrder
  orderProduct: StoreProduct
  onAdd: () => void
  onOpen: (product: StoreProduct) => void
  onPreviewStore: () => void
  onOpenOrder: () => void
  onOpenOrders: () => void
  onOpenCustomers: () => void
  onOpenPayouts: () => void
}) {
  const [filter, setFilter] = useState("All")
  const [query, setQuery] = useState("")
  const visible = products.filter((product) =>
    (filter === "All" || product.category === filter) &&
    product.title.toLowerCase().includes(query.trim().toLowerCase())
  )
  return (
    <div className="relative flex flex-col gap-4 pb-16">
      <StoreLink store={store} onPreview={onPreviewStore} />
      <StoreStats stats={stats} />
      <div className="grid grid-cols-3 gap-3">
        <Button variant="outline" className="h-auto flex-col gap-1 py-3" onClick={onOpenOrders}><Receipt className="size-5" /> Orders</Button>
        <Button variant="outline" className="h-auto flex-col gap-1 py-3" onClick={onOpenCustomers}><Users className="size-5" /> Customers</Button>
        <Button variant="outline" className="h-auto flex-col gap-1 py-3" onClick={onOpenPayouts}><Wallet className="size-5" /> Payouts</Button>
      </div>
      <RecentOrder product={orderProduct} order={order} onOpen={onOpenOrder} />
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input className="pl-9" placeholder="Search products..." value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search products" />
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter products">
        {categories.map((item) => (
          <Button key={item} size="sm" className="shrink-0" variant={filter === item ? "default" : "outline"} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</Button>
        ))}
      </div>
      {visible.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((product) => <ProductCard key={product.id} product={product} store={store} onOpen={() => onOpen(product)} />)}
        </div>
      ) : (
        <Card><CardContent className="px-4 py-8 text-center text-sm text-muted-foreground">No products match your search.</CardContent></Card>
      )}
      <Button size="lg" className="sticky bottom-4 ml-auto shadow-lg" onClick={onAdd}><Plus /> Add Product</Button>
    </div>
  )
}

function ProductTypes({ onClose, onPick }: { onClose: () => void; onPick: (type: string) => void }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Choose what you&apos;re selling</p>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close"><X /></Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {TYPES.map(({ name, detail, icon: Icon }) => (
          <Card key={name} className="cursor-pointer py-4 transition-colors hover:bg-accent/40" onClick={() => onPick(name)}>
            <CardContent className="flex items-center gap-4 px-4">
              <Icon className="size-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{name}</p>
                <p className="text-sm text-muted-foreground">{detail}</p>
              </div>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

function ProductBuilder({ productType, title, onTitleChange, onBack, onPreview }: { productType: string; title: string; onTitleChange: (title: string) => void; onBack: () => void; onPreview: () => void }) {
  const [description, setDescription] = useState("All-in-one Notion workspace for digital creators and solo founders.")
  const [discount, setDiscount] = useState(true)
  const [payWhatYouWant, setPayWhatYouWant] = useState(false)
  const [published, setPublished] = useState(false)
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft /> Back</Button>
        <h3 className="text-sm font-medium">New {productType}</h3>
        <Button variant="ghost" size="sm" onClick={onPreview}>Preview</Button>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); setPublished(true) }} className="flex flex-col gap-5">
        <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
          <div className="flex flex-col gap-5">
            <div className="relative">
              <img src="/placeholder.svg" alt="" className="aspect-video w-full rounded-xl object-cover" />
              <Button type="button" variant="secondary" size="sm" className="absolute bottom-3 right-3"><ImagePlus /> Change cover</Button>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="product-title">Product title</Label>
              <Input id="product-title" value={title} onChange={(event) => onTitleChange(event.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="product-description">Description</Label>
              <Textarea id="product-description" value={description} onChange={(event) => setDescription(event.target.value)} rows={3} />
            </div>
          </div>
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="product-price">Price</Label>
              <div className="grid grid-cols-2 gap-2">
                <Select defaultValue="USD">
                  <SelectTrigger aria-label="Currency" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD $</SelectItem>
                    <SelectItem value="EUR">EUR €</SelectItem>
                    <SelectItem value="GBP">GBP £</SelectItem>
                  </SelectContent>
                </Select>
                <Input id="product-price" type="number" min="0" step="0.01" defaultValue="29.00" />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="product-discount">Discount / strike-through price</Label>
              <Switch id="product-discount" checked={discount} onCheckedChange={setDiscount} />
            </div>
            {discount && <Input type="number" defaultValue="49.00" aria-label="Original price" />}
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="product-pwyw">Pay what you want</Label>
              <Switch id="product-pwyw" checked={payWhatYouWant} onCheckedChange={setPayWhatYouWant} />
            </div>
            <Card className="py-3">
              <CardContent className="flex items-center gap-3 px-4 text-sm">
                <FileArchive className="size-5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">Creator_Notion_OS_v2.zip <span className="text-muted-foreground">(14.2 MB)</span></span>
                <CircleCheck className="size-5 shrink-0 text-primary" />
              </CardContent>
            </Card>
          </div>
        </div>
        <Button type="submit" size="lg" className="lg:self-start lg:px-10">{published ? "Product published" : "Publish Product"}</Button>
        {published && <p role="status" className="text-center text-sm text-muted-foreground">Product published in this demo.</p>}
      </form>
    </div>
  )
}

/** The public storefront a buyer lands on: store header and product list. */
function Storefront({ store, products, categories, onBack, onOpen }: { store: StoreInfo; products: StoreProduct[]; categories: string[]; onBack: () => void; onOpen: (product: StoreProduct) => void }) {
  const [filter, setFilter] = useState("All")
  const visible = products.filter((product) => filter === "All" || product.category === filter)
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back"><ArrowLeft /></Button>
        <Badge variant="outline" className="gap-2 py-1 pl-1 pr-3">
          <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">{store.sellerName}</span>
          {store.url}
        </Badge>
        <Button variant="ghost" size="icon" aria-label="Share"><Share2 /></Button>
      </div>
      <Card className="py-0">
        <CardContent className="flex items-center gap-4 p-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-full bg-primary text-2xl font-semibold text-primary-foreground">{store.sellerName}</span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="truncate text-xl font-semibold">{store.storeName}</h2>
              {store.verified && <BadgeCheck className="size-5 shrink-0 text-primary" aria-label="Verified" />}
            </div>
            <p className="text-sm text-muted-foreground">{store.bio}</p>
          </div>
        </CardContent>
      </Card>
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter products">
        {categories.map((item) => (
          <Button key={item} size="sm" className="shrink-0" variant={filter === item ? "default" : "outline"} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {visible.map((product) => (
          <Card key={product.id} {...interactiveCard(() => onOpen(product))}>
            <CardContent className="flex items-center gap-3 p-3">
              <img src={product.image} alt="" className="size-16 shrink-0 rounded-md object-cover" />
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-medium">{product.title}</h3>
                <p className="font-semibold">{money(product.price)}</p>
              </div>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

/** The public product page a buyer sees. */
function ProductDetail({ product, store, onBack, onBuy }: { product: StoreProduct; store: StoreInfo; onBack: () => void; onBuy: () => void }) {
  const off = product.compareAt ? Math.round((1 - product.price / product.compareAt) * 100) : 0
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back"><ArrowLeft /></Button>
        <Badge variant="outline">{store.url}</Badge>
        <Button variant="ghost" size="sm"><Share2 /> Share</Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-5 lg:items-start">
        <div className="flex flex-col gap-4 lg:col-span-3">
          <img src={product.image} alt="" className="aspect-video w-full rounded-xl object-cover" />
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-semibold">{product.title}</h2>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">By {store.sellerName}</span>
              <div className="flex items-center gap-2">
                <span className="text-lg font-semibold">{money(product.price)}</span>
                {product.compareAt && <s className="text-sm text-muted-foreground">{money(product.compareAt)}</s>}
                {off > 0 && <Badge variant="secondary">{off}% OFF</Badge>}
              </div>
            </div>
          </div>
          <Card className="gap-4">
            <CardHeader><CardTitle>What&apos;s Included</CardTitle></CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-3 text-sm">
                {product.included.map((item) => (
                  <li key={item} className="flex items-center gap-3"><CircleCheck className="size-5 shrink-0 text-primary" />{item}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
        <Card className="gap-4 lg:col-span-2 lg:sticky lg:top-4">
          <CardHeader><CardTitle>Checkout</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Input type="email" placeholder="you@example.com" aria-label="Email" />
            <Button size="lg" onClick={onBuy}>Buy Now - {money(product.price)}</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}

/** Seller's view of a completed order: earnings, delivery and buyer. */
function OrderDetail({ product, order, onBack, onWallet }: { product: StoreProduct; order: StoreOrder; onBack: () => void; onWallet: () => void }) {
  const date = `${new Date(order.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} • ${new Date(order.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft /> Order #{order.id}</Button>
        <Badge className="border-primary/30 bg-primary/10 text-primary">Paid</Badge>
      </div>
      <Card>
        <CardContent className="flex flex-col items-center gap-1 py-6 text-center">
          <p className="text-sm text-muted-foreground">Net Earnings</p>
          <p className="text-4xl font-bold tabular-nums">{money(netOf(order.amount, order.feeRate))}</p>
          <p className="text-sm"><span className="text-primary">{money(order.amount)} sale</span> <span className="text-muted-foreground">• {money(feeOf(order.amount, order.feeRate))} fee</span></p>
        </CardContent>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Card className="gap-3">
          <CardHeader><CardTitle>Product Sold</CardTitle></CardHeader>
          <CardContent className="flex items-center gap-4">
            <img src={product.image} alt="" className="size-16 shrink-0 rounded-md object-cover" />
            <div className="min-w-0">
              <p className="font-medium">{product.title}</p>
              <p className="text-sm text-muted-foreground">{product.type} • Auto-delivered</p>
              <Badge className="mt-1 border-primary/30 bg-primary/10 text-primary">Delivered</Badge>
            </div>
          </CardContent>
        </Card>
        <Card className="gap-3">
          <CardHeader><CardTitle>Customer Details</CardTitle></CardHeader>
          <CardContent className="flex flex-col divide-y divide-border text-sm">
            <DetailRow label="Buyer" value={order.buyerName} />
            <DetailRow label="Email" value={order.buyerEmail} />
            <DetailRow label="Date" value={date} />
            <DetailRow label="Payout" value={<span className="text-primary">Added to Wallet</span>} />
          </CardContent>
        </Card>
      </div>
      <div className="flex gap-3">
        <Button variant="outline" size="lg" className="flex-1"><Send /> Resend File</Button>
        <Button size="lg" className="flex-1" onClick={onWallet}><Wallet /> View Wallet</Button>
      </div>
    </div>
  )
}

/** Buyer's confirmation after checkout: delivery and receipt. */
function CheckoutSuccess({ product, store, order, onBack }: { product: StoreProduct; store: StoreInfo; order: StoreOrder; onBack: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex items-center justify-center">
        <Badge variant="outline" className="gap-2 py-1 pl-1 pr-3">
          <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">{store.sellerName}</span>
          {store.url}
        </Badge>
      </div>
      <div className="flex flex-col items-center gap-2 py-2 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-primary"><Check className="size-8 text-primary-foreground" /></span>
        <h2 className="text-2xl font-semibold">Payment Successful!</h2>
        <p className="text-sm text-muted-foreground">Receipt &amp; link sent to {order.buyerEmail}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Card className="gap-3">
          <CardHeader><CardTitle>Instant Delivery</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <FileText className="size-8 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <p className="font-medium">{product.title}</p>
                <p className="truncate text-sm text-muted-foreground">{fileLabel(product.title)} • 14.2 MB</p>
              </div>
            </div>
            <Button size="lg"><Download /> Download File</Button>
          </CardContent>
        </Card>
        <Card className="gap-3">
          <CardHeader><CardTitle>Order Summary</CardTitle></CardHeader>
          <CardContent className="flex flex-col divide-y divide-border text-sm">
            <DetailRow label="Order ID" value={`#${order.id}`} />
            <DetailRow label="Amount Paid" value={money(product.price)} />
            <DetailRow label="Payment Method" value={order.paymentMethod} />
            <DetailRow label="Access" value={order.access} />
          </CardContent>
        </Card>
      </div>
      <Button variant="outline" size="lg" className="lg:mx-auto lg:w-64" onClick={onBack}>Back to Store</Button>
    </div>
  )
}

/** All orders for the store. */
function OrdersList({ orders, products, onBack, onOpen }: { orders: StoreOrder[]; products: StoreProduct[]; onBack: () => void; onOpen: (order: StoreOrder) => void }) {
  const titleOf = (id: string) => products.find((product) => product.id === id)?.title ?? "Product"
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back"><ArrowLeft /></Button>
        <h2 className="text-lg font-semibold">Orders</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {orders.map((order) => (
          <Card key={order.id} {...interactiveCard(() => onOpen(order))}>
            <CardContent className="flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{titleOf(order.productId)}</p>
                <p className="truncate text-sm text-muted-foreground">#{order.id} • {order.buyerName}</p>
                <p className="text-xs text-muted-foreground">{fmtDate(order.createdAt)}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="font-semibold tabular-nums">{money(order.amount)}</span>
                <Badge className={order.status === "Paid" ? "border-primary/30 bg-primary/10 text-primary" : "border-border bg-muted text-muted-foreground"}>{order.status}</Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

/** Buyers and subscribers of the store. */
function CustomersList({ customers, stats, onBack }: { customers: StoreCustomer[]; stats: StoreCustomerStats; onBack: () => void }) {
  const [query, setQuery] = useState("")
  const visible = customers.filter((customer) => `${customer.name} ${customer.email}`.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back"><ArrowLeft /></Button>
        <h2 className="text-lg font-semibold">Customers &amp; Subscribers</h2>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input className="pl-9" placeholder="Search buyers or subscribers..." value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search customers" />
      </div>
      <Card className="py-0">
        <CardContent className="grid grid-cols-2 divide-x divide-border px-0 py-4 text-center">
          <div><p className="text-2xl font-bold tabular-nums">{stats.totalBuyers}</p><p className="text-sm text-muted-foreground">Total Buyers</p></div>
          <div><p className="text-2xl font-bold tabular-nums">{stats.activeSubscribers}</p><p className="text-sm text-muted-foreground">Active Subscribers</p></div>
        </CardContent>
      </Card>
      {visible.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {visible.map((customer) => (
            <Card key={customer.id} className="py-0">
              <CardContent className="flex items-center gap-3 p-3">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{initials(customer.name)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-medium">{customer.name}</p>
                    <Badge className={customer.type === "Subscriber" ? "border-primary/30 bg-primary/10 text-primary" : "border-border bg-muted text-muted-foreground"}>{customer.type}</Badge>
                  </div>
                  <p className="truncate text-sm text-muted-foreground">{customer.email}</p>
                  <p className="text-sm text-muted-foreground">{money(customer.spent)} spent • {customer.orders} order{customer.orders === 1 ? "" : "s"}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card><CardContent className="px-4 py-8 text-center text-sm text-muted-foreground">No customers match your search.</CardContent></Card>
      )}
    </div>
  )
}

/** Wallet balance and payout history. */
function PayoutsWallet({ wallet, payouts, onBack, onBank }: { wallet: StoreWallet; payouts: StorePayout[]; onBack: () => void; onBank: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back"><ArrowLeft /></Button>
        <h2 className="text-lg font-semibold">Payouts &amp; Wallet</h2>
      </div>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-4">
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-6 text-center">
              <p className="text-sm text-muted-foreground">Available to Withdraw</p>
              <p className="text-4xl font-bold tabular-nums">{money(wallet.available)}</p>
              <p className="flex items-center gap-1 text-sm"><span className="text-primary">{money(wallet.pending)}</span> <span className="text-muted-foreground">pending settlement</span> <Clock className="size-4 text-muted-foreground" /></p>
              <Button size="lg" className="mt-2 w-full" onClick={onBank}>Withdraw Funds</Button>
            </CardContent>
          </Card>
          <Button variant="outline" size="lg" onClick={onBank}><Landmark /> Bank account &amp; withdrawals</Button>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-lg font-semibold">Payout History</h3>
          {payouts.map((payout) => (
            <Card key={payout.id} className="py-0">
              <CardContent className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="font-medium">{fmtDate(payout.date)}</p>
                  <p className="truncate text-sm text-muted-foreground">{payout.bankLabel}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="font-semibold tabular-nums">{money(payout.amount)}</span>
                  <Badge className="gap-1 border-primary/30 bg-primary/10 text-primary"><Check className="size-3" />{payout.status}</Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Bank account and auto-payout settings. */
function BankWithdrawals({ bank, onBack }: { bank: StoreBankAccount; onBack: () => void }) {
  const [autoPayout, setAutoPayout] = useState(bank.autoPayoutWeekly)
  const [saved, setSaved] = useState(false)
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back"><ArrowLeft /></Button>
        <h2 className="text-lg font-semibold">Bank Account &amp; Withdrawals</h2>
      </div>
      <Card className="py-0">
        <CardContent className="flex items-center gap-3 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary"><Landmark className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate font-semibold">{bank.bankName} ••• {bank.last4}</p>
              {bank.verified && <Badge className="border-primary/30 bg-primary/10 text-primary">Verified</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">{bank.currency}{bank.isDefault ? " • Verified & Default" : ""}</p>
          </div>
        </CardContent>
      </Card>
      <form onSubmit={(event) => { event.preventDefault(); setSaved(true) }} className="flex flex-col gap-4">
        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <Card className="py-4">
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="bank-holder">Account Holder Name</Label>
                <Input id="bank-holder" defaultValue={bank.accountHolder} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="bank-routing">Routing / Sort Code</Label>
                <Input id="bank-routing" defaultValue={bank.routing} inputMode="numeric" />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="bank-account">Account Number</Label>
                <Input id="bank-account" defaultValue={`•••• •••• ${bank.last4}`} />
              </div>
            </CardContent>
          </Card>
          <Card className="py-0">
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <Label htmlFor="bank-auto" className="font-normal">Auto-payout every Monday</Label>
              <Switch id="bank-auto" checked={autoPayout} onCheckedChange={setAutoPayout} />
            </CardContent>
          </Card>
        </div>
        <Button type="submit" size="lg" className="lg:self-start lg:px-10">{saved ? "Saved" : "Save Withdrawal Settings"}</Button>
        {saved && <p role="status" className="text-center text-sm text-muted-foreground">Settings saved in this demo.</p>}
      </form>
    </div>
  )
}

type StoreScreen = "list" | "detail" | "types" | "builder" | "preview" | "order" | "success" | "orders" | "customers" | "payouts" | "bank" | "storefront"

/** Store home and Products share one flow: list, product page, add product, preview, order, success. */
function StoreFlow({ initialScreen = "list" }: { initialScreen?: StoreScreen }) {
  const { store, products, categories, orders, latestOrder, stats, customers, customerStats, wallet, payouts, bank } = useStoreData()
  const [screen, setScreen] = useState<StoreScreen>(initialScreen)
  const [product, setProduct] = useState<StoreProduct>(products[0])
  const [order, setOrder] = useState<StoreOrder>(latestOrder)
  const [chosenType, setChosenType] = useState("Digital Product")
  const [draftTitle, setDraftTitle] = useState(products[0].title)
  const [detailBack, setDetailBack] = useState<StoreScreen>("list")
  const orderProduct = products.find((item) => item.id === order.productId) ?? products[0]
  const openOrder = (next: StoreOrder) => { setOrder(next); setScreen("order") }
  const openDetail = (item: StoreProduct, from: StoreScreen) => { setProduct(item); setDetailBack(from); setScreen("detail") }

  return (
    <div className="mx-auto mt-5 w-full max-w-6xl min-w-0">
      {screen === "list" && <StoreDashboard store={store} products={products} categories={categories} stats={stats} order={latestOrder} orderProduct={products.find((item) => item.id === latestOrder.productId) ?? products[0]} onAdd={() => setScreen("types")} onOpen={(item) => openDetail(item, "list")} onPreviewStore={() => setScreen("storefront")} onOpenOrder={() => openOrder(latestOrder)} onOpenOrders={() => setScreen("orders")} onOpenCustomers={() => setScreen("customers")} onOpenPayouts={() => setScreen("payouts")} />}
      {screen === "storefront" && <Storefront store={store} products={products} categories={categories} onBack={() => setScreen("list")} onOpen={(item) => openDetail(item, "storefront")} />}
      {screen === "detail" && <ProductDetail product={product} store={store} onBack={() => setScreen(detailBack)} onBuy={() => setScreen("success")} />}
      {screen === "types" && <ProductTypes onClose={() => setScreen("list")} onPick={(type) => { setChosenType(type); setScreen("builder") }} />}
      {screen === "builder" && <ProductBuilder productType={chosenType} title={draftTitle} onTitleChange={setDraftTitle} onBack={() => setScreen("types")} onPreview={() => setScreen("preview")} />}
      {screen === "preview" && <ProductDetail product={{ ...products[0], title: draftTitle }} store={store} onBack={() => setScreen("builder")} onBuy={() => setScreen("success")} />}
      {screen === "orders" && <OrdersList orders={orders} products={products} onBack={() => setScreen("list")} onOpen={openOrder} />}
      {screen === "order" && <OrderDetail product={orderProduct} order={order} onBack={() => setScreen("orders")} onWallet={() => setScreen("payouts")} />}
      {screen === "success" && <CheckoutSuccess product={product} store={store} order={latestOrder} onBack={() => setScreen("list")} />}
      {screen === "customers" && <CustomersList customers={customers} stats={customerStats} onBack={() => setScreen("list")} />}
      {screen === "payouts" && <PayoutsWallet wallet={wallet} payouts={payouts} onBack={() => setScreen("list")} onBank={() => setScreen("bank")} />}
      {screen === "bank" && <BankWithdrawals bank={bank} onBack={() => setScreen("payouts")} />}
    </div>
  )
}

export function ProductsSection() {
  return <StoreFlow />
}

export function StorefrontSection() {
  return <StoreFlow initialScreen="storefront" />
}

export function CreateProductSection() {
  return <StoreFlow initialScreen="types" />
}

export function OrdersSection() {
  return <StoreFlow initialScreen="orders" />
}

export function StoreCustomersSection() {
  return <StoreFlow initialScreen="customers" />
}

export function PayoutsSection() {
  return <StoreFlow initialScreen="payouts" />
}

export function BankSection() {
  return <StoreFlow initialScreen="bank" />
}
