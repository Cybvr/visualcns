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
const { monthlyLimits } = load("@/lib/subscription")
const at = ms => ({ toMillis: () => Date.now() + ms })
const DAY = 86_400_000
const near = (actual, expected) => assert(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`)

async function test() {
  // What each plan gets
  assert.deepEqual(monthlyLimits(undefined), { credits: 500, leads: 25 })
  assert.deepEqual(monthlyLimits({ trialTier: "plan-starter", trialEndsAt: at(DAY) }), { credits: 2500, leads: 250 })
  for (const [tier, amount] of [["starter", 10_000], ["growth", 32_000], ["scale", 75_000]]) {
    assert.equal(monthlyLimits({ growthTier: "plan-" + tier, paidUntil: at(DAY) }).credits, amount)
  }
  assert.equal(monthlyLimits({ plan: "business", paidUntil: at(DAY) }).credits, 32_000)
  assert.equal(monthlyLimits({ growthTier: "plan-scale", paidUntil: at(-30 * DAY) }).credits, 500)

  // What AI costs
  near(textCost({ model: "anthropic/claude-sonnet-5.6", usage: { cost: 0.021 }, output: [{ type: "web_search_call" }] }), 0.021)
  near(textCost({ model: "gpt-6-luna", usage: { input_tokens: 1_000, output_tokens: 1_000 } }), 0.0006)
  near(textCost({ model: "gpt-6-luna-2026", usage: { input_tokens: 1_000, input_tokens_details: { cached_tokens: 1_000 }, output_tokens: 0 }, output: [{ type: "web_search_call", action: { type: "search" } }, { type: "web_search_call", action: { type: "open_page" } }] }), 0.01001)
  near(textCost({ model: "gpt-6-luna", usage: { input_tokens: 300_000, output_tokens: 0 } }), 0.06)
  near(imageCost({ input_tokens: 100, output_tokens: 200 }), 0.0065)

  // Small calls add up before they're rounded
  const usage = () => Object.entries(docs).find(([key]) => key.startsWith("creditUsage/acme_"))?.[1]
  const meter = new AiMeter()
  for (let call = 0; call < 5; call++) { meter.text({ model: "gpt-6-luna", usage: { input_tokens: 1_000, output_tokens: 200 } }); await meter.charge(db, "acme") }
  assert.equal(usage().count, 1)
  await meter.charge(db, "acme")
  assert.equal(usage().count, 1)

  // The month's credits go first, then bought ones; old bought credits are worth 20
  write("creditBalance/acme", { extra: 10 })
  assert.equal(await credits.extraCredits(db, "acme"), 200)
  await credits.spendCredits(db, "acme", 549)
  assert.equal(usage().count, 500)
  assert.equal(docs["creditBalance/acme"].extra, 150)
  assert.equal(await credits.extraCredits(db, "acme"), 150)
  assert.deepEqual(await db.runTransaction(tx => credits.takeCredits(tx, db, "acme", undefined, 800)), { ok: false, left: 150 })
  assert.equal(await credits.extraCredits(db, "acme"), 150)
  assert.equal(await credits.creditProblem(db, "acme", "verified"), "")
  assert.match(await credits.creditProblem(db, "acme", "verified", 800), /about 800 AI credits and you have 150/)
  assert.match(await credits.creditProblem(db, "acme", "unverified"), /Verify your email/)
  await credits.spendCredits(db, "acme", 9_999)
  assert.equal(await credits.extraCredits(db, "acme"), 0)
  assert.match(await credits.creditProblem(db, "acme", "verified"), /used all your AI credits/)
  await db.runTransaction(tx => credits.addBoughtCredits(tx, db, "acme", { credits: 2500, creditUnit: 2 }))
  assert.equal(await credits.extraCredits(db, "acme"), 2500)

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
