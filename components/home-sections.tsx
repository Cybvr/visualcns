import Image from "next/image"
import Link from "next/link"
import type { ReactNode } from "react"
import { Check } from "lucide-react"

import { Button } from "@/components/ui/button"
import { EmailStartForm } from "@/components/email-start-form"
import { HomeCaseStudies } from "@/components/home-case-studies"
import { HomeHelpBanner } from "@/components/home-help-banner"
import { EditorialNewsSection } from "@/components/news-section"
import { ConsultingScene, EcommerceScene, GaiaScene } from "@/components/home-feature-illustrations"
import type { Capability } from "@/lib/capabilities"
import type { BlogPost } from "@/lib/blog"

// Gaia, our capybara, fills the picture side of the Sites row.
function GaiaArt({ src, alt }: { src: string; alt: string }) {
  return (
    <Image
      src={src}
      alt={alt}
      width={896}
      height={1120}
      sizes="(min-width: 768px) 40vw, 100vw"
      className="size-full rounded-[0.5rem] object-cover object-[50%_60%]"
    />
  )
}

export function HomeSections({
  capabilities,
  news,
}: {
  capabilities: Capability[]
  news: BlogPost[]
}) {
  const container = "mx-auto max-w-7xl px-4 sm:px-8 md:px-20"

  const features: { title: string; description: string; points: string[]; href: string; linkLabel?: string; illustration: ReactNode }[] = [
    {
      title: "Marketing",
      description: "Paste your website. Marketing researches your business and gives you a first batch of drafts to review.",
      points: [
        "See which keywords describe what you sell and who you compete with",
        "Find audiences and leads to reach",
        "Get outreach email drafts, social posts and ads written for your business",
      ],
      href: "/products/marketing#start",
      linkLabel: "Try Marketing",
      illustration: (
        <div className="flex size-full items-center justify-center bg-primary/10 p-6">
          <Image
            src="/email/marketing-home/ngai-home.png"
            alt="Gaia holding a website link"
            width={431}
            height={440}
            sizes="(min-width: 768px) 30vw, 70vw"
            className="size-full object-contain"
          />
        </div>
      ),
    },
    {
      title: "Sites",
      description: "Describe your business and AI builds you a website you can edit yourself.",
      points: ["Pages and words written for you", "Change anything by asking in plain words", "Use your own domain", "Included in every Enterprise plan"],
      href: "/products/sites",
      illustration: <GaiaArt src="/images/ngai/ngai-sites.webp" alt="Gaia, the VisualCNS capybara, types on a laptop while a bakery website builds itself" />,
    },
    {
      title: "Gaia",
      description: "An AI assistant that knows your business and does the writing for you.",
      points: ["Answers questions from your business info", "Writes newsletters, campaigns and emails", "Plans tasks you approve before it acts", "Included on every plan"],
      href: "/help",
      illustration: <GaiaScene className="size-full" />,
    },
    {
      title: "eCommerce",
      description: "Open a store that carries your name and sell what you make.",
      points: ["Your own storefront and web address", "Card and bank-transfer checkout", "Orders, customers and payouts in one place", "0% transaction fees"],
      href: "/products/ecommerce",
      illustration: <EcommerceScene className="size-full" />,
    },
    {
      title: "Consulting",
      description: "Work with our team on your brand, product, campaigns and customer experience.",
      points: ["Decide what to do and why", "Design it properly", "Launch a new identity, website, app or campaign"],
      href: "/capabilities",
      illustration: <ConsultingScene className="size-full" />,
    },
  ]

  return (
    <div className="w-full">
      <div className={container}>

      {/* Features (no heading): one per row, picture and words swapping sides down the page. */}
      <section aria-label="Features" className="py-14 md:py-20">
        <div className="space-y-14 md:space-y-20">
          {features.map((feature, index) => (
            <div key={feature.title} className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-12">
              <div className={`aspect-[16/11] overflow-hidden rounded-[0.75rem] ${index % 2 ? "md:order-2" : ""}`}>
                {feature.illustration}
              </div>
              <div className={index % 2 ? "md:order-1" : ""}>
                <h3 className="text-2xl tracking-[-0.02em] text-foreground md:text-3xl">{feature.title}</h3>
                <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground md:text-lg md:leading-8">{feature.description}</p>
                <ul className="mt-5 space-y-2.5">
                  {feature.points.map((point) => (
                    <li key={point} className="flex gap-3 text-sm text-muted-foreground md:text-base">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary md:size-5" aria-hidden="true" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild variant="outline" className="mt-6 rounded-full">
                  <Link href={feature.href}>{feature.linkLabel ?? "Learn more"}</Link>
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      </div>

      {/* Case studies run edge to edge, outside the page width. */}
      <HomeCaseStudies />

      <div className={`${container} pb-8`}>
      <EditorialNewsSection posts={news} />

      <HomeHelpBanner />

      {/* Closing statement — the tagline turned into an invitation. */}
      <section aria-labelledby="home-cta" className="border-t border-border py-20 md:py-28">
        <h2
          id="home-cta"
          className="text-[clamp(2.5rem,9vw,7rem)] font-medium leading-[0.9] tracking-[-0.04em] text-foreground"
        >
          Let&apos;s build
          <span className="text-primary">.</span>
        </h2>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <EmailStartForm id="cta-email" className="border-border bg-card" />
        </div>
      </section>
      </div>
    </div>
  )
}
