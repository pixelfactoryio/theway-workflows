import { afterEach, expect, test } from "bun:test"
import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { changesOf, cleanup, put, run, SLOW, world } from "./helpers"

afterEach(cleanup)

const VERB = "must start with a verb prefix: add-, update-, refactor-, remove- or fix-"

test("validate-id prints a changes-prefixed error", () => {
  const res = run(world(), ["validate-id", "Add-x"])
  expect([res.status, res.stdout]).toEqual([1, ""])
  expect(res.stderr).toBe(
    "changes: invalid change id 'Add-x': uppercase letters are not allowed; use lowercase kebab-case\n",
  )
})

test(
  "validate-id gives each reason of the change id grammar, with and without --series",
  () => {
    const w = world()
    const cases: [string[], string][] = [
      [
        ["add-user-auth-a", "--series"],
        "letter suffix (-a) is not allowed; series members end in a two-digit ordinal (-NN, e.g. -01)",
      ],
      [["Add-x"], "uppercase letters are not allowed; use lowercase kebab-case"],
      [["add-x-01"], "ends in an ordinal (-01) but is not a series member; drop it or pass --series"],
      [["add-x-1", "--series"], "series member must end in a zero-padded two-digit ordinal (-NN, e.g. -01)"],
      [["add-x-00", "--series"], "series ordinal must start at 01, not 00"],
      [["add-x-01-02", "--series"], "double ordinal (-01-02); a series member carries exactly one -NN"],
      [["add-x-001", "--series"], "series member must end in a zero-padded two-digit ordinal (-NN, e.g. -01)"],
      [["add_x"], "underscores are not allowed; use kebab-case (-)"],
      [["fixes-x"], VERB],
      [["adds-x"], VERB],
      [["delete-x"], VERB],
      [["x"], VERB],
      [["add-x--y"], "must be kebab-case: lowercase [a-z0-9] segments joined by single hyphens"],
      [[""], "empty change id"],
      [["add-x-7"], "ends in a number (-7); ordinals are only for series members (--series), as -NN"],
    ]
    for (const [args, reason] of cases) {
      const res = run(w, ["validate-id", ...args])
      expect([args, res.status, res.stdout, res.stderr]).toEqual([
        args,
        1,
        "",
        `changes: invalid change id '${args[0]}': ${reason}\n`,
      ])
    }
    const valid: string[][] = [
      ["add-x"],
      ["fix-login-crash"],
      ["fix-login-crash-01", "--series"],
      ["--series", "refactor-next-cleanup-01"],
    ]
    for (const verb of ["add", "update", "refactor", "remove", "fix"])
      valid.push([`${verb}-x`], [`${verb}-x-01`, "--series"])
    for (const args of valid) {
      const res = run(w, ["validate-id", ...args])
      expect([args, res.status, res.stdout, res.stderr]).toEqual([args, 0, "", ""])
    }
  },
  SLOW,
)

test("validate-id runs with nothing on the PATH", () => {
  const w = world()
  const res = run({ ...w, env: { ...w.env, PATH: "" } }, ["validate-id", "add-x"])
  expect([res.status, res.stdout, res.stderr]).toEqual([0, "", ""])
})

test(
  "next-id continues after the highest active or archived ordinal of the exact series",
  () => {
    const w = world()
    expect(run(w, ["next-id", "add-thing"]).stdout).toBe("add-thing-01\n")
    const changes = changesOf(w)
    mkdirSync(join(changes, "add-thing-01"), { recursive: true })
    mkdirSync(join(changes, "archive", "2026-01-01-add-thing-03"), { recursive: true })
    mkdirSync(join(changes, "add-other-thing-09"), { recursive: true })
    mkdirSync(join(changes, "archive", "2026-01-01-add-other-thing-08"), { recursive: true })
    mkdirSync(join(changes, "archive", "add-thing-11"), { recursive: true })
    put(join(changes, "add-thing-12"), "a file, not a member\n")
    const res = run(w, ["next-id", "add-thing", "--count", "2"])
    expect([res.status, res.stderr]).toEqual([0, ""])
    expect(res.stdout).toBe("add-thing-04\nadd-thing-05\n")
    expect(run(w, ["next-id", "add-thing-07"]).stdout).toBe("add-thing-04\n")
    expect(run(w, ["next-id", "add-thing", "--count=3"]).stdout).toBe("add-thing-04\nadd-thing-05\nadd-thing-06\n")
    expect(run(w, ["next-id", "--count", "9", "--count", "1", "add-thing"]).stdout).toBe("add-thing-04\n")
  },
  SLOW,
)

test(
  "next-id exits 1 on an invalid series id, a bad --count and past -99",
  () => {
    const w = world()
    const bad = run(w, ["next-id", "Add-thing"])
    expect(bad.status).toBe(1)
    expect(bad.stdout).toBe("")
    expect(bad.stderr).toBe(
      "changes: invalid change id 'Add-thing': uppercase letters are not allowed; use lowercase kebab-case\n",
    )
    const ordinal = run(w, ["next-id", "add-thing-01-02"])
    expect(ordinal.status).toBe(1)
    expect(ordinal.stderr).toBe(
      "changes: invalid change id 'add-thing-01': ends in a number (-01); a series id cannot end in a number\n",
    )
    const number = run(w, ["next-id", "add-thing-7"])
    expect(number.status).toBe(1)
    expect(number.stderr).toBe(
      "changes: invalid change id 'add-thing-7': ends in a number (-7); a series id cannot end in a number\n",
    )
    const twoDigits = run(w, ["next-id", "add-thing-42-05"])
    expect(twoDigits.stderr).toBe(
      "changes: invalid change id 'add-thing-42': ends in a number (-42); a series id cannot end in a number\n",
    )
    expect(run(w, ["next-id", "x"]).stderr).toBe(`changes: invalid change id 'x': ${VERB}\n`)
    for (const res of [bad, ordinal, number, twoDigits]) expect(res.stderr).not.toContain("--series")
    for (const count of ["0", "-1", "1.5", "x", "01", "", "18446744073709551616"]) {
      const res = run(w, ["next-id", "add-thing", "--count", count])
      expect([count, res.status, res.stdout, res.stderr]).toEqual([
        count,
        1,
        "",
        "changes: --count: must be a positive integer\n",
      ])
    }
    mkdirSync(join(changesOf(w), "add-thing-98"), { recursive: true })
    expect(run(w, ["next-id", "add-thing"]).stdout).toBe("add-thing-99\n")
    for (const count of ["2", "18446744073709551615"]) {
      const past = run(w, ["next-id", "add-thing", "--count", count])
      expect([past.status, past.stdout, past.stderr]).toEqual([1, "", "changes: series add-thing would go past -99\n"])
    }
  },
  SLOW,
)
