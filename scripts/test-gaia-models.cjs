// Exercise the real route and OpenAI Responses SDK without spending credits.
const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")
const calls = []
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
  "@/lib/agent/telemetry": { recordAdoptionEvent: async () => {}, startAgentRun: async () => "run", recordAgentModelCall: async () => {}, finishAgentRun: async () => {}, inferAgentOutcome: () => "answered" },
  "@/lib/server/credits": { creditProblem: async () => null },
  "@/lib/server/ai-meter": { AiMeter: class { text() {} async charge() {} } },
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
  return Response.json({ id: "response", object: "response", output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: "Test reply", annotations: [] }] }], usage: { cost: 0.02 } })
}
const models = mocks["@/lib/agent/models"] = load("lib/agent/models.ts")
const route = load("app/api/agent/route.ts")
const post = model => route.POST(new Request("https://example.org/api/agent", {
  method: "POST", headers: { Authorization: "Bearer test" },
  body: JSON.stringify({ model, companyContext: { id: "company" }, messages: [{ role: "user", content: "Review my campaign" }] }),
}))
async function availability() {
  const request = new Request("https://example.org/api/agent", { headers: { Authorization: "Bearer test" } })
  return (await route.GET(request)).json()
}
async function test() {
  assert.deepEqual(await availability(), { available: true })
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
  const count = calls.length
  assert.equal((await post("__proto__")).status, 400)
  assert.equal((await post("arbitrary/provider")).status, 400)
  delete process.env.OPENROUTER_API_KEY
  assert.deepEqual(await availability(), { available: false })
  assert.equal((await post("claude")).status, 503)
  assert.equal(calls.length, count)
  console.log("Gaia model routing tests passed")
}
test().catch(error => { console.error(error); process.exitCode = 1 })
