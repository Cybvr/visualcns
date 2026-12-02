"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Check, ChevronRight, CircleCheck, Copy, FileArchive, FileText, ImagePlus, Play, Plus, Share2, Store, Ticket, UserRound, X } from "lucide-react"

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
  price: number
  compareAt?: number
  sales: number
  image: string
  included: string[]
}

const PRODUCTS: Product[] = [
  { id: "notion-os", title: "Creator Notion OS", category: "Digital", price: 29, compareAt: 49, sales: 34, image: "/placeholder.svg", included: ["Complete Notion dashboard template", "12 plug-and-play content workflows", "Lifetime updates & instant download"] },
  { id: "ui-masterclass", title: "UI Design Masterclass", category: "Courses", price: 79, sales: 18, image: "/placeholder.svg", included: ["40+ video lessons", "Figma project files", "Certificate of completion"] },
  { id: "brand-audit", title: "1-on-1 Brand Audit", category: "Services", price: 120, sales: 12, image: "/placeholder.svg", included: ["60 minute video call", "Written audit report", "Follow-up action plan"] },
]

const STATS = [
  { value: "$2,480", label: "Revenue" },
  { value: "64", label: "Sales" },
  { value: "4", label: "Products" },
]

const CATEGORIES = ["All", "Digital", "Courses", "Tickets"]

const TYPES = [
  { name: "Digital Product", detail: "Ebooks, templates, presets & ZIP files", icon: FileText },
  { name: "Online Course", detail: "Video lessons, modules & drip content", icon: Play },
  { name: "Event / Ticket", detail: "Workshops, webinars & live passes", icon: Ticket },
  { name: "Coaching / Service", detail: "1-on-1 calls, audits & custom services", icon: UserRound },
  { name: "Membership", detail: "Recurring monthly or annual access", icon: Store },
]

const STORE_URL = "store.app/j"

const money = (value: number) => `$${value.toFixed(2)}`

export function InvoicesSection() {
  const { invoices, sectionHref } = useCompanyPage()
  const router = useRouter()

  return (
    <section className="mt-5">
      <CompanyDocuments invoices={invoices} contracts={[]} documents={[]} heading="Invoices" emptyTitle="No invoices yet" emptyDescription="Invoices for this company will appear here." onSelect={(kind, id) => router.push(sectionHref("documents", { doc: `${kind}:${id}` }))} />
    </section>
  )
}

function StoreLink() {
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
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm">{STORE_URL}</span>
          <Button variant="ghost" size="icon-sm" onClick={copy} aria-label="Copy store link">
            {copied ? <Check /> : <Copy />}
          </Button>
        </div>
        <Button size="sm"><Share2 /> Share</Button>
      </CardContent>
    </Card>
  )
}

function StoreStats() {
  return (
    <Card className="py-4">
      <CardContent className="grid grid-cols-3 divide-x divide-border px-0 text-center">
        {STATS.map((stat) => (
          <div key={stat.label} className="min-w-0 px-2">
            <p className="text-xl font-semibold tabular-nums sm:text-2xl">{stat.value}</p>
            <p className="text-sm text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function ProductRow({ product, onOpen }: { product: Product; onOpen: () => void }) {
  return (
    <Card className="cursor-pointer py-3 transition-colors hover:bg-accent/40" onClick={onOpen}>
      <CardContent className="flex items-center gap-4 px-3">
        <img src={product.image} alt="" className="size-20 shrink-0 rounded-md object-cover" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate font-medium">{product.title}</h3>
            <Badge variant="secondary">Live</Badge>
          </div>
          <p className="mt-1 font-semibold">${product.price}</p>
          <p className="text-sm text-muted-foreground">{product.sales} sales</p>
        </div>
      </CardContent>
    </Card>
  )
}

function StoreDashboard({ onAdd, onOpen }: { onAdd: () => void; onOpen: (product: Product) => void }) {
  const [filter, setFilter] = useState("All")
  const products = PRODUCTS.filter((product) => filter === "All" || product.category === filter)
  return (
    <div className="flex flex-col gap-4">
      <StoreLink />
      <StoreStats />
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter products">
        {CATEGORIES.map((item) => (
          <Button key={item} size="sm" variant={filter === item ? "default" : "outline"} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</Button>
        ))}
      </div>
      {products.length ? (
        <div className="flex flex-col gap-3">
          {products.map((product) => <ProductRow key={product.id} product={product} onOpen={() => onOpen(product)} />)}
        </div>
      ) : (
        <Card><CardContent className="text-center text-sm text-muted-foreground">No {filter.toLowerCase()} products yet.</CardContent></Card>
      )}
      <Button size="lg" className="ml-auto" onClick={onAdd}><Plus /> Add Product</Button>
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
function ProductDetail({ product, onBack }: { product: Product; onBack: () => void }) {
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
          <Button size="lg">Buy Now - {money(product.price)}</Button>
        </CardContent>
      </Card>
    </div>
  )
}

/** Store home and Products share one flow: list, product page, add product, preview. */
function StoreFlow() {
  const [screen, setScreen] = useState<"list" | "detail" | "types" | "builder" | "preview">("list")
  const [product, setProduct] = useState<Product>(PRODUCTS[0])
  const [chosenType, setChosenType] = useState("Digital Product")
  const [draftTitle, setDraftTitle] = useState("Creator Notion OS")

  return (
    <div className="mt-5 min-w-0">
      {screen === "list" && <StoreDashboard onAdd={() => setScreen("types")} onOpen={(item) => { setProduct(item); setScreen("detail") }} />}
      {screen === "detail" && <ProductDetail product={product} onBack={() => setScreen("list")} />}
      {screen === "types" && <ProductTypes onClose={() => setScreen("list")} onPick={(type) => { setChosenType(type); setScreen("builder") }} />}
      {screen === "builder" && <ProductBuilder productType={chosenType} title={draftTitle} onTitleChange={setDraftTitle} onBack={() => setScreen("types")} onPreview={() => setScreen("preview")} />}
      {screen === "preview" && <ProductDetail product={{ ...PRODUCTS[0], title: draftTitle }} onBack={() => setScreen("builder")} />}
    </div>
  )
}

export function EcommerceHomeSection() {
  return <StoreFlow />
}

export function ProductsSection() {
  return <StoreFlow />
}
