// Runs the real campaign-run code against an in-memory Firestore, with pretend steps: node scripts/test-campaign-run.cjs
const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")

const docs = new Map()
const GONE = Symbol("gone")
const get = (data, path) => path.split(".").reduce((at, key) => at?.[key], data)
const snapshot = ref => ({ ref, id: ref.id, exists: docs.has(ref.path), data: () => structuredClone(docs.get(ref.path)), get: path => get(docs.get(ref.path), path) })
function put(path, patch, base) {
  const next = structuredClone(base)
  for (const [key, value] of Object.entries(patch)) {
    const keys = key.split("."), last = keys.pop()
    const at = keys.reduce((now, part) => (now[part] ??= {}), next)
    if (value === GONE) delete at[last]; else at[last] = value
  }
  docs.set(path, next)
}
const refOf = path => ({ path, id: path.split("/").at(-1), get: async () => snapshot(refOf(path)), collection: name => collection(`${path}/${name}`) })
const collection = path => ({
  doc: id => refOf(`${path}/${id}`),
  where: (field, op, value) => ({ get: async () => ({ docs: [...docs.keys()].filter(key => key.startsWith(path + "/")).map(refOf).map(snapshot).filter(item => op === "in" ? value.includes(item.get(field)) : item.get(field) === value) }) }),
})
const db = {
  collection,
  runTransaction: async fn => {
    let wrote = false
    return fn({
      get: async ref => { assert(!wrote, "Firestore needs reads before writes"); return snapshot(ref) },
      set: (ref, value, options) => { wrote = true; put(ref.path, value, options?.merge ? docs.get(ref.path) ?? {} : {}) },
      update: (ref, value) => { wrote = true; assert(docs.has(ref.path)); put(ref.path, value, docs.get(ref.path)) },
    })
  },
}

let flow = {}, calls = [], told = [], home = [], answer = null, during = null
const results = {
  research: { summary: "Sells bread" }, competitors: { competitors: [{ name: "Semrush", url: "semrush.com" }] },
  audiences: [{ name: "Cafes" }], customers: [{ id: "c", name: "Bean There" }], emails: [{ subject: "Hi" }],
  social: { posts: [{ title: "Post" }] }, ads: [{ headline: "Ad" }], articles: { ids: ["a"] },
}
const modules = {
  "firebase-admin/firestore": { FieldValue: { delete: () => GONE, serverTimestamp: () => "now" } },
  "@/app/api/marketing/route": { POST: async request => {
    const body = await request.json()
    calls.push({ ...body, uid: load("@/lib/server/acting-user").actingUser(request) })
    await during?.()
    const special = answer?.(body)
    if (special) return special
    if (body.action !== "pictures") flow = { ...flow, [body.step]: results[body.step] }
    return Response.json({ flow })
  } },
  "@/lib/server/gaia-home": { tellHome: async (_, place, news) => { home.push({ chatId: place.chatId, ...news }) } },
  "@/lib/server/gaia-chats": { companyChats: (_, uid, companyId) => collection(`chats/${uid}/${companyId}`) },
  "@/lib/server/push": { notify: async (_, uid, message) => { told.push({ uid, ...message }) } },
}
function load(name) {
  if (modules[name]) return modules[name]
  if (!name.startsWith("@/")) return require(name)
  const js = ts.transpileModule(fs.readFileSync(name.slice(2) + ".ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const out = (modules[name] = {})
  new Function("exports", "require", js)(out, load)
  return out
}
const runs = load("@/lib/server/campaign-runs")

// What the server does with each hand-over: answer at once, work afterwards.
let queue = []
globalThis.fetch = async (url, init) => {
  assert.equal(String(url), "https://app.test/api/marketing/run")
  const { id, token } = JSON.parse(init.body)
  const run = await runs.claimCampaignRun(db, id, token)
  if (!run) return new Response(null, { status: 409 })
  queue.push(() => runs.advanceCampaignRun(db, "https://app.test", id, run))
  return new Response(null, { status: 202 })
}
const work = async () => { while (queue.length) await queue.shift()() }
const CHAT = "chats/me/co/chat"
const chat = () => docs.get(CHAT)
const reset = () => { docs.clear(); flow = {}; calls = []; told = []; home = []; answer = null; during = null; queue = []; docs.set(CHAT, { title: "T", messages: [{ id: "1", role: "user", content: "Go" }] }) }
const start = (step = "research", args = {}) => runs.startCampaignRun(db, "https://app.test", { uid: "me", companyId: "co", chatId: "chat", projectId: "p", page: "/x", step, args, title: "Go" })

async function test() {
  console.error = () => {}
  // To the end by itself, with every result in the chat and one notification
  reset()
  assert.equal((await start("research", { website: "bread.com" })).label, "Reading bread.com")
  assert.equal(chat().run.label, "Reading bread.com")
  await assert.rejects(start("research", { skip: true }), /still running/)
  // Asked again while it runs: the same run, not a second one
  assert.equal((await start()).id, chat().run.id)
  assert.equal(await runs.campaignBusy(db, "co", "p"), true)
  await work()
  assert.deepEqual(calls.filter(call => call.action === "run").map(call => call.step), Object.keys(results))
  assert.deepEqual(calls.filter(call => call.action === "pictures").map(call => call.step), ["social", "ads", "articles"])
  assert(calls.every(call => call.uid === "me" && call.projectId === "p"))
  assert.equal(calls[0].website, "bread.com")
  assert.equal(calls[1].website, undefined)
  assert.equal(chat().messages.length, 10)
  assert(chat().messages.slice(1, -1).every(line => line.id.startsWith("later-") && line.runStep.ok))
  assert.equal(chat().messages.at(-1).content, "Your campaign is ready.")
  assert.deepEqual(chat().messages.slice(1, -1).map(line => line.runStep.more), Array(8).fill(true))
  assert.match(chat().messages[2].content, /Found 1 competitor: Semrush/)
  assert.equal(chat().run, undefined)
  assert.equal(chat().unread, true)
  assert.equal(chat().task, undefined)
  assert.deepEqual(told.map(item => item.title), ["Your campaign is ready"])
  assert.deepEqual(home, [{ chatId: "chat", content: "Your campaign is ready.", state: "done" }])
  assert.equal(await runs.campaignBusy(db, "co", "p"), false)

  // A failing step is tried once more, then asks
  reset()
  answer = body => body.step === "audiences" ? Response.json({ error: "Network error." }, { status: 502 }) : null
  await start(); await work()
  assert.equal(calls.filter(call => call.step === "audiences").length, 2)
  assert.deepEqual(chat().messages.at(-1).choices.options, ["Try again", "Skip"])
  assert.equal(chat().messages.at(-1).runStep.ok, false)
  assert.equal(chat().run, undefined)
  assert.equal(told.length, 1)
  assert.equal(home[0].state, "needs")
  // Skipping carries on
  answer = null
  await start("audiences", { skip: true })
  await queue.shift()()
  assert.equal(calls.at(-1).action, "skip")
  await work()
  assert.equal(chat().messages.at(-1).content, "Your campaign is ready.")

  // Pictures that can't be made are given up on, and the run goes on
  reset()
  answer = body => body.action === "pictures" && !body.none ? new Response("{}", { status: 500 }) : null
  await start(); await work()
  assert.equal(calls.filter(call => call.action === "pictures" && call.step === "social").length, 3)
  assert.equal(chat().messages.length, 10)
  assert.equal(chat().messages.at(-1).content, "Your campaign is ready.")

  // Out of AI: not tried again
  reset()
  answer = () => Response.json({ error: "You've reached your weekly limit." }, { status: 402 })
  await start(); await work()
  assert.equal(calls.length, 1)
  assert.equal(chat().messages.at(-1).choices, undefined)

  // Nothing found asks too
  reset()
  answer = body => body.step === "competitors" ? Response.json({ flow: { ...flow, competitors: { competitors: [] } } }) : null
  await start(); await work()
  assert.match(chat().messages.at(-1).content, /didn’t find anything/)

  // Stop: said at once, the step under way is saved, and nothing follows
  reset()
  during = async () => {
    await runs.stopCampaignRun(db, refOf(CHAT))
    assert.equal(chat().run, undefined)
    assert.match(chat().messages.at(-1).content, /^Stopped/)
  }
  await start(); await work()
  assert.equal(calls.length, 1)
  assert.equal(chat().messages.at(-1).runStep.number, 1)
  assert.equal(chat().run, undefined)
  assert.equal(told.length, 0)
  // Continue after that
  during = null
  await start("competitors"); await work()
  assert.equal(chat().messages.at(-1).content, "Your campaign is ready.")
  // Continue while the step is still under way: it isn't done twice
  reset()
  during = async () => { during = null; await runs.stopCampaignRun(db, refOf(CHAT)); await start() }
  await start(); await work()
  assert.equal(calls.filter(call => call.step === "research").length, 1)
  assert.equal(chat().messages.at(-1).content, "Your campaign is ready.")

  // Chat deleted half way
  reset()
  during = async () => { docs.delete(CHAT) }
  await start(); await work()
  assert.equal(calls.length, 1)
  assert.equal(docs.has(CHAT), false)

  // Cut off: left alone while it may still be working, then picked up once, then asks
  reset()
  await start(); queue = []
  await runs.reviveCampaignRuns(db, "https://app.test", "me")
  assert.equal(queue.length, 0)
  const key = [...docs.keys()].find(path => path.startsWith("campaignRuns/"))
  docs.get(key).beatAt -= 7 * 60_000
  await runs.reviveCampaignRuns(db, "https://app.test", "me")
  assert.equal(queue.length, 1)
  queue = []
  docs.get(key).beatAt -= 7 * 60_000
  await runs.reviveCampaignRuns(db, "https://app.test")
  assert.match(chat().messages.at(-1).content, /cut off twice/)
  assert.equal(chat().run, undefined)
  // An old hand-over can't start anything
  assert.equal(await runs.claimCampaignRun(db, key.split("/")[1], "old"), null)
  console.log("Campaign run tests passed.")
}
test().catch(error => { console.log(error); process.exitCode = 1 })
