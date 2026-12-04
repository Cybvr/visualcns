"use client"

import { useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Check, ChevronRight, CircleCheck, Copy, Download, FileArchive, FileText, ImagePlus, Play, Plus, Search, Send, Share2, Store, Ticket, UserRound, Wallet, X } from "lucide-react"

import { CompanyDocuments } from "@/components/company/company-documents"
import { useCompanyPage } from "@/components/company/company-page-context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

type Product = {
  id: string
  title: string
  category: string
  type: string
  status: "Published" | "Draft"
  price: number
  compareAt?: number
  sales: number
  image: string
  included: string[]
}

const PRODUCTS: Product[] = [
  { id: "growth-playbook", title: "Creator Growth Playbook", category: "Digital", type: "Digital Product", status: "Published", price: 29, compareAt: 49, sales: 96, image: "/placeholder.svg", included: ["90-page growth playbook (PDF)", "12 plug-and-play content workflows", "Lifetime updates & instant download"] },
  { id: "ui-masterclass", title: "UI Design Masterclass", category: "Courses", type: "Online Course", status: "Published", price: 79, sales: 18, image: "/placeholder.svg", included: ["40+ video lessons", "Figma project files", "Certificate of completion"] },
  { id: "brand-audit", title: "1-on-1 Brand Audit", category: "Services", type: "Coaching", status: "Published", price: 120, sales: 12, image: "/placeholder.svg", included: ["60 minute video call", "Written audit report", "Follow-up action plan"] },
  { id: "notion-os", title: "Creator Notion OS", category: "Digital", type: "Digital Product", status: "Draft", price: 29, compareAt: 49, sales: 58, image: "/placeholder.svg", included: ["Complete Notion dashboard template", "Content calendar & CRM", "Lifetime updates & instant download"] },
]

const CATEGORIES = ["All", "Digital", "Courses", "Tickets", "Services", "Memberships"]

const TYPES = [
  { name: "Digital Product", detail: "Ebooks, templates, presets & ZIP files", icon: FileText },
  { name: "Online Course", detail: "Video lessons, modules & drip content", icon: Play },
  { name: "Event / Ticket", detail: "Workshops, webinars & live passes", icon: Ticket },
  { name: "Coaching / Service", detail: "1-on-1 calls, audits & custom services", icon: UserRound },
  { name: "Membership", detail: "Recurring monthly or annual access", icon: Store },
]

const STORE_URL = "store.app/j"
const ORDER_ID = "ORD-8492"
const BUYER = "Alex Rivera"
const BUYER_EMAIL = "you@example.com"
const FEE_RATE = 0.05

const money = (value: number) => `$${value.toFixed(2)}`
const feeOf = (price: number) => +(price * FEE_RATE).toFixed(2)
const netOf = (price: number) => +(price - feeOf(price)).toFixed(2)
const fileLabel = (title: string) => `${title.replace(/\s+/g, "_")}_v2.zip`

export function InvoicesSection() {
  const { invoices, sectionHref } = useCompanyPage()
  const router = useRouter()

  return (
    <section className="mt-5">
      <CompanyDocuments invoices={invoices} contracts={[]} documents={[]} heading="Invoices" emptyTitle="No invoices yet" emptyDescription="Invoices for this company will appear here." onSelect={(kind, id) => router.push(sectionHref("documents", { doc: `${kind}:${id}` }))} />
    </section>
  )
}

function StoreLink({ onPreview }: { onPreview: () => void }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard?.writeText(`https://${STORE_URL}`).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }).catch(() => {})
  }
  return (
    <Card className="py-3">
      <CardContent className="flex items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 flex-col">
          <span className="text-xs uppercase tracking-wide text-muted-foreground">Your store</span>
          <span className="truncate text-sm font-medium">{STORE_URL}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" onClick={copy} aria-label="Copy store link">{copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}</Button>
          <Button variant="ghost" size="sm" onClick={onPreview}>Preview</Button>
        </div>
      </CardContent>
    </Card>
  )
}

function StoreStats() {
  const totalSales = PRODUCTS.reduce((sum, product) => sum + product.sales, 0)
  const revenue = PRODUCTS.reduce((sum, product) => sum + product.price * product.sales, 0)
  const tiles = [
    { label: "Products", value: String(PRODUCTS.length) },
    { label: "Total Sales", value: totalSales.toLocaleString() },
    { label: "Revenue", value: `$${revenue.toLocaleString()}`, accent: true },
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

function ProductCard({ product, onOpen }: { product: Product; onOpen: () => void }) {
  const [copied, setCopied] = useState(false)
  const copyLink = () => {
    navigator.clipboard?.writeText(`https://${STORE_URL}/${product.id}`).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }).catch(() => {})
  }
  const published = product.status === "Published"
  return (
    <Card className="py-0">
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
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={copyLink}>{copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy Link"}</Button>
          <Button variant="outline" size="sm" className="flex-1" onClick={onOpen}>Preview</Button>
        </div>
      </CardContent>
    </Card>
  )
}

function RecentOrder({ product, onOpen }: { product: Product; onOpen: () => void }) {
  return (
    <Card className="cursor-pointer py-0 transition-colors hover:bg-accent/40" onClick={onOpen}>
      <CardContent className="flex items-center justify-between gap-3 p-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">Latest order · #{ORDER_ID}</p>
          <p className="truncate text-sm text-muted-foreground">{product.title} • {BUYER}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="font-semibold tabular-nums text-primary">+{money(netOf(product.price))}</span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </div>
      </CardContent>
    </Card>
  )
}

function StoreDashboard({ onAdd, onOpen, onPreviewStore, onOpenOrder, orderProduct }: { onAdd: () => void; onOpen: (product: Product) => void; onPreviewStore: () => void; onOpenOrder: () => void; orderProduct: Product }) {
  const [filter, setFilter] = useState("All")
  const [query, setQuery] = useState("")
  const products = PRODUCTS.filter((product) =>
    (filter === "All" || product.category === filter) &&
    product.title.toLowerCase().includes(query.trim().toLowerCase())
  )
  return (
    <div className="relative flex flex-col gap-4 pb-16">
      <StoreLink onPreview={onPreviewStore} />
      <StoreStats />
      <RecentOrder product={orderProduct} onOpen={onOpenOrder} />
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input className="pl-9" placeholder="Search products..." value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search products" />
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter products">
        {CATEGORIES.map((item) => (
          <Button key={item} size="sm" className="shrink-0" variant={filter === item ? "default" : "outline"} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</Button>
        ))}
      </div>
      {products.length ? (
        <div className="flex flex-col gap-3">
          {products.map((product) => <ProductCard key={product.id} product={product} onOpen={() => onOpen(product)} />)}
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
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Choose what you&apos;re selling</p>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close"><X /></Button>
      </div>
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
  )
}

function ProductBuilder({ productType, title, onTitleChange, onBack, onPreview }: { productType: string; title: string; onTitleChange: (title: string) => void; onBack: () => void; onPreview: () => void }) {
  const [description, setDescription] = useState("All-in-one Notion workspace for digital creators and solo founders.")
  const [discount, setDiscount] = useState(true)
  const [payWhatYouWant, setPayWhatYouWant] = useState(false)
  const [published, setPublished] = useState(false)
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft /> Back</Button>
        <h3 className="text-sm font-medium">New {productType}</h3>
        <Button variant="ghost" size="sm" onClick={onPreview}>Preview</Button>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); setPublished(true) }} className="flex flex-col gap-5">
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
        <Button type="submit" size="lg">{published ? "Product published" : "Publish Product"}</Button>
        {published && <p role="status" className="text-center text-sm text-muted-foreground">Product published in this demo.</p>}
      </form>
    </div>
  )
}

/** The public product page a buyer sees. */
function ProductDetail({ product, onBack, onBuy }: { product: Product; onBack: () => void; onBuy: () => void }) {
  const off = product.compareAt ? Math.round((1 - product.price / product.compareAt) * 100) : 0
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back"><ArrowLeft /></Button>
        <Badge variant="outline">{STORE_URL}</Badge>
        <Button variant="ghost" size="sm"><Share2 /> Share</Button>
      </div>
      <img src={product.image} alt="" className="aspect-video w-full rounded-xl object-cover" />
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-semibold">{product.title}</h2>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">By J</span>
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
      <Card className="gap-4">
        <CardHeader><CardTitle>Checkout</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Input type="email" placeholder="you@example.com" aria-label="Email" />
          <Button size="lg" onClick={onBuy}>Buy Now - {money(product.price)}</Button>
        </CardContent>
      </Card>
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
function OrderDetail({ product, onBack, onWallet }: { product: Product; onBack: () => void; onWallet: () => void }) {
  const now = new Date()
  const date = `${now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} • ${now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft /> Order #{ORDER_ID}</Button>
        <Badge className="border-primary/30 bg-primary/10 text-primary">Paid</Badge>
      </div>
      <Card>
        <CardContent className="flex flex-col items-center gap-1 py-6 text-center">
          <p className="text-sm text-muted-foreground">Net Earnings</p>
          <p className="text-4xl font-bold tabular-nums">{money(netOf(product.price))}</p>
          <p className="text-sm"><span className="text-primary">{money(product.price)} sale</span> <span className="text-muted-foreground">• {money(feeOf(product.price))} fee</span></p>
        </CardContent>
      </Card>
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
          <DetailRow label="Buyer" value={BUYER} />
          <DetailRow label="Email" value={BUYER_EMAIL} />
          <DetailRow label="Date" value={date} />
          <DetailRow label="Payout" value={<span className="text-primary">Added to Wallet</span>} />
        </CardContent>
      </Card>
      <div className="flex gap-3">
        <Button variant="outline" size="lg" className="flex-1"><Send /> Resend File</Button>
        <Button size="lg" className="flex-1" onClick={onWallet}><Wallet /> View Wallet</Button>
      </div>
    </div>
  )
}

/** Buyer's confirmation after checkout: delivery and receipt. */
function CheckoutSuccess({ product, onBack }: { product: Product; onBack: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-center">
        <Badge variant="outline" className="gap-2 py-1 pl-1 pr-3">
          <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">J</span>
          {STORE_URL}
        </Badge>
      </div>
      <div className="flex flex-col items-center gap-2 py-2 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-primary"><Check className="size-8 text-primary-foreground" /></span>
        <h2 className="text-2xl font-semibold">Payment Successful!</h2>
        <p className="text-sm text-muted-foreground">Receipt &amp; link sent to {BUYER_EMAIL}</p>
      </div>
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
          <DetailRow label="Order ID" value={`#${ORDER_ID}`} />
          <DetailRow label="Amount Paid" value={money(product.price)} />
          <DetailRow label="Payment Method" value="Card ••• 4242" />
          <DetailRow label="Access" value="Lifetime Updates" />
        </CardContent>
      </Card>
      <Button variant="outline" size="lg" onClick={onBack}>Back to Store</Button>
    </div>
  )
}

/** Store home and Products share one flow: list, product page, add product, preview. */
function StoreFlow() {
  const router = useRouter()
  const { sectionHref } = useCompanyPage()
  const [screen, setScreen] = useState<"list" | "detail" | "types" | "builder" | "preview" | "order" | "success">("list")
  const [product, setProduct] = useState<Product>(PRODUCTS[0])
  const [chosenType, setChosenType] = useState("Digital Product")
  const [draftTitle, setDraftTitle] = useState("Creator Notion OS")
  const orderProduct = PRODUCTS.find((item) => item.id === "notion-os") ?? PRODUCTS[0]

  return (
    <div className="mt-5 min-w-0">
      {screen === "list" && <StoreDashboard onAdd={() => setScreen("types")} onOpen={(item) => { setProduct(item); setScreen("detail") }} onPreviewStore={() => { setProduct(PRODUCTS[0]); setScreen("detail") }} onOpenOrder={() => setScreen("order")} orderProduct={orderProduct} />}
      {screen === "detail" && <ProductDetail product={product} onBack={() => setScreen("list")} onBuy={() => setScreen("success")} />}
      {screen === "types" && <ProductTypes onClose={() => setScreen("list")} onPick={(type) => { setChosenType(type); setScreen("builder") }} />}
      {screen === "builder" && <ProductBuilder productType={chosenType} title={draftTitle} onTitleChange={setDraftTitle} onBack={() => setScreen("types")} onPreview={() => setScreen("preview")} />}
      {screen === "preview" && <ProductDetail product={{ ...PRODUCTS[0], title: draftTitle }} onBack={() => setScreen("builder")} onBuy={() => setScreen("success")} />}
      {screen === "order" && <OrderDetail product={orderProduct} onBack={() => setScreen("list")} onWallet={() => router.push(sectionHref("billings"))} />}
      {screen === "success" && <CheckoutSuccess product={product} onBack={() => setScreen("list")} />}
    </div>
  )
}

export function ProductsSection() {
  return <StoreFlow />
}
