import { afterEach, expect, test } from "bun:test"
import { chmodSync, existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs"
import { join, sep } from "node:path"
import { changesOf, changeYaml, cleanup, localDate, put, run, world } from "./helpers"

afterEach(cleanup)

test("archive refuses open tasks and an invalid change.yaml, and archives either with --force", () => {
  const w = world()
  const changes = changesOf(w)
  put(
    join(changes, "add-x", "change.yaml"),
    changeYaml([true, false]).replace("task 2", ">-\n      task 2\n      second line"),
  )
  const res = run(w, ["archive", "add-x"])
  expect([res.status, res.stdout]).toEqual([1, ""])
  expect(res.stderr).toBe(
    "changes: add-x has open tasks — not archiving.\n2. task 2 second line\nTick them with task done, or re-run with --force.\n",
  )
  const forced = run(w, ["archive", "add-x", "--force"])
  expect(forced.status).toBe(0)
  expect(forced.stderr).toBe("changes: warning: archiving with open tasks (--force):\n2. task 2 second line\n")

  put(join(changes, "add-y", "spec.md"), "# y\n")
  const invalid = run(w, ["archive", "add-y"])
  expect([invalid.status, invalid.stdout]).toEqual([1, ""])
  expect(invalid.stderr).toBe(
    "changes: add-y has an invalid change.yaml — not archiving.\n.changes/add-y/change.yaml: not found\nFix it, or re-run with --force.\n",
  )
  const forcedInvalid = run(w, ["archive", "--force", "add-y"])
  expect([forcedInvalid.status, forcedInvalid.stderr]).toEqual([
    0,
    "changes: warning: archiving with an invalid change.yaml (--force)\n",
  ])
  expect(existsSync(join(changes, "add-y"))).toBe(false)

  put(join(changes, "add-z", "change.yaml"), changeYaml([true]))
  const done = run(w, ["archive", "add-z"])
  expect([done.status, done.stderr]).toEqual([0, ""])
  expect(done.stdout).toStartWith(`Archived: ${join(changes, "archive")}${sep}`)
  expect(done.stdout).toBe(`Archived: ${join(changes, "archive", `${localDate(w)}-add-z`)}\n`)
  expect(readFileSync(join(changes, "archive", `${localDate(w)}-add-z`, "change.yaml"), "utf-8")).toBe(
    changeYaml([true]),
  )
  expect(existsSync(join(changes, "add-z"))).toBe(false)
})

test("archive lists each open task by the first line of its text, and the first issue of an invalid file", () => {
  const w = world()
  const changes = changesOf(w)
  const open =
    "version: theway.change/v1beta1\ndescription: Do it\ntasks:\n  - text: a\n    done: true\n  - text: |-\n      b\n      more\n  - text: c\n"
  put(join(changes, "add-a", "change.yaml"), open)
  const res = run(w, ["archive", "add-a"])
  expect([res.status, res.stdout, res.stderr]).toEqual([
    1,
    "",
    "changes: add-a has open tasks — not archiving.\n2. b\n3. c\nTick them with task done, or re-run with --force.\n",
  ])
  const forced = run(w, ["archive", "add-a", "--force", "--force"])
  expect([forced.status, forced.stderr]).toEqual([
    0,
    "changes: warning: archiving with open tasks (--force):\n2. b\n3. c\n",
  ])
  put(join(changes, "add-b", "change.yaml"), "tasks: 1\n")
  expect(run(w, ["archive", "add-b"]).stderr).toStartWith(
    "changes: add-b has an invalid change.yaml — not archiving.\n.changes/add-b/change.yaml: tasks: must be a list with at least one task\n",
  )
})

test("archive refuses an id already archived today, and anything at the archive folder, even with --force", () => {
  const w = world()
  const changes = changesOf(w)
  const spec = join(changes, "add-y", "change.yaml")
  put(spec, changeYaml([true]))
  expect(run(w, ["archive", "add-y"]).status).toBe(0)
  put(spec, changeYaml([true]))
  for (const args of [
    ["archive", "add-y"],
    ["archive", "add-y", "--force"],
  ]) {
    const res = run(w, args)
    expect([res.status, res.stdout, res.stderr]).toEqual([
      1,
      "",
      `changes: ${join(changes, "archive", `${localDate(w)}-add-y`)} already exists — not archiving.\n`,
    ])
  }
  expect(existsSync(spec)).toBe(true)

  put(join(changes, "add-f", "change.yaml"), changeYaml([true]))
  put(join(changes, "archive", `${localDate(w)}-add-f`), "a file")
  expect(run(w, ["archive", "add-f"]).stderr).toContain("already exists — not archiving.")
  if (process.platform !== "win32") {
    put(join(changes, "add-l", "change.yaml"), changeYaml([true]))
    symlinkSync(join(w.cwd, "nowhere"), join(changes, "archive", `${localDate(w)}-add-l`))
    expect(run(w, ["archive", "add-l"]).stderr).toContain("already exists — not archiving.")
    expect(existsSync(join(changes, "add-l"))).toBe(true)
  }
})

test("archive of a change that is not active names its folder as not found", () => {
  const w = world()
  const changes = changesOf(w)
  for (const force of [[], ["--force"]]) {
    const res = run(w, ["archive", "add-b", ...force])
    expect([res.status, res.stdout, res.stderr]).toEqual([1, "", `changes: ${join(changes, "add-b")} not found\n`])
  }
  put(join(changes, "archive", "2026-01-01-add-c", "change.yaml"), changeYaml([true]))
  expect(run(w, ["archive", "add-c"]).stderr).toBe(`changes: ${join(changes, "add-c")} not found\n`)
})

test("archive creates the archive folder when missing, and a move that fails stops with cannot move", () => {
  const w = world()
  const changes = changesOf(w)
  put(join(changes, "add-a", "change.yaml"), changeYaml([true]))
  put(join(changes, "archive"), "a file")
  const res = run(w, ["archive", "add-a"])
  expect([res.status, res.stdout]).toEqual([1, ""])
  expect(res.stderr).toStartWith(`changes: cannot move: ${join(changes, "archive")}: `)
  expect(res.stderr.split("\n")).toHaveLength(2)
  expect(existsSync(join(changes, "add-a", "change.yaml"))).toBe(true)
})

// Needs a chmod-based permission error.
test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
  "archive of an unreadable changes folder is an error that names it, not a missing change",
  () => {
    const w = world()
    const changes = changesOf(w)
    mkdirSync(join(changes, "add-a"), { recursive: true })
    chmodSync(changes, 0o000)
    try {
      const res = run(w, ["archive", "add-a"])
      expect([res.status, res.stdout]).toEqual([1, ""])
      expect(res.stderr).toStartWith(`changes: ${changes}: `)
      expect(res.stderr).not.toContain("not found")
    } finally {
      chmodSync(changes, 0o755)
    }
  },
)

test("archive exits 1 with the path reason for an invalid change id", () => {
  const w = world()
  for (const v of ["a/b", ".", ".."]) {
    const res = run(w, ["archive", v])
    expect([res.status, res.stdout, res.stderr]).toEqual([
      1,
      "",
      `changes: invalid change id '${v}': must be lowercase letters and digits in words separated by single hyphens\n`,
    ])
  }
})
