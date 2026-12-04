"use client"

import { useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, BadgeCheck, Check, ChevronRight, CircleCheck, Clock, Copy, Download, FileArchive, FileText, ImagePlus, Landmark, Play, Plus, Receipt, Search, Send, Share2, Store, Ticket, UserRound, Users, Wallet, X } from "lucide-react"

import { CompanyDocuments } from "@/components/company/company-documents"
import { useCompanyPage } from "@/components/company/company-page-context"
import { CollectionView, type CollectionColumn } from "@/components/dashboard/collection-view"
import { fileLabel, feeOf, initials, money, netOf, useStoreData, type StoreBankAccount, type StoreCustomer, type StoreInfo, type StoreOrder, type StorePayout, type StoreProduct, type StoreWallet } from "@/lib/store"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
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

function StoreDashboard({ store, products, categories, onAdd, onOpen }: {
  store: StoreInfo
  products: StoreProduct[]
  categories: string[]
  onAdd: () => void
  onOpen: (product: StoreProduct) => void
}) {
  const [filter, setFilter] = useState("All")
  const visible = products.filter((product) => filter === "All" || product.category === filter)
  const filters = (
    <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Filter products">
      {categories.map((item) => (
        <Button key={item} size="sm" className="shrink-0 rounded-full" variant={filter === item ? "default" : "outline"} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</Button>
      ))}
    </div>
  )
  const copyLink = (product: StoreProduct) => void navigator.clipboard?.writeText(`https://${store.url}/${product.id}`)
  return (
    <CollectionView
      items={visible}
      getKey={(product) => product.id}
      searchFields={(product) => [product.title, product.type, product.category, product.status]}
      searchPlaceholder="Search products"
      viewKey="store-products"
      initialView="list"
      filters={filters}
      createAction={{ label: "New product", onClick: onAdd }}
      sorts={[
        { value: "name", label: "Name", get: (product) => product.title.toLowerCase(), ascLabel: "A-Z", descLabel: "Z-A" },
        { value: "price", label: "Price", get: (product) => product.price, ascLabel: "Lowest", descLabel: "Highest" },
        { value: "sales", label: "Sales", get: (product) => product.sales, ascLabel: "Fewest", descLabel: "Most" },
      ]}
      defaultSort="name"
      defaultDirection="asc"
      empty={{ icon: Store, title: "No products yet", description: "Add your first product to start selling.", action: <Button onClick={onAdd}><Plus /> New product</Button> }}
      gridItem={(product) => <ProductCard product={product} store={store} onOpen={() => onOpen(product)} />}
      card={(product) => ({
        title: product.title,
        imageUrl: product.image,
        imageAlt: "",
        icon: <Store className="size-4 text-muted-foreground" aria-hidden="true" />,
        onClick: () => onOpen(product),
        ariaLabel: `Open ${product.title}`,
      })}
      row={(product) => ({ subtitle: `${product.type} • $${product.price}` })}
      itemActions={(product) => ({
        noun: "product",
        name: product.title,
        onOpen: () => onOpen(product),
        extra: <DropdownMenuItem onSelect={() => copyLink(product)}>Copy link</DropdownMenuItem>,
      })}
      columns={[
        { header: "Product", cell: (product) => <NameCell icon={<img src={product.image} alt="" className="size-8 rounded-md object-cover" />} name={product.title} /> },
        { header: "Type", cell: (product) => <span className="text-muted-foreground">{product.type}</span> },
        { header: "Price", align: "right", cell: (product) => <span className="font-semibold tabular-nums">${product.price}</span> },
        { header: "Sales", align: "right", cell: (product) => <span className="tabular-nums">{product.sales}</span> },
        { header: "Status", cell: (product) => <StatusBadge status={product.status} ok={product.status === "Published"} /> },
      ] satisfies CollectionColumn<StoreProduct>[]}
    />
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

/** First table column: icon and name side by side. */
function NameCell({ icon, name }: { icon: ReactNode; name: string }) {
  return <span className="flex items-center gap-3">{icon}<span className="truncate">{name}</span></span>
}

/** All orders for the store. */
function StatusBadge({ status, ok }: { status: string; ok: boolean }) {
  return <Badge className={ok ? "border-primary/30 bg-primary/10 text-primary" : "border-border bg-muted text-muted-foreground"}>{status}</Badge>
}

function OrdersList({ orders, products, onOpen, onDelete }: { orders: StoreOrder[]; products: StoreProduct[]; onOpen: (order: StoreOrder) => void; onDelete: (id: string) => void }) {
  const titleOf = (id: string) => products.find((product) => product.id === id)?.title ?? "Product"
  return (
    <CollectionView
      items={orders}
      getKey={(order) => order.id}
      searchFields={(order) => [titleOf(order.productId), order.id, order.buyerName, order.buyerEmail, order.status]}
      searchPlaceholder="Search orders"
      viewKey="store-orders"
      fixedView="list"
      itemActions={(order) => ({
        noun: "order",
        name: `#${order.id}`,
        onOpen: () => onOpen(order),
        extra: <DropdownMenuItem onSelect={() => void navigator.clipboard?.writeText(order.id)}>Copy order ID</DropdownMenuItem>,
        onDelete: () => onDelete(order.id),
        deleteMessage: `Order #${order.id} will be removed from your orders.`,
      })}
      empty={{ icon: Receipt, title: "No orders yet", description: "Orders appear here when someone buys from your store." }}
      card={(order) => ({
        title: titleOf(order.productId),
        icon: <Receipt className="size-4 text-muted-foreground" aria-hidden="true" />,
        placeholder: <Receipt className="size-8 text-muted-foreground/60" aria-hidden="true" />,
        onClick: () => onOpen(order),
        ariaLabel: `Open order ${order.id}`,
      })}
      row={(order) => ({ subtitle: `#${order.id} • ${order.buyerName}` })}
      columns={[
        { header: "Product", cell: (order) => <NameCell icon={<Receipt className="size-4 text-muted-foreground" aria-hidden="true" />} name={titleOf(order.productId)} /> },
        { header: "Order", cell: (order) => <span className="text-muted-foreground tabular-nums">#{order.id}</span> },
        { header: "Buyer", cell: (order) => order.buyerName },
        { header: "Date", cell: (order) => <span className="text-muted-foreground">{fmtDate(order.createdAt)}</span> },
        { header: "Amount", align: "right", cell: (order) => <span className="font-semibold tabular-nums">{money(order.amount)}</span> },
        { header: "Status", cell: (order) => <StatusBadge status={order.status} ok={order.status === "Paid"} /> },
      ] satisfies CollectionColumn<StoreOrder>[]}
    />
  )
}

/** Buyers and subscribers of the store. */
function CustomersList({ customers, onDelete }: { customers: StoreCustomer[]; onDelete: (id: string) => void }) {
  return (
    <CollectionView
      items={customers}
      getKey={(customer) => customer.id}
      searchFields={(customer) => [customer.name, customer.email, customer.type]}
      searchPlaceholder="Search customers"
      viewKey="store-customers-list"
      fixedView="list"
      itemActions={(customer) => ({
        noun: "customer",
        name: customer.name,
        extra: <DropdownMenuItem onSelect={() => void navigator.clipboard?.writeText(customer.email)}>Copy email</DropdownMenuItem>,
        onDelete: () => onDelete(customer.id),
        deleteMessage: `${customer.name} will be removed from your customers.`,
      })}
      empty={{ icon: Users, title: "No customers yet", description: "Buyers and subscribers show up here after their first order." }}
      card={(customer) => ({
        title: customer.name,
        icon: <span className="grid size-6 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">{initials(customer.name)}</span>,
        placeholder: <Users className="size-8 text-muted-foreground/60" aria-hidden="true" />,
      })}
      row={(customer) => ({ subtitle: customer.email })}
      columns={[
        { header: "Name", cell: (customer) => <NameCell icon={<span className="grid size-7 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">{initials(customer.name)}</span>} name={customer.name} /> },
        { header: "Email", cell: (customer) => <span className="text-muted-foreground">{customer.email}</span> },
        { header: "Spent", align: "right", cell: (customer) => <span className="font-semibold tabular-nums">{money(customer.spent)}</span> },
        { header: "Orders", align: "right", cell: (customer) => <span className="tabular-nums">{customer.orders}</span> },
        { header: "Type", cell: (customer) => <StatusBadge status={customer.type} ok={customer.type === "Subscriber"} /> },
      ] satisfies CollectionColumn<StoreCustomer>[]}
    />
  )
}

/** Wallet balance and payout history. */
function PayoutsWallet({ wallet, payouts, onBank, onDelete }: { wallet: StoreWallet; payouts: StorePayout[]; onBank: () => void; onDelete: (id: string) => void }) {
  const summary = (
    <div className="mt-4 grid gap-4 sm:grid-cols-2 sm:items-start">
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
  )
  return (
    <CollectionView
      items={payouts}
      getKey={(payout) => payout.id}
      searchFields={(payout) => [fmtDate(payout.date), payout.bankLabel, payout.status]}
      searchPlaceholder="Search payouts"
      viewKey="store-payouts"
      fixedView="list"
      itemActions={(payout) => ({
        noun: "payout",
        name: `${money(payout.amount)} on ${fmtDate(payout.date)}`,
        extra: <DropdownMenuItem onSelect={() => void navigator.clipboard?.writeText(money(payout.amount))}>Copy amount</DropdownMenuItem>,
        onDelete: () => onDelete(payout.id),
        deleteMessage: "This payout will be removed from your history.",
      })}
      before={summary}
      empty={{ icon: Wallet, title: "No payouts yet", description: "Your withdrawals to the bank will be listed here." }}
      card={(payout) => ({
        title: fmtDate(payout.date),
        icon: <Wallet className="size-4 text-muted-foreground" aria-hidden="true" />,
        placeholder: <Wallet className="size-8 text-muted-foreground/60" aria-hidden="true" />,
      })}
      row={(payout) => ({ subtitle: payout.bankLabel })}
      columns={[
        { header: "Date", cell: (payout) => <NameCell icon={<Wallet className="size-4 text-muted-foreground" aria-hidden="true" />} name={fmtDate(payout.date)} /> },
        { header: "Bank", cell: (payout) => <span className="text-muted-foreground">{payout.bankLabel}</span> },
        { header: "Amount", align: "right", cell: (payout) => <span className="font-semibold tabular-nums">{money(payout.amount)}</span> },
        { header: "Status", cell: (payout) => <Badge className="gap-1 border-primary/30 bg-primary/10 text-primary"><Check className="size-3" />{payout.status}</Badge> },
      ] satisfies CollectionColumn<StorePayout>[]}
    />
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
  const data = useStoreData()
  const { store, products, categories, latestOrder, wallet, bank } = data
  const [orders, setOrders] = useState(data.orders)
  const [customers, setCustomers] = useState(data.customers)
  const [payouts, setPayouts] = useState(data.payouts)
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
      {screen === "list" && <StoreDashboard store={store} products={products} categories={categories} onAdd={() => setScreen("types")} onOpen={(item) => openDetail(item, "list")} />}
      {screen === "storefront" && <Storefront store={store} products={products} categories={categories} onBack={() => setScreen("list")} onOpen={(item) => openDetail(item, "storefront")} />}
      {screen === "detail" && <ProductDetail product={product} store={store} onBack={() => setScreen(detailBack)} onBuy={() => setScreen("success")} />}
      {screen === "types" && <ProductTypes onClose={() => setScreen("list")} onPick={(type) => { setChosenType(type); setScreen("builder") }} />}
      {screen === "builder" && <ProductBuilder productType={chosenType} title={draftTitle} onTitleChange={setDraftTitle} onBack={() => setScreen("types")} onPreview={() => setScreen("preview")} />}
      {screen === "preview" && <ProductDetail product={{ ...products[0], title: draftTitle }} store={store} onBack={() => setScreen("builder")} onBuy={() => setScreen("success")} />}
      {screen === "orders" && <OrdersList orders={orders} products={products} onOpen={openOrder} onDelete={(id) => setOrders((list) => list.filter((item) => item.id !== id))} />}
      {screen === "order" && <OrderDetail product={orderProduct} order={order} onBack={() => setScreen("orders")} onWallet={() => setScreen("payouts")} />}
      {screen === "success" && <CheckoutSuccess product={product} store={store} order={latestOrder} onBack={() => setScreen("list")} />}
      {screen === "customers" && <CustomersList customers={customers} onDelete={(id) => setCustomers((list) => list.filter((item) => item.id !== id))} />}
      {screen === "payouts" && <PayoutsWallet wallet={wallet} payouts={payouts} onBank={() => setScreen("bank")} onDelete={(id) => setPayouts((list) => list.filter((item) => item.id !== id))} />}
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
