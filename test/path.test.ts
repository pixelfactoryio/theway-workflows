import { afterEach, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { changesOf, cleanup, put, run, SLOW, theway, world } from "./helpers"

afterEach(cleanup)

const CHANGE_ID_REASON = "must be lowercase letters and digits in words separated by single hyphens"

test("path prints the change folder on one stdout line, existing or not, and creates nothing", () => {
  const w = world()
  const changes = changesOf(w)
  const res = run(w, ["path", "add-x"])
  expect([res.status, res.stdout, res.stderr]).toEqual([0, `${join(changes, "add-x")}\n`, ""])
  expect(existsSync(join(w.home, "projects"))).toBe(false)
  put(join(changes, "add-x", "change.yaml"), "x\n")
  expect(run(w, ["path", "add-x"]).stdout).toBe(`${join(changes, "add-x")}\n`)
  expect(join(changes, "add-x")).toBe(
    join(
      theway(w, "path").stdout.trimEnd(),
      "projects",
      changes.split(/[\\/]/).slice(-2)[0] as string,
      "changes",
      "add-x",
    ),
  )
})

test("path treats a single argument as a change id of the project", () => {
  const w = world()
  const res = run(w, ["path", "theway"])
  expect([res.status, res.stdout, res.stderr]).toEqual([0, `${join(changesOf(w), "theway")}\n`, ""])
})

test(
  "path exits 1 with one reason for an invalid change id",
  () => {
    const w = world()
    const long = "a".repeat(201)
    const cases: [string[], string][] = [
      [[""], "changes: invalid change id '': must not be empty\n"],
      [["x/y"], `changes: invalid change id 'x/y': ${CHANGE_ID_REASON}\n`],
      [["."], `changes: invalid change id '.': ${CHANGE_ID_REASON}\n`],
      [[".."], `changes: invalid change id '..': ${CHANGE_ID_REASON}\n`],
      [["Add-X"], `changes: invalid change id 'Add-X': ${CHANGE_ID_REASON}\n`],
      [["add--x"], `changes: invalid change id 'add--x': ${CHANGE_ID_REASON}\n`],
      [["--", "-add"], `changes: invalid change id '-add': ${CHANGE_ID_REASON}\n`],
      [["add-"], `changes: invalid change id 'add-': ${CHANGE_ID_REASON}\n`],
      [["add_x"], `changes: invalid change id 'add_x': ${CHANGE_ID_REASON}\n`],
      [["a\nb"], `changes: invalid change id 'a\\nb': ${CHANGE_ID_REASON}\n`],
      [[long], `changes: invalid change id '${long}': must be at most 200 characters\n`],
    ]
    for (const [args, stderr] of cases) {
      const res = run(w, ["path", ...args])
      expect([args, res.status, res.stdout, res.stderr]).toEqual([args, 1, "", stderr])
    }
  },
  SLOW,
)

test(
  "a change id is lowercase letters and digits in words joined by single hyphens, at most 200 characters",
  () => {
    const w = world()
    for (const valid of ["a", "add-x", "v2-plan-3", "add-x-01", "fix-x", "a".repeat(200)]) {
      const res = run(w, ["path", valid])
      expect([valid, res.status, res.stdout]).toEqual([valid, 0, `${join(changesOf(w), valid)}\n`])
    }
    for (const invalid of ["A", "a_b", "a.b", "a b", "a-", "a--b", "Add-x"]) {
      const res = run(w, ["path", invalid])
      expect([invalid, res.status, res.stderr]).toEqual([
        invalid,
        1,
        `changes: invalid change id '${invalid}': ${CHANGE_ID_REASON}\n`,
      ])
    }
    expect(run(w, ["path", "--", "-a"]).stderr).toBe(`changes: invalid change id '-a': ${CHANGE_ID_REASON}\n`)
  },
  SLOW,
)
