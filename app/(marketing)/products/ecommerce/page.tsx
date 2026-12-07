import Link from "next/link"
import { ArrowRight, CreditCard, Package, Receipt, Store, Users, Wallet } from "lucide-react"

import { AuthProvider } from "@/components/auth-provider"
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { PricingView } from "@/components/pricing-view"
import { EcommerceMark, ProductLockup } from "@/components/brand/product-marks"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { TRIAL_DAYS } from "@/lib/subscription"

/* eCommerce: your own store, from the first product to the payout, with 0% transaction fees. */

const START_HREF = "/signup"
const SALES_HREF = "/contact"

const TASKS = [
  "Open your store and add your first product.",
  "Take payments by card and bank transfer.",
  "Deliver files and course access straight away.",
  "Keep orders, customers and payouts in one place.",
  "Sell from your own address as you grow.",
]

const PRODUCTS = [
  { icon: Store, name: "Storefront", title: "A store that is yours", body: "Your own page with your name, your bio and your products, ready to share with a single link." },
  { icon: Package, name: "Products", title: "Sell whatever you make", body: "Digital downloads, courses, tickets, coaching and memberships, all from the same store." },
  { icon: CreditCard, name: "Checkout", title: "Simple, familiar checkout", body: "Buyers pay by card or bank transfer, and you keep every naira and dollar you charge: 0% transaction fees." },
  { icon: Receipt, name: "Orders", title: "Every order, handled", body: "Files and course access are delivered the moment a payment lands, and each order is listed with its buyer." },
  { icon: Users, name: "Customers", title: "Know who buys from you", body: "Buyers and subscribers gathered in one list, with what they have bought and what they have spent." },
  { icon: Wallet, name: "Payouts", title: "Get paid, your way", body: "Withdraw to your bank whenever you like, or let payouts go out automatically every week." },
]

const STEPS = [
  { title: "Pick a plan", body: `Start with the ${TRIAL_DAYS}-day free trial, then choose Starter, Pro or Advanced when you are ready.` },
  { title: "Add your products", body: "Upload a file, write a course, set a price and publish. Your store is live straight away." },
  { title: "Share your store", body: "Send your link, take payments and watch orders and payouts come in." },
]

const FAQS = [
  { question: "How much does it cost?", answer: "Plans start at $2 a month, and your first days are free. Every plan charges 0% transaction fees, so you keep what you sell." },
  { question: "What can I sell?", answer: "Digital files, courses, tickets, coaching and memberships. Each product type has its own delivery, so buyers get what they paid for straight away." },
  { question: "How do buyers pay?", answer: "By card or bank transfer at checkout. You can withdraw to your bank yourself or let payouts go out every week." },
  { question: "Do I need my own domain?", answer: "No. Your store gets an address the moment you open it, and you can connect a domain of your own on the Advanced plan." },
  { question: "Are there transaction fees?", answer: "No. You pay for your plan and keep every sale; nothing is taken from your products." },
  { question: "Can I start small?", answer: `Yes. Try everything free for ${TRIAL_DAYS} days with no card, then move up when you start selling more.` },
]

export default function EcommercePage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <Header />

      <main>
        {/* Hero */}
        <section className="relative isolate overflow-hidden bg-foreground text-background">
          <div
            className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_80%_30%,rgba(23,201,100,0.25),transparent),radial-gradient(50%_60%_at_10%_90%,rgba(10,162,255,0.2),transparent)]"
            aria-hidden
          />
          <div className="mx-auto max-w-6xl px-4 pb-16 pt-36 md:px-8 md:pb-24 md:pt-44">
            <div className="max-w-3xl">
              <ProductLockup mark={EcommerceMark} name="eCommerce" className="mb-6" markClassName="size-11" />
              <h1 className="text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl">
                Everything you need to sell online, in one plan.
              </h1>
              <p className="mt-6 max-w-xl text-lg opacity-85">
                Your own store, checkout and orders, with 0% transaction fees. Set it up in minutes and start selling what you make.
              </p>
              <ul className="mt-6 max-w-xl space-y-2">
                {TASKS.map((task) => (
                  <li key={task} className="flex items-start gap-3 text-sm opacity-85 md:text-base">
                    <span className="mt-2 size-2 shrink-0 rounded-full bg-emerald-400" aria-hidden />
                    {task}
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
                <Link
                  href={START_HREF}
                  className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-background px-6 font-medium text-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-background"
                >
                  Start selling <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link href="#plans" className="font-medium opacity-85 underline-offset-4 hover:opacity-100 hover:underline">
                  See plans
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Products */}
        <section className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-24">
          <h2 className="max-w-2xl font-semibold tracking-tight">A storefront, a checkout and the admin behind it</h2>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Sell your own products from a store that carries your name, and keep every order, buyer and payout in the same dashboard as the rest of your work. No separate shop account to juggle.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PRODUCTS.map((product) => (
              <div key={product.name} className="rounded-2xl border border-border p-6">
                <product.icon className="size-5 text-primary" aria-hidden />
                <h3 className="mt-4 text-lg font-semibold">{product.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{product.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Plans */}
        <section id="plans" className="scroll-mt-24 bg-muted/40">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-24">
            <h2 className="font-semibold tracking-tight">Pick a store plan</h2>
            <p className="mb-8 mt-4 max-w-2xl text-muted-foreground">
              Start free, then choose how far you want to go. Every plan carries 0% transaction fees, and the free trial needs no card.
            </p>
            <AuthProvider>
              <PricingView cartHref="/cart" freeHref={START_HREF} only="eCommerce" />
            </AuthProvider>
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-24">
          <h2 className="font-semibold tracking-tight">From a plan to your first sale</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="rounded-2xl border border-border p-6">
                <span className="flex size-8 items-center justify-center rounded-full bg-foreground text-sm font-medium text-background">
                  {index + 1}
                </span>
                <h3 className="mt-4 font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* FAQ */}
        <section className="bg-muted/40">
          <div className="mx-auto max-w-3xl px-4 py-16 md:px-8 md:py-24">
            <h2 className="font-semibold tracking-tight">Common questions</h2>
            <Accordion type="single" collapsible className="mt-8">
              {FAQS.map((faq) => (
                <AccordionItem key={faq.question} value={faq.question}>
                  <AccordionTrigger className="text-left">{faq.question}</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">{faq.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-4 py-16 md:px-8 md:py-24">
          <div className="mx-auto max-w-6xl rounded-3xl bg-foreground px-6 py-14 text-center text-background md:px-12">
            <h2 className="font-semibold tracking-tight">Start selling what you make</h2>
            <p className="mx-auto mt-4 max-w-xl opacity-80">Set up your store in minutes, keep every sale, and grow when you are ready.</p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={START_HREF}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-background px-6 font-medium text-foreground transition-opacity hover:opacity-90"
              >
                Start selling <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href={SALES_HREF}
                className="inline-flex h-12 items-center justify-center rounded-full border border-background/30 px-6 font-medium transition-colors hover:bg-background/10"
              >
                Talk to us
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
