import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Globe, Inbox, LayoutTemplate, Link2, MessageSquareText, Smartphone } from "lucide-react"

import { AuthProvider } from "@/components/auth-provider"
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { PricingView } from "@/components/pricing-view"
import { ProductLockup, SitesMark } from "@/components/brand/product-marks"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"

/* Sites: a practical home for your business website, from first draft to published enquiries. Sites have their own plans, and Sites Business comes with every Growth plan. */

const START_HREF = "/signup"
const SALES_HREF = "/contact"

const TASKS = [
  "Start with a template or a blank canvas.",
  "Make the words, images and design your own.",
  "Preview every detail before your site goes live.",
  "Connect your domain when you are ready.",
  "Keep customer enquiries together in one inbox.",
]

const PRODUCTS = [
  { icon: LayoutTemplate, name: "Templates", title: "A useful place to start", body: "Choose a ready-made starting point for your kind of business, then make it yours with your own pages, writing and images." },
  { icon: MessageSquareText, name: "Build", title: "You stay in the driving seat", body: "Shape your site around your business. Use the tools that suit you, and ask for AI help only when it is useful to you." },
  { icon: Globe, name: "Publish", title: "Publish when you are ready", body: "Review your work, then put your site online with hosting included. You decide when it is ready to share." },
  { icon: Link2, name: "Domains", title: "Bring your own domain", body: "Connect a domain like yourbusiness.com so customers can find you at an address that is yours." },
  { icon: Inbox, name: "Messages", title: "Keep enquiries in one place", body: "Contact and booking forms send messages to your dashboard inbox, ready for you to read and follow up." },
  { icon: Smartphone, name: "Mobile", title: "Ready for every screen", body: "Your site is designed to work across phones, tablets and computers, wherever customers find you." },
]

const STEPS = [
  { title: "Choose how to begin", body: "Pick a template for a head start, or open a blank canvas and build at your own pace." },
  { title: "Make it yours", body: "Add your own content and adjust the look and feel. AI help is there if you want it, never a requirement." },
  { title: "Review and publish", body: "Check your site, publish when you are happy, and connect your domain whenever you are ready." },
]

const FAQS = [
  { question: "How much does a website cost?", answer: "Sites plans start at Starter for one website, and every Growth plan includes Sites Business at no extra cost." },
  { question: "Do I have to use AI to build my site?", answer: "No. Start from a template, add your own content and make the decisions yourself. AI assistance is optional." },
  { question: "Do I need to know how to code or design?", answer: "No. Start with a ready-made template and use the site tools to make it your own. You can also ask for help if you want it." },
  { question: "Can I use my own domain name?", answer: "Yes, connect a domain you already own and your site will appear at that address." },
  { question: "Where do messages from my site go?", answer: "Entries from your site forms go to the Messages inbox in your dashboard, where you can read and follow up on each one." },
  { question: "Can I change my site after it is live?", answer: "Yes, update your site whenever you need to, review the changes and publish again when you are ready." },
  { question: "Can your team build the site for me?", answer: "Yes. Talk to our team about a custom build and the support you need." },
]

export default function SitesPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <Header />

      <main>
        {/* Hero */}
        <section className="relative isolate overflow-hidden bg-foreground text-background">
          <div
            className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_80%_30%,rgba(59,130,246,0.25),transparent),radial-gradient(50%_60%_at_10%_90%,rgba(16,185,129,0.2),transparent)]"
            aria-hidden
          />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-36 md:grid-cols-[1.1fr_0.9fr] md:px-8 md:pb-24 md:pt-44">
            <div>
              <ProductLockup mark={SitesMark} name="Sites" className="mb-6" markClassName="size-11" />
              <h1 className="max-w-2xl text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl">
                Your business deserves a website that feels like you.
              </h1>
              <p className="mt-6 max-w-md text-lg opacity-85">
                Build at your own pace, make the choices yourself and publish when you are ready. AI help is optional.
              </p>
              <ul className="mt-6 max-w-md space-y-2">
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
                  Start building <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link href="#plans" className="font-medium opacity-85 underline-offset-4 hover:opacity-100 hover:underline">
                  See plans
                </Link>
              </div>
            </div>
            <Image
              src="/images/sites-owner-reviewing-website.png"
              alt="A small business owner reviewing their website on a laptop"
              width={1024}
              height={1024}
              priority
              sizes="(min-width: 768px) 40vw, 100vw"
              className="mx-auto w-full max-w-md rounded-3xl md:max-w-none"
            />
          </div>
        </section>

        {/* Products */}
        <section className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-24">
          <h2 className="max-w-2xl font-semibold tracking-tight">Everything your website needs, all in one place</h2>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Create a site that represents your business, publish it when it feels right, and manage enquiries from the same dashboard as the rest of your work. No separate hosting account to juggle.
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
            <h2 className="font-semibold tracking-tight">Pick a Sites plan</h2>
            <p className="mb-8 mt-4 max-w-2xl text-muted-foreground">Choose how many websites and domains you need. If you would rather our team run your marketing too, every Growth plan includes Sites Business.</p>
            <AuthProvider>
              <PricingView cartHref="/cart" freeHref={START_HREF} only="Sites" />
            </AuthProvider>
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-24">
            <h2 className="font-semibold tracking-tight">A simple path from first draft to live site</h2>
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
            <h2 className="font-semibold tracking-tight">Make a home for your business online</h2>
            <p className="mx-auto mt-4 max-w-xl opacity-80">Start with a template, shape it into something that feels like you, and publish when you are ready. AI assistance is there only if you want it.</p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={START_HREF}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-background px-6 font-medium text-foreground transition-opacity hover:opacity-90"
              >
                Start building <ArrowRight className="size-4" aria-hidden />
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
