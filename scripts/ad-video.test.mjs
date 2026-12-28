import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { test } from "node:test"
import { initializeApp, deleteApp } from "firebase-admin/app"
import { getFirestore } from "firebase-admin/firestore"
import ts from "typescript"

const require = createRequire(import.meta.url)

// Exercise the real route, project lookup and credit transaction without contacting a video provider.
test("only explicit video requests queue a job and spend video credits", async () => {
  assert.match(process.env.FIRESTORE_EMULATOR_HOST || "", /^(localhost|127\.0\.0\.1):\d+$/)
  const app = initializeApp({ projectId: "demo-ad-video" })
  const db = getFirestore(app)
  const companyId = crypto.randomUUID()
  const projectId = crypto.randomUUID()
  const flow = db.collection("marketingFlows").doc(projectId)
  const pending = []
  const imports = {
    "next/server": { after: fn => pending.push(fn) },
    "@/lib/server/marketing-caller": { resolveCaller: async () => ({ db, companyId, uid: "viewer" }) },
    "@/lib/server/platform-ai": { platformAiKeys: async () => ({ firecrawl: "test", openai: "test" }) },
    "@/lib/server/marketing-flow": { runFlowStep: async keys => { keys.meter.text({ model: "gpt-6-luna", usage: { input_tokens: 10_000, output_tokens: 4_000 } }); return ["first", "second"].map(id => ({ id, headline: id, text: id, cta: "Go" })) } },
    "@/lib/server/platform-secrets": { getPlatformSecret: async () => "test", recordPlatformUsage: async () => {} },
    "@/lib/server/paystack": { ensureSubscription: async () => ({}) },
    "@/lib/subscription": { planLimits: () => ({}), usageLimits: () => ({ session: 1000, week: 1000, leads: 10 }), planAccess: () => ({ state: "active", allowed: true }) },
    "@/lib/server/marketing-image": {}, "@/lib/server/email-finder": {}, "@/lib/server/marketing-articles": {},
    "@/lib/server/marketing-guest": {}, "@/lib/firebase-admin": {},
  }
  function load(name) {
    if (imports[name]) return imports[name]
    if (!name.startsWith("@/")) return require(name)
    const source = readFileSync(name.slice(2) + ".ts", "utf8")
    const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
    const exports = {}
    new Function("exports", "require", outputText)(exports, load)
    return imports[name] = exports
  }
  try {
    const { POST } = load("@/app/api/marketing/route")
    const { VIDEO_CREDITS } = load("@/lib/plans")
    const creditsUsed = async () => (await db.collection("creditUsage").doc(`${companyId}_limits`).get()).get("week.used")
    const { AD_VIDEO_JOBS } = load("@/lib/server/marketing-video")
    const call = (action, id) => POST(new Request("http://localhost", { method: "POST", body: JSON.stringify({ companyId, projectId, action, step: "ads", id }) }))
    await db.collection("marketingProjects").doc(projectId).set({ companyId, flowId: projectId })
    await flow.set({ flow: { website: "example.com", social: { posts: [] } } })
    assert.equal((await call("run")).status, 200)
    assert.equal(pending.length, 0)
    assert.equal(await creditsUsed(), 3)
    // Missing ads are checked after the credit gate, so test while funded.
    assert.equal((await call("generate-video", "removed")).status, 404)
    const responses = await Promise.all([call("generate-video", "second"), call("generate-video", "second")])
    assert.deepEqual(responses.map(r => r.status), [200, 200])
    assert.equal(pending.length, 1)
    const ads = (await flow.get()).get("flow.ads")
    assert.equal(ads[0].videoId, undefined)
    const job = await db.collection(AD_VIDEO_JOBS).doc(ads[1].videoId).get()
    assert.equal(job.get("adId"), "second")
    assert.equal(job.get("flowPath"), flow.path)
    assert.equal((await call("generate-video", "first")).status, 402)
    assert.equal(await creditsUsed(), 3 + VIDEO_CREDITS)
    assert.equal(pending.length, 1)
  } finally { await deleteApp(app) }
})
