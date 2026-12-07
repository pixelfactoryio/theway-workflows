import { afterEach, expect, test } from "bun:test"
import { chmodSync, mkdirSync, readFileSync, existsSync } from "node:fs"
import { join } from "node:path"
import { changesOf, changeYaml, cleanup, put, run, world } from "./helpers"

afterEach(cleanup)

test("list prints the active and archived changes of a project", () => {
  const w = world()
  const spec = "# Spec Analysis: Alpha\n\n**Problem:** Alpha problem.\n"
  const changes = changesOf(w)
  put(join(changes, "add-alpha", "spec.md"), spec)
  put(join(changes, "add-alpha", "change.yaml"), changeYaml([true, false, false]))
  put(join(changes, "add-alpha", "notes.txt"), "n\n")
  put(join(changes, "add-alpha", ".hidden"), "h\n")
  mkdirSync(join(changes, "add-alpha", "sub"))
  put(join(changes, "update-beta", "spec.md"), spec)
  put(join(changes, "update-gone", "change.yaml"), "version: x\ndescription: d\ntasks: [{text: a}]\n")
  put(join(changes, "archive", "2026-01-10-add-gamma", "spec.md"), spec)
  const res = run(w, ["list"])
  expect([res.status, res.stderr]).toEqual([0, ""])
  const key = changes.split(/[\\/]/).slice(-2)[0]
  expect(res.stdout).toBe(
    `theway changes — ${key}\n\nActive changes\n\n  add-alpha            3 files   1/3 tasks done\n  update-beta          1 files   invalid: not found\n  update-gone          1 files   invalid: version: must be theway.change/v1beta1\n\nArchived changes (1)\n\n  2026-01-10-add-gamma\n\nSummary: 3 active change(s), 1 archived.\n`,
  )
})

test("list prints no change of a project with no changes folder", () => {
  const w = world()
  const res = run(w, ["list"])
  const key = changesOf(w).split(/[\\/]/).slice(-2)[0]
  expect([res.status, res.stderr]).toEqual([0, ""])
  expect(res.stdout).toBe(
    `theway changes — ${key}\n\nActive changes\n\n  No active changes.\n\nArchived changes (0)\n\n  No archived changes.\n\nSummary: 0 active change(s), 0 archived.\n`,
  )
})

test("list skips a change folder whose name is not a valid change id, with one warning per folder", () => {
  const w = world()
  const changes = changesOf(w)
  put(join(changes, "add-alpha", "change.yaml"), changeYaml([true]))
  mkdirSync(join(changes, "Bad"), { recursive: true })
  mkdirSync(join(changes, "a_b"), { recursive: true })
  mkdirSync(join(changes, "archive", "2026-01-11-Bad"), { recursive: true })
  put(join(changes, "archive", "2026-01-10-add-gamma", "spec.md"), "S\n")
  const res = run(w, ["list"])
  expect(res.status).toBe(0)
  expect(res.stderr).toBe(
    "changes: warning: changes/Bad is not a valid change id; skipped\nchanges: warning: changes/a_b is not a valid change id; skipped\nchanges: warning: changes/archive/2026-01-11-Bad is not a valid change id; skipped\n",
  )
  const key = changes.split(/[\\/]/).slice(-2)[0]
  expect(res.stdout).toBe(
    `theway changes — ${key}\n\nActive changes\n\n  add-alpha            1 files   1/1 tasks done\n\nArchived changes (1)\n\n  2026-01-10-add-gamma\n\nSummary: 1 active change(s), 1 archived.\n`,
  )
})

test("list sorts the change folders, skips hidden folders and files, and lists dated and undated archive folders", () => {
  const w = world()
  const changes = changesOf(w)
  for (const n of [
    "add-b",
    "add-a",
    ".hidden",
    "archive/2026-01-02-add-x-01",
    "archive/2025-12-01-add-y",
    "archive/not-dated",
    "archive/.hidden",
  ]) {
    mkdirSync(join(changes, n), { recursive: true })
  }
  put(join(changes, "notes.md"), "x")
  put(join(changes, "archive", "2026-01-03-file"), "x")
  const dir = join(changes, "add-a")
  for (const n of ["change.yaml", "zeta.md", "notes.md", "Beta.md", "spec.md", "readme.txt", ".hidden.md", ".hidden"]) {
    put(join(dir, n), n === "change.yaml" ? changeYaml([false]) : n)
  }
  mkdirSync(join(dir, "folder.md"))
  mkdirSync(join(dir, "sub"))
  const res = run(w, ["list"])
  expect([res.status, res.stderr]).toEqual([0, ""])
  expect(res.stdout).toContain(
    "Active changes\n\n  add-a                6 files   0/1 tasks done\n  add-b                0 files   invalid: not found\n\nArchived changes (3)\n\n  2025-12-01-add-y\n  2026-01-02-add-x-01\n  not-dated\n\nSummary: 2 active change(s), 3 archived.\n",
  )
})

// Needs a chmod-based permission error.
test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
  "list of an unreadable changes folder is an error that names it",
  () => {
    const w = world()
    const changes = changesOf(w)
    mkdirSync(join(changes, "add-a"), { recursive: true })
    chmodSync(changes, 0o000)
    try {
      const res = run(w, ["list"])
      expect([res.status, res.stdout]).toEqual([1, ""])
      expect(res.stderr).toStartWith(`changes: ${changes}: `)
      expect(res.stderr.split("\n")).toHaveLength(2)
    } finally {
      chmodSync(changes, 0o755)
    }
  },
)

test("list reads the home the pointer names when THEWAY_HOME is unset", () => {
  const w = world()
  const data = join(w.home, "data")
  put(join(w.home, "config", "theway", "home"), `${data}\n`)
  const env: Record<string, string | undefined> = {
    HOME: join(w.home, "user"),
    USERPROFILE: join(w.home, "user"),
    PATH: process.env.PATH,
    XDG_CONFIG_HOME: join(w.home, "config"),
    CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR,
  }
  for (const k of ["SystemRoot", "SYSTEMROOT", "PATHEXT", "ComSpec", "TEMP", "TMP"]) {
    if (process.env[k] !== undefined) env[k] = process.env[k]
  }
  const pointed = { ...w, env }
  put(join(changesOf(pointed), "add-x", "change.yaml"), changeYaml([true]))
  expect(changesOf(pointed)).toStartWith(data)
  const res = run(pointed, ["list"])
  expect(res.stdout).toContain("add-x                1 files   1/1 tasks done")
  expect(existsSync(join(w.home, "user"))).toBe(false)
  expect(readFileSync(join(w.home, "config", "theway", "home"), "utf-8")).toBe(`${data}\n`)
})
