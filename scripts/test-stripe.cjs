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
  if (name === "stripe" && modules.stripe) return modules.stripe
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
  // Bought before credits changed size: 125 old credits are 2,500 now.
  assert.equal(docs["creditBalance/company"].extra, 2500)
  assert.equal(docs["creditBalance/company"].unit, 2)
  const metadata = {kind:"visualcns", companyId:"company", cents:"1500", serviceId:"plan-starter"}
  const invoice = {id:"in_test", status:"paid", currency:"usd", amount_paid:1500, customer:"cus_test",
    parent:{subscription_details:{subscription:"sub_test",metadata}}, lines:{data:[{period:{end:2000000000}}]}}
  await send("invoice.paid", invoice)
  await send("invoice.paid", invoice)
  const billing = () => docs["visitorBilling/company"]
  assert.equal(billing().paidUntil.toMillis(), 2000000000000)
  await send("customer.subscription.deleted", {id:"sub_test",metadata,status:"canceled"})
  assert.equal(billing().status, "cancelled")
  const { creditPacks } = load("@/lib/credit-packs")
  assert.deepEqual(creditPacks("USD").map(p => p.amount), [3, 10, 20, 50, 100])
  assert.deepEqual(creditPacks("USD").map(p => p.credits), [750, 2500, 5000, 12500, 25000])
  assert.deepEqual(creditPacks("NGN").map(p => p.amount), [5000, 10000, 25000, 50000])
  let params
  class MockStripe {
    checkout = { sessions: { create: async input => {
      params = input
      return input.ui_mode === "elements" ? { client_secret: "cs_fake" } : { url: "https://checkout.stripe.com" }
    } } }
  }
  modules.stripe = MockStripe
  delete modules["@/lib/server/stripe"]
  const api = load("@/lib/server/stripe")
  const pack = {credits:38, usd:3}
  const input = {successUrl:"https://example.org/usage?paid=stripe",email:"buyer@example.org",metadata:{kind:"credits",orderId:"test"}}
  await api.stripeCreditCheckout(pack, {...input, embedded:true, customer:"cus_test"})
  assert.equal(params.ui_mode, "elements")
  assert.equal(params.line_items[0].price_data.unit_amount, 300)
  assert.equal(params.return_url, input.successUrl)
  assert.equal(params.success_url, undefined)
  assert.equal(params.customer, "cus_test")
  assert.equal(params.customer_email, undefined)
  await api.stripeCreditCheckout(pack, input)
  assert.equal(params.success_url, input.successUrl)
  assert.equal(params.ui_mode, undefined)
  modules["@/lib/server/marketing-caller"] = {resolveCaller: async () => ({db, uid:"buyer", companyId:"company"})}
  modules["@/lib/server/credit-customer"] = {creditCustomer: async () => "cus_test"}
  // The checkout page reopens the buyer's own order, and only while it can still be paid.
  const orderId = "abcdefghij0123456789"
  const credits = load("@/app/api/billing/credits/route")
  const order = docs["orders/" + orderId] = {provider:"stripe", stripeSessionId:"cs_test", credits:38, companyId:"company", uid:"buyer", email:"buyer@example.org", total:3, status:"pending"}
  let stripeStatus = "open"
  api.stripeClient = () => ({checkout:{sessions:{retrieve: async id => ({id, status:stripeStatus, client_secret:"cs_fake"})}}})
  const reopen = async () => {
    const result = await credits.POST(new Request("https://example.org", {method:"POST",body:JSON.stringify({companyId:"company",orderId,reopen:true})}))
    return {status:result.status, ...(await result.json().then(data => ({data})))}
  }
  assert.equal((await reopen()).data.clientSecret, "cs_fake")
  stripeStatus = "expired"
  assert.equal((await reopen()).data.clientSecret, null)
  order.status = "paid"
  assert.equal((await reopen()).data.paid, true)
  order.uid = "someone-else"
  assert.equal((await reopen()).status, 404)
  const cards = load("@/app/api/billing/credit-cards/route")
  api.stripeClient = () => ({customers:{listPaymentMethods: async () => ({data:[{id:"pm_mine"}]})}})
  for (const action of ["remove","default"]) {
    const result = await cards.POST(new Request("https://example.org", {method:"POST",body:JSON.stringify({companyId:"company",action,id:"pm_foreign"})}))
    assert.equal(result.status,404)
  }
  console.log("Stripe webhook, checkout, reopen and card ownership tests passed")
}
test().catch(error => { console.error(error); process.exitCode = 1 })
