// Exercise the real route and OpenAI Responses SDK without spending credits.
const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")
const calls = []
const pictures = []
let charges = 0
let asksForPicture = 0
let credit = null
let status = { problem: "", chatUntil: null }
process.env.OPENROUTER_API_KEY = "router"
const mocks = {
  "@/lib/gaia-later": { REPEATS: [], validTimeZone: () => "UTC" },
  "firebase-admin/app": { getApps: () => [{}] },
  "firebase-admin/auth": { getAuth: () => ({ verifyIdToken: async () => ({ uid: "member" }) }) },
  "firebase-admin/firestore": { getFirestore: () => ({
    collection: () => ({ doc: () => ({ get: async () => ({ data: () => ({ role: "member", companyId: "company" }) }) }) }),
  }) },
  "@/lib/company-membership": { worksAt: (_, id) => id === "company" },
  "@/lib/server/platform-secrets": {
    getPlatformSecret: async name => name === "OPENAI_API_KEY" ? "native" : "ignored-database-key",
    recordPlatformUsage: async () => {},
  },
  "@/lib/server/platform-knowledge": { platformKnowledge: async () => "" },
  "@/lib/agent/memory": { getApprovedAgentMemories: async () => [] },
  "@/lib/agent/casual": { casualInput: () => null },
  "@/lib/agent/telemetry": { recordAdoptionEvent: async () => {}, startAgentRun: async () => "run", recordAgentModelCall: async () => {}, recordAgentToolEvent: async () => {}, finishAgentRun: async () => {}, inferAgentOutcome: () => "answered" },
  "@/lib/server/credits": { creditProblem: async (db, company, uid, needs = 1) => needs > 1 ? credit : null, creditStatus: async () => status },
  "@/lib/server/ai-meter": { AiMeter: class { text() {} async charge() { charges += 1 } } },
  "@/lib/plans": { IMAGE_CREDITS: 10 },
  "@/lib/agent/registry": { AGENT_TOOL_MANIFEST: {} },
  "@/lib/server/marketing-image": { generateRouterImage: async (key, model, prompt, path) => {
    pictures.push({ key, model: model.id, prompt, path })
    return `https://firebasestorage.googleapis.com/v0/b/bucket/o/${encodeURIComponent(path)}%2F${pictures.length}.png?alt=media&token=t`
  }, generateMarketingImage: async (key, prompt, path) => {
    pictures.push({ key, model: "openai", prompt, path })
    return `https://firebasestorage.googleapis.com/v0/b/bucket/o/${encodeURIComponent(path)}%2F${pictures.length}.png?alt=media&token=t`
  } },
}
function load(path) {
  const output = {}
  const js = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
  new Function("exports", "require", js)(output, name => mocks[name] ?? (["node:crypto", "openai"].includes(name) ? require(name) : {}))
  return output
}
process.env.OPENAI_BASE_URL = "https://api.openai.com/v1"
global.fetch = async (url, init) => {
  calls.push({ url: String(url), auth: new Headers(init.headers).get("authorization"), body: JSON.parse(init.body) })
  if (asksForPicture > 0) {
    const count = asksForPicture
    asksForPicture = 0
    return Response.json({ id: "response", object: "response", output: Array.from({ length: count }, (_, i) => ({ type: "function_call", name: "make_image", call_id: `call${i}`, arguments: JSON.stringify({ title: "A [red] kite", prompt: "A red kite" }) })), usage: { cost: 0.02 } })
  }
  return Response.json({ id: "response", object: "response", output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: "Test reply", annotations: [] }] }], usage: { cost: 0.02 } })
}
const models = mocks["@/lib/agent/models"] = load("lib/agent/models.ts")
mocks["@/lib/usage-limits"] = load("lib/usage-limits.ts")
const route = load("app/api/agent/route.ts")
const post = model => route.POST(new Request("https://example.org/api/agent", {
  method: "POST", headers: { Authorization: "Bearer test" },
  body: JSON.stringify({ model, companyContext: { id: "company" }, messages: [{ role: "user", content: "Review my campaign" }] }),
}))
async function test() {
  const enabled = await import("../next.config.mjs?enabled")
  assert.deepEqual(enabled.default.env, { GAIA_ROUTER_ENABLED: "true" })
  for (const model of [undefined, "gaia", ...Object.keys(models.routerModels)]) {
    const response = await post(model)
    assert.match(await response.text(), /Test reply/)
    const { url, auth, body } = calls.at(-1)
    const routed = models.routerModels[model]
    assert.equal(url, routed ? "https://openrouter.ai/api/v1/responses" : "https://api.openai.com/v1/responses")
    assert.equal(auth, routed ? "Bearer router" : "Bearer native")
    assert.equal(body.tools.at(-1).type, routed ? "openrouter:web_search" : "web_search")
    if (routed) {
      assert.equal(body.model, routed.id)
      assert.equal(body.store, false)
    }
  }
  // Each chat model draws with its own maker's image model if there is one, otherwise with OpenAI's. Pictures are kept under the person's own id, and shown after the words.
  for (const [model, key, drawnBy] of [["gaia", "native", "openai"], ["claude", "native", "openai"], ["gemini", "router", "google/gemini-nano-banana-2.1"], ["qwen", "router", "qwen/qwen-image-3"], ["muse", "router", "meta/muse-image-2"], ["minimax", "router", "minimax/minimax-h3-image"]]) {
    asksForPicture = 1
    pictures.length = 0
    const text = await (await post(model)).text()
    assert.deepEqual(pictures, [{ key, model: drawnBy, prompt: "A red kite", path: "chat-images/member" }])
    assert.match(text, /Test reply\n\n!\[A red kite\]\(https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/bucket\/o\/chat-images%2Fmember%2F1\.png\?alt=media&token=t\)$/)
  }
  assert.ok(charges > 0)
  asksForPicture = 6
  pictures.length = 0
  await (await post("gaia")).text()
  assert.equal(pictures.length, 4)
  // Without the credits, no picture is made and Gaia is told why.
  credit = "Not enough credits"
  asksForPicture = 1
  pictures.length = 0
  assert.doesNotMatch(await (await post("gaia")).text(), /!\[/)
  assert.equal(pictures.length, 0)
  assert.match(JSON.stringify(calls.at(-1).body.input), /Not enough credits/)
  // At the 5-hour limit a paid plan carries on with Gaia V1; at the weekly one it stops.
  status = { problem: "Limit", chatUntil: Date.now() + 3_600_000 }
  assert.match(await (await post("claude")).text(), /5-hour limit reached[^]*Test reply/)
  assert.equal(calls.at(-1).auth, "Bearer native")
  status = { problem: "Limit", chatUntil: null }
  assert.equal((await post("claude")).status, 402)
  status = { problem: "", chatUntil: null }
  const count = calls.length
  assert.equal((await post("__proto__")).status, 400)
  assert.equal((await post("arbitrary/provider")).status, 400)
  delete process.env.OPENROUTER_API_KEY
  const disabled = await import("../next.config.mjs?disabled")
  assert.equal(disabled.default.env.GAIA_ROUTER_ENABLED, "false")
  assert.equal((await post("claude")).status, 503)
  assert.equal(calls.length, count)
  console.log("Gaia model routing tests passed")
}
test().catch(error => { console.error(error); process.exitCode = 1 })
