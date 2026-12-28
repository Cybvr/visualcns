import { strict as assert } from "node:assert"
import { casualInput } from "../lib/agent/casual.ts"

const user = content => ({role: "user", content})
const chat = [user("Hello!"), {role:"assistant",content:"How are you?"}, user("im good")]
assert.deepEqual(casualInput(chat),chat)
for (const text of ["Hi", "I’m good!", "thanks", "good morning Gaia"]) assert.ok(casualInput([user(text)]))
for (const text of ["hello, send an invoice", "yes", "continue", "what's my balance?", "hello /search"]) assert.equal(casualInput([user(text)]),null)
for (const field of ["files","images","mentions"]) assert.equal(casualInput([{...user("hi"),[field]:["example"]}]),null)
assert.equal(casualInput([user("Draft a campaign"), ...chat]),null)
console.log("Gaia casual routing tests passed")
