"use client"

import Link from "next/link"
import { useState } from "react"

import { modelLogos } from "@/components/brand/model-logos"
import { Button } from "@/components/ui/button"
import { routerModels, type ChatModel } from "@/lib/agent/models"

/** One sample per model, each from a different kind of business. Adding a model to the chat asks for one here too. */
const SAMPLES: Record<ChatModel, { maker: string; ask: string; reply: string }> = {
  gaia: {
    maker: "VisualCNS",
    ask: "Fill the morning classes at my gym.",
    reply: "I drafted an email to past members with a free 6am class and a link to book.",
  },
  claude: {
    maker: "Anthropic",
    ask: "Find new clients for my accounting firm.",
    reply: "New business owners have a lot of tax questions. I drafted an article that answers them.",
  },
  gemini: {
    maker: "Google",
    ask: "Help people find my hotel in Google.",
    reply: "People search for quiet hotels near the airport. I drafted a page for that search.",
  },
  deepseek: {
    maker: "DeepSeek",
    ask: "Compare my app with its competitors.",
    reply: "Most of them hide their prices. I drafted a page that shows yours clearly.",
  },
  muse: {
    maker: "Meta",
    ask: "Sell more from my clothing store.",
    reply: "I drafted 6 posts showing one dress worn different ways, each linked to your store.",
  },
  kimi: {
    maker: "Moonshot AI",
    ask: "Find buyers for my new apartments.",
    reply: "I drafted an ad for people moving for work, with a way to book a visit.",
  },
  minimax: {
    maker: "MiniMax",
    ask: "Sell tickets for my comedy night.",
    reply: "I drafted a week of posts using short clips from your last show.",
  },
  qwen: {
    maker: "Alibaba",
    ask: "Plan next month for my agency's client.",
    reply: "I drafted their posts, emails and ads. Review them before the client sees them.",
  },
}

const MODELS = (["gaia", ...Object.keys(routerModels)] as ChatModel[]).map((id) => ({
  id,
  name: id === "gaia" ? "Gaia" : routerModels[id].name,
  ...SAMPLES[id],
}))

/** Every AI model the chat can use, as a wall of names. The open one grows, shows a sample, and fills its band with its logo. */
export function HomeModels() {
  const [active, setActive] = useState<ChatModel>("claude")

  return (
    <section aria-labelledby="home-models" className="py-16 md:py-24">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 pb-10 sm:px-8 md:flex-row md:items-end md:justify-between md:gap-16 md:px-20 md:pb-12">
        <h2 id="home-models" className="text-foreground">
          Get customers with
          <br />
          <span className="text-primary">the AI you already trust.</span>
        </h2>
        <p className="max-w-sm text-muted-foreground">
          Choose the AI that drafts your emails, posts, ads and articles. Tap a name to see a sample.
        </p>
      </div>

      <div className="border-b border-border">
        {MODELS.map((model) => {
          const open = model.id === active
          const Logo = modelLogos[model.id]
          return (
            <div
              key={model.id}
              className={`relative overflow-hidden border-t border-border transition-colors duration-300 motion-reduce:transition-none ${
                open ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
              }`}
            >
              {/* One tone darker than the band, and cropped by its edges. */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -right-[6vw] top-1/2 -translate-y-1/2 text-black/15 transition-[opacity,scale,rotate] duration-700 ease-out motion-reduce:transition-none ${
                  open ? "rotate-0 scale-100 opacity-100" : "rotate-45 scale-50 opacity-0"
                }`}
              >
                <Logo className="size-[clamp(18rem,44vw,42rem)] text-current! [&_path]:fill-current" />
              </span>
              <h3 className="relative">
                <button
                  type="button"
                  id={`model-${model.id}`}
                  aria-expanded={open}
                  aria-controls={`model-${model.id}-sample`}
                  onClick={() => setActive(model.id)}
                  className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground sm:px-8 md:px-20"
                >
                  <span
                    className={`leading-[1.1] tracking-[-0.045em] transition-[font-size] duration-500 ease-out motion-reduce:transition-none ${
                      open ? "text-[clamp(3.25rem,13vw,11.5rem)]" : "text-[clamp(2.5rem,4.4vw,3.875rem)]"
                    }`}
                  >
                    {model.name}
                  </span>
                  <span className="flex shrink-0 items-center gap-3 text-right text-base">
                    {model.maker !== model.name && model.maker}
                    {!open && <Logo className="size-6 shrink-0" />}
                  </span>
                </button>
              </h3>
              <div
                id={`model-${model.id}-sample`}
                role="region"
                aria-labelledby={`model-${model.id}`}
                inert={!open}
                className={`relative grid transition-[grid-template-rows] duration-500 ease-out motion-reduce:transition-none ${
                  open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                }`}
              >
                <div className="min-h-0 overflow-hidden">
                  <div className="mx-auto flex max-w-7xl flex-col items-start gap-4 px-4 pb-8 pt-2 sm:px-8 md:flex-row md:px-20 md:pb-10">
                    <p className="rounded-md bg-background px-5 py-4 text-foreground md:w-72 md:shrink-0">{model.ask}</p>
                    <p className="max-w-xl flex-1 rounded-md bg-foreground px-6 py-5 text-xl text-background">{model.reply}</p>
                    <Button asChild size="lg" className="shrink-0 rounded-full">
                      <Link href="/signup">Get started</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
