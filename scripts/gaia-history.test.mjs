import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"
import { test } from "node:test"

const require = createRequire(import.meta.url)
const testTools = createRequire(path.join(process.env.PORTAL_TEST_TOOLS || process.cwd(), "package.json"))
const { initializeTestEnvironment, assertFails } = testTools("@firebase/rules-unit-testing")
const { doc, getDocFromServer } = testTools("firebase/firestore")
const ts = require("typescript")

// Run the real route and authorization functions against the emulator. Only token verification is stubbed.
function loadSource(file, imports) {
  const source = fs.readFileSync(file, "utf8")
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const exports = {}
  new Function("exports", "require", outputText)(exports, (id) => imports[id] ?? require(id))
  return exports
}

test("private Gaia chats stay with their user and workspace", async () => {
  const emulator = process.env.FIRESTORE_EMULATOR_HOST || ""
  assert.match(emulator, /^(localhost|127\.0\.0\.1):\d+$/)
  const [host, port] = emulator.split(":")
  const projectId = "demo-gaia-history"
  const env = await initializeTestEnvironment({ projectId, firestore: { host, port: Number(port), rules: fs.readFileSync("firestore.rules", "utf8") } })
  const { initializeApp, deleteApp } = require("firebase-admin/app")
  const app = initializeApp({ projectId }, "gaia-test")
  const db = require("firebase-admin/firestore").getFirestore(app)
  const imports = {
    "@/lib/firebase-admin": { adminServices: () => ({ db, auth: { verifyIdToken: async uid => ({ uid }) } }) },
    "@/lib/company-membership": loadSource("lib/company-membership.ts", {}),
  }
  imports["@/lib/gaia-later"] = loadSource("lib/gaia-later.ts", {})
  imports["@/lib/gaia-home"] = loadSource("lib/gaia-home.ts", {})
  imports["@/lib/server/gaia-chats"] = loadSource("lib/server/gaia-chats.ts", {})
  imports["@/lib/marketing-flow"] = loadSource("lib/marketing-flow.ts", {})
  imports["@/lib/agent/reply"] = loadSource("lib/agent/reply.ts", imports)
  imports["@/lib/server/push"] = { notify: async () => {} }
  imports["@/lib/server/gaia-home"] = loadSource("lib/server/gaia-home.ts", imports)
  imports["next/server"] = { after: () => {} }
  imports["@/lib/server/campaign-runs"] = { reviveCampaignRuns: async () => {}, stopCampaignRun: async () => {} }
  imports["@/lib/server/viewer"] = loadSource("lib/server/viewer.ts", imports)
  imports["@/lib/server/gaia-tasks"] = loadSource("lib/server/gaia-tasks.ts", imports)
  const { POST } = loadSource("app/api/agent/history/route.ts", imports)
  const call = (uid, companyId, action, fields = {}) => POST(new Request("http://localhost/api/agent/history", {
    method: "POST", headers: { Authorization: "Bearer " + uid },
    body: JSON.stringify({ action, workspace: companyId ? "company" : "platform", companyId, ...fields }),
  }))
  const list = async (uid, company) => (await call(uid, company, "list")).json()
  const chat = title => ({ id: "same", title, messages: [{ id: "1", role: "user", content: title, files: [{ name: title, url: "https://example.test/" + title }] }] })
  try {
    await env.clearFirestore()
    await db.doc("users/boss").set({ role: "superadmin" })
    await db.doc("users/member").set({ role: "client", companyId: "a" })
    for (const id of ["a", "b"]) await db.doc("organizations/" + id).set({ name: id })
    for (const id of ["a", "b", undefined]) {
      assert.equal((await call("boss", id, "save", chat(id || "admin"))).status, 200)
    }
    assert.deepEqual(await list("member", "a"), [])
    assert.equal((await call("member", "b", "list")).status, 403)
    assert.equal((await call("member", undefined, "list")).status, 403)
    assert.equal((await call("boss", undefined, "list", { workspace: "company" })).status, 403)
    assert.equal((await call("boss", "a/b/c", "list")).status, 403)
    await call("member", "a", "save", { ...chat("member"), uid: "boss" })
    for (const id of ["a", "b", undefined]) {
      const rows = await list("boss", id)
      assert.equal(rows.length, 1)
      assert.equal(rows[0].messages[0].files[0].name, id || "admin")
    }
    const session = env.authenticatedContext("member").firestore()
    await assertFails(getDocFromServer(doc(session, "gaiaHistory/boss/companies/a/chats/same")))
    await call("boss", "b", "delete", { id: "same" })
    assert.deepEqual(await list("boss", "b"), [])
    assert.equal((await list("boss", "a")).length, 1)
    await db.doc("users/member").update({ companyId: "b" })
    assert.equal((await call("member", "a", "list")).status, 403)
    assert.equal((await call("member", "a", "save", chat("after"))).status, 403)
    // The Gaia chat: one per person in each company, and nobody else's
    const homeOf = async (uid, company) => (await (await call(uid, company, "list", { home: true, firstName: "Jide", timeZone: "Africa/Lagos" })).json()).find(row => row.id === "gaia-home")
    const first = await homeOf("boss", "a")
    assert.match(first.messages[0].content, /^Hi Jide, I'm Gaia\. I help run the marketing for .+\./)
    assert.equal(first.messages[1].prompts.length, 3)
    await call("boss", "a", "save", { id: "gaia-home", title: "x", messages: [...first.messages, { id: "q", role: "user", content: "Hello" }], jobs: { fake: 1 } })
    const again = await homeOf("boss", "a")
    assert.equal(again.messages.at(-1).content, "Hello")
    assert.deepEqual(again.jobs, {})
    assert.equal((await homeOf("boss", "b")).messages.length, 2)
    assert.equal((await homeOf("member", "b")).messages.length, 2)
    // Another company's news never shows in this one
    await db.collection("invoices").add({ companyId: "b", status: "overdue" })
    await db.doc("gaiaHomes/boss_a").update({ checkedOn: "" })
    await db.doc("gaiaHomes/boss_b").update({ checkedOn: "" })
    assert.equal((await homeOf("boss", "a")).messages.at(-1).content, "Hello")
    assert.match((await homeOf("boss", "b")).messages.at(-1).content, /^1 invoice is overdue/)
    assert.equal((await call("boss", "a", "delete", { id: "gaia-home" })).status, 400)
    assert.equal((await list("boss", "b")).some(row => row.id === "gaia-home"), false)
    await assertFails(getDocFromServer(doc(env.authenticatedContext("boss").firestore(), "gaiaHomes/boss")))
  } finally { await env.cleanup(); await deleteApp(app) }
})
