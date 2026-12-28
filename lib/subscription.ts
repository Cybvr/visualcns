import type { Timestamp } from "firebase/firestore"

import { FREE_LIMITS, PLAN_LIMITS, type PlanLimits } from "@/lib/plans"

/**
 * The one VisualCNS subscription: three tiers, paid monthly or yearly, per
 * company. It covers everything sold in the app: Pass (visitor sign-in),
 * Pulse, Gaia and the growth workflows. A free trial comes first, then a
 * Paystack subscription. The record lives in visitorBilling/{companyId}; only
 * the server writes it, so nobody can mark their own company as paid from the browser.
 */

export type PlanKey = "starter" | "business" | "pro"
export type PlanInterval = "monthly" | "yearly"

/**
 * The money plans are sold in. Each has its own fixed prices (not a
 * conversion) and its own payment provider: Naira through Paystack for
 * Nigeria, US dollars through Stripe for everyone else.
 */
export type BillingCurrency = "NGN" | "USD"
export const BILLING_CURRENCIES: BillingCurrency[] = ["NGN", "USD"]
export const PAYMENT_PROVIDER: Record<BillingCurrency, "paystack" | "stripe"> = { NGN: "paystack", USD: "stripe" }

/** Which money a visitor from this country (ISO code, e.g. "NG") pays in. */
export function currencyForCountry(country: string): BillingCurrency {
  return country.toUpperCase() === "NG" ? "NGN" : "USD"
}

export type Plan = {
  name: string
  monthlyNaira: number
  yearlyNaira: number
  monthlyUsd: number
  yearlyUsd: number
  /** Pass staff: the people visitors can pick, who get arrival emails. */
  staff: number
  /** Pulse scans a month. Infinity means no limit. */
  pulseScans: number
  summary: string
  features: string[]
}

export const PLANS: Record<PlanKey, Plan> = {
  starter: {
    name: "Starter",
    monthlyNaira: 25000,
    yearlyNaira: 250000,
    monthlyUsd: 19,
    yearlyUsd: 190,
    staff: 5,
    pulseScans: 1,
    summary: "For a small office getting set up.",
    features: ["VisualCNS Pass visitor sign-in for up to 5 staff", "Marketing: 1 update a month", "Gaia assistant", "Client portal for your team"],
  },
  business: {
    name: "Business",
    monthlyNaira: 50000,
    yearlyNaira: 500000,
    monthlyUsd: 39,
    yearlyUsd: 390,
    staff: 25,
    pulseScans: 4,
    summary: "For a growing team with a busy front desk.",
    features: ["VisualCNS Pass visitor sign-in for up to 25 staff", "Marketing: 4 updates a month", "Gaia assistant", "Client portal for your team", "Slack, Teams and webhook alerts"],
  },
  pro: {
    name: "Pro",
    monthlyNaira: 200000,
    yearlyNaira: 2000000,
    monthlyUsd: 149,
    yearlyUsd: 1490,
    staff: Infinity,
    pulseScans: Infinity,
    summary: "For larger companies that want everything.",
    features: ["VisualCNS Pass visitor sign-in for unlimited staff", "Marketing: unlimited updates", "Gaia assistant", "Client portal for your team", "Slack, Teams and webhook alerts", "Priority support"],
  },
}
export const PLAN_KEYS: PlanKey[] = ["starter", "business", "pro"]
export const PLAN_INTERVALS: PlanInterval[] = ["monthly", "yearly"]

export function isPlanKey(value: unknown): value is PlanKey {
  return value === "starter" || value === "business" || value === "pro"
}

export function isPlanInterval(value: unknown): value is PlanInterval {
  return value === "monthly" || value === "yearly"
}

/** A plan's price in whole units of the currency (naira or dollars). Paystack and the server use Naira, the default. */
export function planPrice(key: PlanKey, interval: PlanInterval, currency: BillingCurrency = "NGN") {
  const plan = PLANS[key]
  if (currency === "USD") return interval === "yearly" ? plan.yearlyUsd : plan.monthlyUsd
  return interval === "yearly" ? plan.yearlyNaira : plan.monthlyNaira
}

export const naira = (amount: number) => `₦${amount.toLocaleString("en-NG")}`

export function billingMoney(amount: number, currency: BillingCurrency) {
  return currency === "USD" ? `$${amount.toLocaleString("en-US")}` : naira(amount)
}

export function staffLabel(staff: number) {
  return Number.isFinite(staff) ? `Up to ${staff} staff` : "Unlimited staff"
}

/** The smallest plan that covers this many staff. */
export function planForStaff(count: number): PlanKey {
  return PLAN_KEYS.find((key) => count <= PLANS[key].staff) ?? "pro"
}

export const TRIAL_DAYS = 7
/** The plan a new free trial runs on. */
export const TRIAL_TIER = "plan-starter"
/** Trials started before the current plans have no trialTier, and keep the Business allowances they began with. */
export const TRIAL_PLAN: PlanKey = "business"
/** Pass staff on the free plan, once the trial is over. Pass and Gaia keep working; Pulse needs a plan. */
export const FREE_STAFF = 5
/** Pass staff on the Growth Max plan. Its app plan is Pro, which otherwise has no limit. */
export const GROWTH_MAX_STAFF = 50
/** Days things keep working after a missed or cancelled payment. */
export const GRACE_DAYS = 3

const DAY_MS = 24 * 60 * 60 * 1000

export interface Subscription {
  companyId: string
  trialEndsAt?: Timestamp | null
  status?: "trialing" | "active" | "past_due" | "cancelled"
  /** Paid up to here. Things keep working for the grace days after it. */
  paidUntil?: Timestamp | null
  nextPaymentAt?: Timestamp | null
  subscriptionCode?: string
  customerCode?: string
  plan?: PlanKey
  interval?: PlanInterval
  /** The Growth plan bought through the cart, e.g. "growth-max". */
  growthTier?: string
  /** The plan the free trial runs on. Missing on trials from before the current plans. */
  trialTier?: string
  stripeCustomerId?: string
  stripeSubscriptionId?: string
  /** Set when the plan was bought in dollars through Polar. */
  polarCustomerId?: string
  polarSubscriptionId?: string
}

type Stamp = { toMillis: () => number } | null | undefined

export type Access =
  | { state: "trial"; allowed: true; endsAt: number }
  | { state: "active"; allowed: true; endsAt: number }
  | { state: "grace"; allowed: true; endsAt: number }
  | { state: "paused"; allowed: false; endsAt: number }

/** Whether the company's plan is working right now, and until when. */
export function planAccess(billing: { trialEndsAt?: Stamp; paidUntil?: Stamp } | null | undefined, now = Date.now()): Access {
  const paidUntil = billing?.paidUntil?.toMillis() ?? 0
  const trialEndsAt = billing?.trialEndsAt?.toMillis() ?? 0
  if (paidUntil > now) return { state: "active", allowed: true, endsAt: paidUntil }
  if (paidUntil && now < paidUntil + GRACE_DAYS * DAY_MS) return { state: "grace", allowed: true, endsAt: paidUntil + GRACE_DAYS * DAY_MS }
  if (trialEndsAt > now) return { state: "trial", allowed: true, endsAt: trialEndsAt }
  return { state: "paused", allowed: false, endsAt: Math.max(paidUntil, trialEndsAt) }
}

/**
 * The id prefix of the retired eCommerce-only plans, e.g. "ecommerce-pro".
 * No longer sold, but companies already on one keep their store.
 */
export const ECOMMERCE_TIER_PREFIX = "ecommerce"

/**
 * The id prefix of the plans sold now (plan-starter, plan-growth, plan-scale):
 * one plan that covers Marketing, Sites and eCommerce together.
 */
export const PLAN_TIER_PREFIX = "plan"

/** Whether a saved growth tier opens the store: any current plan, or a retired eCommerce one. */
export function isEcommerceTier(tier: string | null | undefined) {
  return typeof tier === "string" && (tier.startsWith(`${PLAN_TIER_PREFIX}-`) || tier.startsWith(`${ECOMMERCE_TIER_PREFIX}-`))
}

/** Whether the company's eCommerce plan is paid for (or still in the grace days). */
export function hasEcommercePlan(billing: { growthTier?: string; paidUntil?: Stamp; trialEndsAt?: Stamp } | null | undefined, now = Date.now()) {
  const access = planAccess(billing, now)
  if (access.state !== "active" && access.state !== "grace") return false
  return isEcommerceTier(billing?.growthTier)
}

/** Whether the company is on a paid Enterprise plan (Pro, Max or Ultra), or still in its grace days. */
export function hasEnterprisePlan(billing: { growthTier?: string; paidUntil?: Stamp; trialEndsAt?: Stamp } | null | undefined, now = Date.now()) {
  const access = planAccess(billing, now)
  if (access.state !== "active" && access.state !== "grace") return false
  return /^growth-(pro|max|ultra)\b/.test(billing?.growthTier ?? "")
}

/** The plan whose allowances apply now: the paid plan, or the trial plan. */
export function currentPlan(billing: { plan?: string; paidUntil?: Stamp; trialEndsAt?: Stamp } | null | undefined, now = Date.now()): PlanKey {
  const access = planAccess(billing, now)
  if ((access.state === "active" || access.state === "grace") && isPlanKey(billing?.plan)) return billing.plan
  return TRIAL_PLAN
}

/** The limits of the plan a company is on now, the free plan's when nothing is running, or null on an older plan, which keeps its own rules. */
export function planLimits(billing: { growthTier?: string; trialTier?: string; paidUntil?: Stamp; trialEndsAt?: Stamp } | null | undefined, now = Date.now()): PlanLimits | null {
  const access = planAccess(billing, now)
  if (access.state === "paused") return FREE_LIMITS
  return PLAN_LIMITS[(access.state === "trial" ? billing?.trialTier : billing?.growthTier) ?? ""] ?? null
}

/** The free trial has Starter's AI limits for its week, and a week's worth of its leads. */
const TRIAL_LIMITS = { session: PLAN_LIMITS[TRIAL_TIER].session, week: PLAN_LIMITS[TRIAL_TIER].week, leads: 250 }
/** Older and Enterprise plans get the AI limits and leads of the current plan closest to them. */
const CLOSEST_LIMITS: Record<PlanKey, PlanLimits> = { starter: PLAN_LIMITS["plan-starter"], business: PLAN_LIMITS["plan-growth"], pro: PLAN_LIMITS["plan-scale"] }

/** The AI a company can use every 5 hours and every week, and its new leads each month. Every company has these, whatever its plan. */
export function usageLimits(billing: { plan?: string; growthTier?: string; trialTier?: string; paidUntil?: Stamp; trialEndsAt?: Stamp } | null | undefined, now = Date.now()): { session: number | null; week: number; leads: number } {
  const { state } = planAccess(billing, now)
  if (state === "trial") return TRIAL_LIMITS
  const { session, week, leads } = planLimits(billing, now) ?? CLOSEST_LIMITS[currentPlan(billing, now)]
  return { session, week, leads }
}

/** How many Pass staff a company may have right now. */
export function staffLimit(billing: { plan?: string; growthTier?: string; trialTier?: string; paidUntil?: Stamp; trialEndsAt?: Stamp } | null | undefined, now = Date.now()): number {
  const access = planAccess(billing, now)
  if (access.state === "paused") return FREE_STAFF
  const limits = planLimits(billing, now)
  if (limits) return limits.seats
  const staff = PLANS[currentPlan(billing, now)].staff
  if ((access.state === "active" || access.state === "grace") && billing?.growthTier === "growth-max") return Math.min(staff, GROWTH_MAX_STAFF)
  return staff
}

export function daysLeft(until: number, now = Date.now()) {
  return Math.max(0, Math.ceil((until - now) / DAY_MS))
}
