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
  imports["@/lib/server/tasks"] = loadSource("lib/server/tasks.ts", imports)
  const { POST } = loadSource("app/api/agent/history/route.ts", imports)
  const call = (uid, companyId, action, fields = {}) => POST(new Request("http://localhost/api/agent/history", {
    method: "POST", headers: { Authorization: "Bearer " + uid },
    body: JSON.stringify({ action, workspace: companyId ? "company" : "platform", companyId, ...fields }),
  }))
  const list = async (uid, company, action = "list") => (await call(uid, company, action)).json()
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
    await db.doc("agentConversations/boss/chats/old").set({ ...chat("legacy"), context: { kind: "document", id: "other" } })
    await db.doc("agentConversations/boss").set(chat("root"))
    const archive = await list("boss", "a", "archive")
    assert.equal(archive.length, 2)
    const legacy = archive.find(row => !row.root)
    const root = archive.find(row => row.root)
    assert.equal((await call("boss", "a", "assign", { id: "old", revision: "stale" })).status, 409)
    assert.deepEqual(await list("member", "a", "archive"), [])
    assert.equal((await list("boss", "a")).length, 1)
    assert.equal((await call("boss", "a", "assign", { id: "old", revision: legacy.revision })).status, 200)
    assert.equal((await call("boss", "b", "assign", { id: "old", revision: legacy.revision })).status, 409)
    const moved = (await list("boss", "a")).find(row => row.title === "legacy")
    assert.equal(moved.context, undefined)
    assert.equal(moved.messages[0].files[0].name, "legacy")
    await call("boss", undefined, "assign", { root: true, id: "previous-chat", revision: root.revision })
    assert.deepEqual(await list("boss", "a", "archive"), [])
    await call("boss", "b", "delete", { id: "same" })
    assert.deepEqual(await list("boss", "b"), [])
    assert.equal((await list("boss", "a")).length, 2)
    await db.doc("users/member").update({ companyId: "b" })
    assert.equal((await call("member", "a", "list")).status, 403)
    assert.equal((await call("member", "a", "save", chat("after"))).status, 403)
  } finally { await env.cleanup(); await deleteApp(app) }
})
