"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Bell, Check, ChevronDown, ChevronRight, CirclePlus, Copy, FileArchive, FileText, ImagePlus, Play, Share2, Store, Ticket, UserRound, X } from "lucide-react"

import { CompanyDocuments } from "@/components/company/company-documents"
import { useCompanyPage } from "@/components/company/company-page-context"

const initialProducts = [
  { title: "Creator Notion OS", category: "Digital", price: 29, sales: 34, art: "from-emerald-700 via-emerald-950 to-zinc-950", mark: "C" },
  { title: "UI Design Masterclass", category: "Courses", price: 79, sales: 18, art: "from-indigo-800 via-slate-900 to-zinc-950", mark: "UI" },
  { title: "1-on-1 Brand Audit", category: "Services", price: 120, sales: 12, art: "from-amber-900 via-stone-900 to-zinc-950", mark: "BA" },
]
const types = [
  { name: "Digital Product", detail: "Ebooks, templates, presets & ZIP files", icon: FileText },
  { name: "Online Course", detail: "Video lessons, modules & drip content", icon: Play },
  { name: "Event / Ticket", detail: "Workshops, webinars & live passes", icon: Ticket },
  { name: "Coaching / Service", detail: "1-on-1 calls, audits & custom services", icon: UserRound },
  { name: "Membership", detail: "Recurring monthly or annual access", icon: Store },
]

function ShopFrame({ children }: { children: React.ReactNode }) {
  return <div className="mt-5 overflow-hidden rounded-[24px] border border-zinc-800 bg-[#141414] text-zinc-100 shadow-sm">{children}</div>
}

function ShopHeader({ title }: { title: string }) {
  return <header className="flex h-14 items-center gap-3 border-b border-zinc-800 px-4"><span className="grid size-9 place-items-center rounded-full bg-emerald-900/70 text-emerald-200"><Store className="size-4" aria-hidden="true" /></span><h2 className="text-base font-semibold">{title}</h2><div className="ml-auto flex items-center gap-3 text-zinc-400"><Bell className="size-[18px]" aria-hidden="true" /><span className="grid size-8 place-items-center rounded-full bg-emerald-800 text-sm text-white">J</span></div></header>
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

function ProductList({ onManage, compact = false }: { onManage?: () => void; compact?: boolean }) {
  const [filter, setFilter] = useState("All")
  const categories = ["All", "Digital", "Courses", "Tickets"]
  const products = initialProducts.filter((product) => filter === "All" || product.category === filter)
  return <div className="flex flex-col gap-3">
    {!compact && <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter products">{categories.map((item) => <button key={item} onClick={() => setFilter(item)} aria-pressed={filter === item} className={`shrink-0 rounded-full border px-4 py-1.5 text-sm transition ${filter === item ? "border-emerald-700 bg-emerald-800 text-white" : "border-zinc-700 text-zinc-400 hover:border-zinc-500"}`}>{item}</button>)}</div>}
    {products.length ? products.map((product) => <article key={product.title} className="flex items-center gap-3 rounded-2xl bg-zinc-900 p-3 sm:gap-4 sm:p-4">
      <div className={`grid size-[68px] shrink-0 place-items-center rounded-xl bg-gradient-to-br ${product.art} text-xl font-black tracking-wider text-white/85 sm:size-20`} aria-hidden="true">{product.mark}</div>
      <div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><h3 className="truncate text-sm font-semibold sm:text-base">{product.title}</h3><span className="rounded-md bg-emerald-950 px-2 py-1 text-[10px] font-semibold text-emerald-300">Live</span></div><p className="mt-1 font-semibold">${product.price}</p><p className="text-xs text-zinc-400">{product.sales} sales</p></div>
    </article>) : <div className="rounded-2xl bg-zinc-900 px-4 py-10 text-center text-sm text-zinc-400">No {filter.toLowerCase()} products yet.</div>}
    {!compact && <button onClick={onManage} className="ml-auto mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-600"><CirclePlus className="size-4" /> Add Product</button>}
  </div>
}

function ProductBuilder({ onBack, onPreview, onTitleChange }: { onBack: () => void; onPreview: () => void; onTitleChange: (title: string) => void }) {
  const [title, setTitle] = useState("Creator Notion OS")
  const [description, setDescription] = useState("All-in-one Notion workspace for digital creators and solo founders.")
  const [discount, setDiscount] = useState(true)
  const [payWhatYouWant, setPayWhatYouWant] = useState(false)
  const [published, setPublished] = useState(false)
  return <div className="mx-auto w-full max-w-2xl">
    <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3"><button onClick={onBack} className="inline-flex items-center gap-2 text-sm text-zinc-300 hover:text-white"><ArrowLeft className="size-4" /> Back</button><h3 className="text-sm font-semibold">New Digital Product</h3><button onClick={onPreview} className="text-sm text-emerald-300 hover:text-emerald-200">Preview</button></div>
    <form onSubmit={(event) => { event.preventDefault(); setPublished(true) }} className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-6">
      <div className="relative grid min-h-36 place-items-center overflow-hidden rounded-2xl bg-zinc-900"><div className="h-24 w-3/5 rounded-xl bg-gradient-to-br from-emerald-700 via-emerald-900 to-zinc-950 shadow-lg sm:h-32" /><button type="button" className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg bg-black/50 px-3 py-2 text-xs font-medium"><ImagePlus className="size-4" /> Change cover</button></div>
      <label className="flex flex-col gap-2 text-sm font-medium">Product title<input value={title} onChange={(event) => { setTitle(event.target.value); onTitleChange(event.target.value) }} className="h-12 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-base font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-900" /></label>
      <label className="flex flex-col gap-2 text-sm font-medium">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={2} className="resize-y rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-3 text-base font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-900" /></label>
      <fieldset className="flex flex-col gap-2"><legend className="mb-2 text-sm font-medium">Price</legend><div className="grid grid-cols-[1fr_1fr] gap-2"><label className="relative"><span className="sr-only">Currency</span><select className="h-12 w-full appearance-none rounded-xl border border-zinc-700 bg-zinc-900 px-3 pr-8 text-sm"><option>USD $</option><option>EUR €</option><option>GBP £</option></select><ChevronDown className="pointer-events-none absolute right-3 top-4 size-4 text-zinc-400" /></label><label><span className="sr-only">Product price</span><input type="number" min="0" step="0.01" defaultValue="29.00" className="h-12 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-base outline-none focus:border-emerald-600" /></label></div></fieldset>
      <label className="flex items-center justify-between gap-3 text-sm font-medium">Discount / strike-through price<button type="button" role="switch" aria-checked={discount} onClick={() => setDiscount(!discount)} className={`relative h-7 w-12 rounded-full transition ${discount ? "bg-emerald-700" : "bg-zinc-700"}`}><span className={`absolute top-1 size-5 rounded-full bg-white transition ${discount ? "left-6" : "left-1"}`} /></button></label>
      {discount && <label className="-mt-2 ml-auto w-1/2"><span className="sr-only">Original price</span><input type="number" defaultValue="49.00" aria-label="Original price" className="h-12 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-base" /></label>}
      <label className="flex items-center justify-between gap-3 text-sm font-medium">Pay what you want<button type="button" role="switch" aria-checked={payWhatYouWant} onClick={() => setPayWhatYouWant(!payWhatYouWant)} className={`relative h-7 w-12 rounded-full transition ${payWhatYouWant ? "bg-emerald-700" : "bg-zinc-700"}`}><span className={`absolute top-1 size-5 rounded-full bg-white transition ${payWhatYouWant ? "left-6" : "left-1"}`} /></button></label>
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-zinc-700 p-3 text-sm"><FileArchive className="size-5 shrink-0 text-zinc-400" /><span className="min-w-0 flex-1 truncate">Creator_Notion_OS_v2.zip <span className="text-zinc-500">(14.2 MB)</span></span><Check className="size-5 shrink-0 rounded-full bg-emerald-600 p-1 text-white" /></div>
      <button type="submit" className="rounded-full bg-emerald-700 px-5 py-3 text-base font-bold text-white hover:bg-emerald-600">{published ? "Product published" : "Publish Product"}</button>
      {published && <p role="status" className="text-center text-sm text-emerald-300">Product published in this demo.</p>}
    </form>
  </div>
}

function StorePreview({ onBack, title }: { onBack: () => void; title: string }) {
  return <div className="mx-auto w-full max-w-2xl p-4 sm:p-6"><div className="mb-5 flex items-center justify-between"><button onClick={onBack} className="rounded-full p-2 text-zinc-300 hover:bg-zinc-800" aria-label="Back to product form"><ArrowLeft className="size-5" /></button><div className="rounded-full bg-zinc-900 px-4 py-2 text-sm">store.app/j</div><button className="inline-flex items-center gap-1 text-sm text-zinc-300"><Share2 className="size-4" /> Share</button></div><div className="grid min-h-48 place-items-center rounded-2xl bg-gradient-to-br from-emerald-700 via-emerald-950 to-zinc-950 text-2xl font-bold text-white/90">{title}</div><h3 className="mt-5 text-2xl font-bold">{title}</h3><div className="mt-2 flex items-center justify-between text-sm text-zinc-400"><span>By J <span className="text-emerald-400">●</span></span><span className="text-lg font-semibold text-white">$29.00 <s className="text-sm text-zinc-500">$49.00</s></span></div><section className="mt-5 rounded-2xl bg-zinc-900 p-4"><h4 className="font-semibold">What&apos;s Included</h4><ul className="mt-3 flex flex-col gap-3 text-sm text-zinc-300"><li>✓ Complete Notion dashboard template</li><li>✓ 12 plug-and-play content workflows</li><li>✓ Lifetime updates & instant download</li></ul></section><section className="mt-4 rounded-2xl bg-zinc-900 p-4"><h4 className="font-semibold">Checkout</h4><input type="email" placeholder="you@example.com" aria-label="Email" className="mt-3 h-11 w-full rounded-xl border border-zinc-700 bg-transparent px-3 text-sm" /><button className="mt-3 w-full rounded-full bg-emerald-700 px-4 py-3 text-sm font-bold">Buy Now - $29.00</button></section></div>
}

export function EcommerceHomeSection() {
  const [screen, setScreen] = useState<"home" | "types" | "builder" | "preview">("home")
  const [chosenType, setChosenType] = useState("Digital Product")
  const [draftTitle, setDraftTitle] = useState("Creator Notion OS")
  return <ShopFrame>
    <ShopHeader title={screen === "home" ? "Products" : screen === "types" ? "Choose Product Type" : screen === "builder" ? `New ${chosenType}` : screen === "preview" ? "Store preview" : "Products"} />
    {screen === "home" && <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-zinc-900 px-4 py-3"><div className="flex min-w-0 items-center gap-2 text-sm text-zinc-300"><span className="truncate">store.app/j</span><Copy className="size-4 shrink-0 text-zinc-500" /></div><button className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold"><Share2 className="mr-2 inline size-4" />Share</button></div>
      <div className="grid grid-cols-3 divide-x divide-zinc-700 rounded-2xl bg-zinc-900 py-4 text-center">{[{ value: "$2,480", label: "Revenue" }, { value: "64", label: "Sales" }, { value: "4", label: "Products" }].map((stat) => <div key={stat.label}><strong className="block text-xl font-bold sm:text-2xl">{stat.value}</strong><span className="text-xs text-zinc-400 sm:text-sm">{stat.label}</span></div>)}</div>
      <ProductList onManage={() => setScreen("types")} />
      <div className="flex justify-end"><button onClick={() => setScreen("types")} className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-3 text-sm font-semibold hover:bg-emerald-600"><CirclePlus className="size-4" /> Add Product</button></div>
    </div>}
    {screen === "types" && <div className="flex flex-col gap-3 p-4 sm:p-6"><div className="flex items-center justify-between"><p className="text-sm text-zinc-400">Choose what you&apos;re selling</p><button onClick={() => setScreen("home")} aria-label="Close" className="rounded-full p-2 text-zinc-400 hover:bg-zinc-800"><X className="size-5" /></button></div>{types.map(({ name, detail, icon: Icon }) => <button key={name} onClick={() => { setChosenType(name); setScreen("builder") }} className="flex items-center gap-3 rounded-2xl bg-zinc-900 p-4 text-left hover:bg-zinc-800"><span className="grid size-12 shrink-0 place-items-center rounded-full bg-emerald-900 text-emerald-300"><Icon className="size-5" /></span><span className="min-w-0 flex-1"><strong className="block text-sm sm:text-base">{name}</strong><span className="mt-0.5 block text-xs text-zinc-400 sm:text-sm">{detail}</span></span><ChevronRight className="size-5 shrink-0 text-zinc-500" /></button>)}</div>}
    {screen === "builder" && <ProductBuilder onBack={() => setScreen("types")} onPreview={() => setScreen("preview")} onTitleChange={setDraftTitle} />}
    {screen === "preview" && <StorePreview title={draftTitle} onBack={() => setScreen("builder")} />}
  </ShopFrame>
}

export function ProductsSection() {
  const [screen, setScreen] = useState<"products" | "types" | "builder" | "preview">("products")
  const [chosenType, setChosenType] = useState("Digital Product")
  const [title, setTitle] = useState("Creator Notion OS")
  return <ShopFrame>
    <ShopHeader title={screen === "products" ? "Products" : screen === "types" ? "Choose Product Type" : screen === "builder" ? `New ${chosenType}` : "Store preview"} />
    {screen === "products" && <div className="flex flex-col gap-4 p-4 sm:p-6"><div className="flex items-center justify-between gap-3 rounded-2xl bg-zinc-900 px-4 py-3"><span className="truncate text-sm text-zinc-300">store.app/j</span><button aria-label="Copy store link" className="text-zinc-400"><Copy className="size-4" /></button></div><div className="grid grid-cols-3 divide-x divide-zinc-700 rounded-2xl bg-zinc-900 py-4 text-center">{[{ value: "$2,480", label: "Revenue" }, { value: "64", label: "Sales" }, { value: "4", label: "Products" }].map((stat) => <div key={stat.label}><strong className="block text-xl font-bold sm:text-2xl">{stat.value}</strong><span className="text-xs text-zinc-400 sm:text-sm">{stat.label}</span></div>)}</div><ProductList onManage={() => setScreen("types")} /><div className="flex justify-end"><button onClick={() => setScreen("types")} className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-3 text-sm font-semibold"><CirclePlus className="size-4" /> Add Product</button></div></div>}
    {screen === "types" && <div className="flex flex-col gap-3 p-4 sm:p-6"><p className="text-sm text-zinc-400">Choose what you&apos;re selling</p>{types.map(({ name, detail, icon: Icon }) => <button key={name} onClick={() => { setChosenType(name); setScreen("builder") }} className="flex items-center gap-3 rounded-2xl bg-zinc-900 p-4 text-left hover:bg-zinc-800"><span className="grid size-12 shrink-0 place-items-center rounded-full bg-emerald-900 text-emerald-300"><Icon className="size-5" /></span><span className="min-w-0 flex-1"><strong className="block text-sm sm:text-base">{name}</strong><span className="mt-0.5 block text-xs text-zinc-400 sm:text-sm">{detail}</span></span><ChevronRight className="size-5 text-zinc-500" /></button>)}<button onClick={() => setScreen("products")} className="self-start py-2 text-sm text-zinc-400">Cancel</button></div>}
    {screen === "builder" && <ProductBuilder onBack={() => setScreen("types")} onPreview={() => setScreen("preview")} onTitleChange={setTitle} />}
    {screen === "preview" && <StorePreview title={title} onBack={() => setScreen("builder")} />}
  </ShopFrame>
}
