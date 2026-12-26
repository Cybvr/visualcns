import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"
import { test } from "node:test"

const require = createRequire(import.meta.url)
const testTools = createRequire(path.join(process.env.PORTAL_TEST_TOOLS || process.cwd(), "package.json"))
const { initializeTestEnvironment, assertSucceeds, assertFails } = testTools("@firebase/rules-unit-testing")
const { doc, getDocFromServer, updateDoc } = testTools("firebase/firestore")
const ts = require("typescript")

// Run the real route and authorization functions against the emulator. Only token verification is stubbed.
function loadSource(file, imports) {
  const source = fs.readFileSync(file, "utf8")
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const exports = {}
  new Function("exports", "require", outputText)(exports, (id) => imports[id] ?? require(id))
  return exports
}

test("removing one company preserves the other company in an existing session", async () => {
  const emulator = process.env.FIRESTORE_EMULATOR_HOST || ""
  assert.match(emulator, /^(localhost|127\.0\.0\.1):\d+$/)
  const projectId = "demo-visualcns-memberships"
  const [host, port] = emulator.split(":")
  const env = await initializeTestEnvironment({ projectId, firestore: { host, port: Number(port), rules: fs.readFileSync("firestore.rules", "utf8") } })
  const { initializeApp, deleteApp } = require("firebase-admin/app")
  const app = initializeApp({ projectId }, "membership-test")
  const db = require("firebase-admin/firestore").getFirestore(app)
  const imports = {
    "@/lib/firebase-admin": { adminServices: () => ({ db, auth: { verifyIdToken: async (uid) => ({ uid }) } }) },
    "@/lib/company-membership": loadSource("lib/company-membership.ts", {}),
    "@/lib/server/visitor-staff": loadSource("lib/server/visitor-staff.ts", {}),
    "@/lib/subscription": { staffLimit: () => 5, isPlanKey: () => false },
  }
  imports["@/lib/server/visitor-auth"] = loadSource("lib/server/visitor-auth.ts", imports)
  const staff = loadSource("app/api/visitors/staff/route.ts", imports)
  const request = (uid, companyId, body = {}) => ({
    headers: new Headers({ Authorization: `Bearer ${uid}` }),
    nextUrl: new URL(`http://localhost/?companyId=${companyId}`),
    json: async () => ({ companyId, ...body }),
  })
  try {
    await env.clearFirestore()
    const batch = db.batch()
    for (const id of ["first", "second", "unrelated"]) {
      batch.set(db.doc(`organizations/${id}`), { name: id, publicVisible: false })
      batch.set(db.doc(`companyMail/${id}/emailLists/${id}`), { companyId: id })
    }
    batch.set(db.doc("users/platform"), { role: "superadmin" })
    batch.set(db.doc("users/person"), { role: "admin", companyId: "first", companyIds: ["second"] })
    batch.set(db.doc("organizations/second/teamRoles/person"), { role: "member" })
    await batch.commit()
    const session = env.authenticatedContext("person").firestore()
    const read = (collection, id) => getDocFromServer(doc(session, collection, id))
    await assertSucceeds(read("organizations", "first"))
    await assertSucceeds(read("companyMail/first/emailLists", "first"))
    await assertSucceeds(updateDoc(doc(session, "organizations", "first"), { name: "First company" }))
    await assertFails(updateDoc(doc(session, "organizations", "second"), { name: "Second company" }))
    await assertFails(read("organizations", "unrelated"))
    assert.equal((await staff.GET(request("person", "unrelated"))).status, 403)
    assert.equal((await (await staff.GET(request("person", "second"))).json()).canEditRoles, false)
    assert.equal((await staff.DELETE(request("person", "second", { userId: "platform" }))).status, 403)
    assert.equal((await staff.DELETE(request("platform", "first", { userId: "person" }))).status, 200)
    assert.equal((await staff.GET(request("person", "first"))).status, 403)
    assert.equal((await staff.GET(request("person", "second"))).status, 200)
    await assertFails(read("organizations", "first"))
    await assertSucceeds(read("organizations", "second"))
    await assertFails(read("companyMail/first/emailLists", "first"))
    await assertSucceeds(read("companyMail/second/emailLists", "second"))
    assert.equal((await db.doc("users/person").get()).get("companyId"), "second")
    assert.equal((await db.doc("organizations/second/teamRoles/person").get()).get("role"), "member")
    assert.equal((await staff.DELETE(request("platform", "second", { userId: "person" }))).status, 200)
    assert.equal((await db.doc("users/person").get()).get("companyId"), null)
    assert.equal((await staff.GET(request("person", "second"))).status, 403)
    await assertFails(read("companyMail/second/emailLists", "second"))
  } finally {
    await env.cleanup()
    await deleteApp(app)
  }
})
