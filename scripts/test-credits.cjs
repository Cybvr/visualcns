const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")

// Run the real credit code against an in-memory Firestore: node scripts/test-credits.cjs
const docs = {}
const ref = (name, id) => {
  const key = name + "/" + id
  return { key, get: async () => ({ data: () => docs[key] }), set: async value => write(key, value) }
}
const write = (key, value) => {
  const next = { ...docs[key] }
  for (const [field, item] of Object.entries(value)) next[field] = item?.add ? (next[field] || 0) + item.add : item
  docs[key] = next
}
const db = {
  collection: name => ({ doc: id => ref(name, id) }),
  runTransaction: fn => {
    let wrote = false
    return fn({
      get: async at => { assert(!wrote, "Firestore needs reads before writes"); return { data: () => docs[at.key] } },
      set: (at, value) => { wrote = true; write(at.key, value) },
    })
  },
}
const people = { verified: { email: "a@example.org", emailVerified: true }, unverified: { email: "b@example.org", emailVerified: false } }
const modules = {
  "firebase-admin/firestore": { FieldValue: { increment: add => ({ add }), serverTimestamp: () => "now" } },
  "@/lib/firebase-admin": { adminServices: () => ({ db, auth: { getUser: async uid => people[uid] } }) },
}
function load(name) {
  if (modules[name]) return modules[name]
  if (!name.startsWith("@/")) return require(name)
  const js = ts.transpileModule(fs.readFileSync(name.slice(2) + ".ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
  const out = (modules[name] = {})
  new Function("exports", "require", js)(out, load)
  return out
}
const { AiMeter, textCost, imageCost } = load("@/lib/server/ai-meter")
const credits = load("@/lib/server/credits")
const { usageLimits } = load("@/lib/subscription")
const at = ms => ({ toMillis: () => Date.now() + ms })
const DAY = 86_400_000
const near = (actual, expected) => assert(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`)

async function test() {
  // What each plan gets
  assert.deepEqual(usageLimits(undefined), { session: 50, week: 125, leads: 25 })
  assert.deepEqual(usageLimits({ trialTier: "plan-starter", trialEndsAt: at(DAY) }), { session: 1000, week: 2500, leads: 250 })
  for (const [tier, amount] of [["starter", [1000, 2500]], ["growth", [3200, 8000]], ["scale", [null, 18_750]]]) {
    const { session, week } = usageLimits({ growthTier: "plan-" + tier, paidUntil: at(DAY) })
    assert.deepEqual([session, week], amount)
  }
  assert.equal(usageLimits({ plan: "business", paidUntil: at(DAY) }).week, 8000)
  assert.equal(usageLimits({ growthTier: "plan-scale", paidUntil: at(-30 * DAY) }).week, 125)

  // What AI costs
  near(textCost({ model: "anthropic/claude-sonnet-5.6", usage: { cost: 0.021 }, output: [{ type: "web_search_call" }] }), 0.021)
  near(textCost({ model: "gpt-6-luna", usage: { input_tokens: 1_000, output_tokens: 1_000 } }), 0.0006)
  near(textCost({ model: "gpt-6-luna-2026", usage: { input_tokens: 1_000, input_tokens_details: { cached_tokens: 1_000 }, output_tokens: 0 }, output: [{ type: "web_search_call", action: { type: "search" } }, { type: "web_search_call", action: { type: "open_page" } }] }), 0.01001)
  near(textCost({ model: "gpt-6-luna", usage: { input_tokens: 300_000, output_tokens: 0 } }), 0.06)
  near(imageCost({ input_tokens: 100, output_tokens: 200 }), 0.0065)

  // Small calls add up before they're rounded
  const usage = () => docs["creditUsage/acme_limits"]
  const meter = new AiMeter()
  for (let call = 0; call < 5; call++) { meter.text({ model: "gpt-6-luna", usage: { input_tokens: 1_000, output_tokens: 200 } }); await meter.charge(db, "acme") }
  assert.equal(usage().week.used, 1)
  await meter.charge(db, "acme")
  assert.equal(usage().week.used, 1)

  // The plan's own go first, then bought ones; old bought credits are worth 20
  const take = (billing, amount) => db.runTransaction(tx => credits.takeCredits(tx, db, "acme", billing, amount))
  write("creditBalance/acme", { extra: 10 })
  assert.equal(await credits.extraCredits(db, "acme"), 200)
  await credits.spendCredits(db, "acme", 99)
  assert.equal(usage().session.used, 50)
  assert.equal(usage().week.used, 50)
  assert.equal(docs["creditBalance/acme"].extra, 150)
  assert.equal((await take(undefined, 800)).ok, false)
  assert.equal(await credits.extraCredits(db, "acme"), 150)
  assert.equal(await credits.creditProblem(db, "acme", "verified"), "")
  assert.match(await credits.creditProblem(db, "acme", "verified", 800), /more AI than your plan includes/)
  assert.match(await credits.creditProblem(db, "acme", "unverified"), /Verify your email/)

  // The 5-hour limit, and fresh again once its time is up
  await credits.spendCredits(db, "acme", 150)
  assert.equal(await credits.extraCredits(db, "acme"), 0)
  assert.match(await credits.creditProblem(db, "acme", "verified"), /reached your 5-hour limit. It resets in 5 hours/)
  usage().session.startedAt -= 5 * 3_600_000
  assert.equal(await credits.creditProblem(db, "acme", "verified"), "")
  assert.equal((await credits.limitsUsed(db, "acme", undefined)).session.percent, 0)

  // Work already done goes on the weekly limit, which then stops everything until it resets
  await credits.spendCredits(db, "acme", 9_999)
  assert.equal(usage().week.used, 125)
  assert.match(await credits.creditProblem(db, "acme", "verified"), /reached your weekly limit. It resets in 7 days/)
  await db.runTransaction(tx => credits.addBoughtCredits(tx, db, "acme", { credits: 2500, creditUnit: 2 }))
  assert.equal(await credits.creditProblem(db, "acme", "verified"), "")
  usage().week.startedAt -= 7 * DAY
  assert.equal((await credits.limitsUsed(db, "acme", undefined)).week.percent, 0)

  // A paid plan at its 5-hour limit can still chat; Scale has no 5-hour limit
  write("visitorBilling/paid", { growthTier: "plan-starter", paidUntil: at(DAY) })
  await credits.spendCredits(db, "paid", 1000)
  const status = await credits.creditStatus(db, "paid", "verified")
  assert.match(status.problem, /5-hour/)
  assert(status.chatUntil > Date.now())
  await credits.spendCredits(db, "paid", 1500)
  assert.equal((await credits.creditStatus(db, "paid", "verified")).chatUntil, null)
  const scale = { growthTier: "plan-scale", paidUntil: at(DAY) }
  write("visitorBilling/big", scale)
  await credits.spendCredits(db, "big", 18_000)
  assert.equal(await credits.creditProblem(db, "big", "verified"), "")
  assert.equal((await credits.limitsUsed(db, "big", scale)).session, null)

  // Leads
  const hold = await credits.holdLeads(db, "acme", 24)
  assert.equal(hold.taken, 24)
  assert.equal((await credits.holdLeads(db, "acme", 24)).taken, 1)
  assert.equal((await credits.holdLeads(db, "acme", 1)).ok, false)
  await hold.giveBack(20)
  assert.equal(await credits.leadsUsed(db, "acme"), 5)
  console.log("Credit tests passed.")
}
test().catch(error => { console.error(error); process.exitCode = 1 })
