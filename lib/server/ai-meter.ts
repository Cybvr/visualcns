import type { Firestore } from "firebase-admin/firestore"

import { CREDITS_PER_DOLLAR } from "@/lib/plans"
import { spendCredits } from "@/lib/server/credits"

/*
 * What AI work costs us, so credits follow the real bill. Prices are in dollars, from
 * developers.openai.com/api/docs/pricing (standard tier) and dev.meta.ai/docs/pricing-rate-limits,
 * checked 28 December 2026. Change them here when a provider's price or our model changes.
 */

type TextPrice = { input: number; cached: number; cacheWrite: number; output: number }
/** Per million tokens. `long` applies to the whole call once its input passes LONG_INPUT. */
const TEXT_PRICES: Record<string, TextPrice & { long: TextPrice }> = {
  "gpt-6-luna": { input: 0.1, cached: 0.01, cacheWrite: 0.125, output: 0.5, long: { input: 0.2, cached: 0.02, cacheWrite: 0.25, output: 0.75 } },
}
const DEFAULT_TEXT_MODEL = "gpt-6-luna"
const LONG_INPUT = 272_000
/** One web search. The text it brings back is already in the token count. */
const WEB_SEARCH = 0.01
/** gpt-image-2, per million tokens. */
const IMAGE_PRICE = { text: 5, image: 8, output: 30 }

type TextResponse = {
  model?: string
  usage?: { cost?: number; input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number } } | null
  output?: unknown[]
}
type ImageUsage = { input_tokens?: number; output_tokens?: number; input_tokens_details?: { image_tokens?: number } }

/** Dollars for one text call, web searches included. */
export function textCost(response: TextResponse) {
  // OpenRouter reports the total in USD, including server tools.
  const billed = response.usage?.cost
  if (typeof billed === "number" && Number.isFinite(billed) && billed >= 0) return billed
  const model = response.model || DEFAULT_TEXT_MODEL
  const known = Object.keys(TEXT_PRICES).find((name) => model.startsWith(name))
  if (!known) console.error(`No AI price for ${model} in ai-meter.ts; charging it as ${DEFAULT_TEXT_MODEL}.`)
  const prices = TEXT_PRICES[known ?? DEFAULT_TEXT_MODEL]
  const input = response.usage?.input_tokens ?? 0
  const cached = response.usage?.input_tokens_details?.cached_tokens ?? 0
  const written = response.usage?.input_tokens_details?.cache_write_tokens ?? 0
  const price = input > LONG_INPUT ? prices.long : prices
  const tokens = Math.max(0, input - cached - written) * price.input + cached * price.cached + written * price.cacheWrite + (response.usage?.output_tokens ?? 0) * price.output
  const searches = (response.output ?? []).filter((item) => {
    const entry = item as { type?: string; action?: { type?: string } }
    return entry.type === "web_search_call" && (entry.action?.type ?? "search") === "search"
  }).length
  return tokens / 1_000_000 + searches * WEB_SEARCH
}

/** Dollars for one image. */
export function imageCost(usage: ImageUsage) {
  const pictures = usage.input_tokens_details?.image_tokens ?? 0
  return (Math.max(0, (usage.input_tokens ?? 0) - pictures) * IMAGE_PRICE.text + pictures * IMAGE_PRICE.image + (usage.output_tokens ?? 0) * IMAGE_PRICE.output) / 1_000_000
}

/** Adds up the AI one piece of work used, then takes it from the company's credits. */
export class AiMeter {
  private dollars = 0
  private charged = 0

  text(response: TextResponse) {
    this.dollars += textCost(response)
  }

  image(usage: ImageUsage) {
    this.dollars += imageCost(usage)
  }

  /** A cost the provider reports itself, in dollars. */
  cost(dollars: number) {
    this.dollars += dollars
  }

  /** Takes what hasn't been taken yet, in whole credits. The work is already done, so a failure here is only logged. */
  async charge(db: Firestore, companyId: string) {
    const due = Math.ceil(this.dollars * CREDITS_PER_DOLLAR - 1e-6) - this.charged
    if (due <= 0 || !companyId) return
    this.charged += due
    await spendCredits(db, companyId, due).catch((error) => console.error("Charging AI credits failed", error))
  }
}
