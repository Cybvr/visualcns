const assert = require("node:assert/strict")
const ts = require("typescript")
const fs = require("node:fs")
const Stripe = require("stripe")

// Run the actual route and settlement code against an in-memory Firestore test double.
process.env.STRIPE_SECRET_KEY = "sk_test_example"
process.env.STRIPE_WEBHOOK_SECRET = "whsec_example"
delete process.env.RESEND_API_KEY
const docs = { "orders/test": { provider: "stripe", stripeSessionId: "cs_test", credits: 125, companyId: "company", currency: "USD", total: 10, status: "pending" } }
let grants = 0
const db = {
  collection: name => ({doc: id => ({id, key: name + "/" + id, get: async () => ({data: () => docs[name + "/" + id]})})}),
  runTransaction: fn => fn({
    get: async ref => ({exists: !!docs[ref.key], data: () => docs[ref.key]}),
    set(ref, value) {
      if (ref.key === "creditBalance/company") grants++
      docs[ref.key] = {...docs[ref.key], ...value}
    },
    update(ref, value) { this.set(ref, value) },
    create(ref, value) { assert(!docs[ref.key]); this.set(ref, value) },
  }),
}
const modules = {
  "@/lib/firebase-admin": {adminServices: () => ({ db })},
  "@/lib/server/discounts": {}, "@/lib/server/growth-subscriptions": {}, "@/lib/server/paystack": {},
}
function load(name) {
  if (!name.startsWith("@/")) return require(name)
  if (modules[name]) return modules[name]
  const code = fs.readFileSync(name.slice(2) + ".ts", "utf8")
  const js = ts.transpileModule(code, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true}}).outputText
  const out = modules[name] = {}
  new Function("exports", "require", js)(out, load)
  return out
}
const { POST } = load("@/app/api/billing/stripe/webhook/route")
async function send(type, object, expected = 200, secret = process.env.STRIPE_WEBHOOK_SECRET) {
  const payload = JSON.stringify({id:"evt_test", type, data: { object }})
  const signature = Stripe.webhooks.generateTestHeaderString({payload, secret})
  const result = await POST(new Request("https://example.org", {method:"POST", body:payload, headers: {"stripe-signature":signature}}))
  assert.equal(result.status, expected)
}
async function test() {
  const session = {mode:"payment", payment_status:"paid", currency:"usd", id:"cs_test", metadata:{kind:"credits", orderId:"test"}, amount_total:1000}
  const completed = "checkout.session.completed"
  await send(completed, session, 400, "wrong")
  await send(completed, {...session, payment_status:"unpaid"})
  await send(completed, {...session, amount_total:1}, 500)
  assert.equal(grants, 0)
  await send(completed, session)
  await send("checkout.session.async_payment_succeeded", session)
  assert.equal(grants, 1)
  const metadata = {kind:"visualcns", companyId:"company", cents:"1500", serviceId:"plan-starter"}
  const invoice = {id:"in_test", status:"paid", currency:"usd", amount_paid:1500, customer:"cus_test",
    parent:{subscription_details:{subscription:"sub_test",metadata}}, lines:{data:[{period:{end:2000000000}}]}}
  await send("invoice.paid", invoice)
  await send("invoice.paid", invoice)
  const billing = () => docs["visitorBilling/company"]
  assert.equal(billing().paidUntil.toMillis(), 2000000000000)
  await send("customer.subscription.deleted", {id:"sub_test",metadata,status:"canceled"})
  assert.equal(billing().status, "cancelled")
  console.log("Stripe webhook tests passed")
}
test().catch(error => { console.error(error); process.exitCode = 1 })
