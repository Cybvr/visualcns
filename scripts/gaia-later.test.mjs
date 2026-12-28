import assert from "node:assert/strict"
import fs from "node:fs"
import { createRequire } from "node:module"
import { test } from "node:test"

const ts = createRequire(import.meta.url)("typescript")
const later = {}
new Function("exports", ts.transpileModule(fs.readFileSync("lib/gaia-later.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(later)
const { momentOf, localTime, nextTime, withLaterMessages } = later
const iso = (at) => new Date(at).toISOString().slice(0, 16)

test("a time is read on the person's own clock", () => {
  assert.equal(iso(momentOf("2026-12-28T09:00", "Africa/Lagos")), "2026-12-28T08:00")
  assert.equal(iso(momentOf("2026-07-01T09:00", "Europe/London")), "2026-07-01T08:00")
  assert.equal(iso(momentOf("2026-12-28T00:00", "America/New_York")), "2026-12-28T05:00")
  assert.equal(localTime(Date.parse("2026-12-28T08:00Z"), "Africa/Lagos"), "2026-12-28T09:00")
  assert.equal(momentOf("2026-02-31T09:00", "UTC"), null)
  assert.equal(momentOf("Monday", "UTC"), null)
})

test("a repeating message keeps its time and never piles up", () => {
  const next = (first, repeat, zone, now) => iso(nextTime(first, repeat, zone, Date.parse(now)))
  assert.equal(next("2026-12-28T09:00", "daily", "UTC", "2026-12-28T09:00Z"), "2026-12-29T09:00")
  assert.equal(next("2026-01-01T09:00", "daily", "UTC", "2026-12-28T10:00Z"), "2026-12-29T09:00")
  assert.equal(next("2026-12-25T09:00", "weekdays", "UTC", "2026-12-25T09:01Z"), "2026-12-28T09:00")
  assert.equal(next("2026-12-28T09:00", "weekly", "UTC", "2026-12-28T09:00Z"), "2027-01-04T09:00")
  assert.equal(next("2026-01-05T09:00", "weekly", "UTC", "2026-12-28T09:30Z"), "2027-01-04T09:00")
  assert.equal(next("2026-01-31T09:00", "monthly", "UTC", "2026-01-31T09:00Z"), "2026-02-28T09:00")
  assert.equal(next("2026-01-31T09:00", "monthly", "UTC", "2026-02-28T09:00Z"), "2026-03-31T09:00")
  // Clocks go forward in London on 29 March 2026: still 9:00 there.
  assert.equal(next("2026-03-28T09:00", "daily", "Europe/London", "2026-03-28T09:00Z"), "2026-03-29T08:00")
  assert.equal(next("2026-12-28T00:30", "daily", "Pacific/Auckland", "2026-12-27T11:30Z"), "2026-12-28T11:30")
})

test("a page that missed Gaia's message doesn't lose it", () => {
  const ids = (list) => list.map((item) => item.id).join()
  const m = (...list) => list.map((id) => ({ id }))
  assert.equal(ids(withLaterMessages(m("a", "b", "c", "d"), m("a", "b", "later-1", "later-2"))), "a,b,later-1,later-2,c,d")
  assert.equal(ids(withLaterMessages(m("a", "later-1", "b"), m("a", "later-1"))), "a,later-1,b")
  assert.equal(ids(withLaterMessages(m("x", "y"), m("gone", "later-1", "x"))), "x,y")
})

test("the Gaia chat shows a day and time once a day and after a quiet hour", () => {
  const home = {}
  new Function("exports", ts.transpileModule(fs.readFileSync("lib/gaia-home.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(home)
  const time = (text) => new Date(text).getTime()
  const now = time("2026-12-28T10:00")
  const label = (at, before) => home.timeLabel(at && time(at), before && time(before), now)
  assert.equal(label("2026-12-27T08:06"), "Yesterday 08:06")
  assert.equal(label("2026-12-27T08:30", "2026-12-27T08:06"), "")
  assert.equal(label("2026-12-27T09:30", "2026-12-27T08:06"), "Yesterday 09:30")
  assert.equal(label("2026-12-28T00:05", "2026-12-27T23:59"), "Today 00:05")
  assert.equal(label("2026-12-24T09:00"), "Thursday 09:00")
  assert.equal(label("2026-12-12T09:00"), "12 December 09:00")
  assert.equal(label("2025-12-12T09:00"), "12 December 2025 09:00")
  assert.equal(label(undefined), "")
})

test("quiet hours can run past midnight, and can be turned off", () => {
  const rules = {}
  new Function("exports", ts.transpileModule(fs.readFileSync("lib/gaia-notify.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(rules)
  const { isQuiet } = rules
  assert.deepEqual(["22:59", "23:00", "03:00", "07:59", "08:00"].map((time) => isQuiet(undefined, time)), [false, true, true, true, false])
  assert.equal(isQuiet({ on: false }, "03:00"), false)
  assert.deepEqual(["12:59", "13:00", "14:00"].map((time) => isQuiet({ from: "13:00", to: "14:00" }, time)), [false, true, false])
})
