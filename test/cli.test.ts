import { afterEach, expect, test } from "bun:test"
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import {
  changesOf,
  changeYaml,
  cleanup,
  NAMED_STANDARDS,
  NODE,
  put,
  repoCopy,
  run,
  SCRIPT,
  SLOW,
  temp,
  world,
} from "./helpers"

afterEach(cleanup)

const USAGE = [
  "changes: usage:",
  "  list",
  "  archive <change-id> [--force]",
  "  change <change-id>",
  "  task done <change-id> <n>...",
  "  path <change-id>",
  "  context <engineering|develop|document> [<change-id>]",
  "  next-id <series-id> [--count <n>]",
  "  validate-id <id> [--series]",
  "",
].join("\n")

test(
  "an unknown or missing command writes the eight usage lines and exits 1",
  () => {
    const w = world()
    for (const args of [
      [],
      ["init"],
      ["lst"],
      ["project"],
      ["config"],
      ["standards", "develop"],
      ["task"],
      ["task", "undone", "add-x", "1"],
      ["--version"],
    ]) {
      const res = run(w, args)
      expect([args, res.status, res.stdout, res.stderr]).toEqual([args, 1, "", USAGE])
    }
  },
  SLOW,
)

test(
  "a wrong call of a known command writes its usage line and exits 1",
  () => {
    const w = world()
    const cases: [string[], string][] = [
      [["list", "extra"], "list"],
      [["list", "--project", "p"], "list"],
      [["archive"], "archive <change-id> [--force]"],
      [["archive", "add-x", "add-y"], "archive <change-id> [--force]"],
      [["archive", "add-x", "--force=yes"], "archive <change-id> [--force]"],
      [["archive", "add-x", "--project", "p"], "archive <change-id> [--force]"],
      [["change"], "change <change-id>"],
      [["change", "add-x", "--force"], "change <change-id>"],
      [["task", "done"], "task done <change-id> <n>..."],
      [["task", "done", "add-x"], "task done <change-id> <n>..."],
      [["task", "done", "add-x", "-1"], "task done <change-id> <n>..."],
      [["path"], "path <change-id>"],
      [["path", "add-x", "--verbose"], "path <change-id>"],
      [["path", "add-x", "add-y"], "path <change-id>"],
      [["context"], "context <engineering|develop|document> [<change-id>]"],
      [["context", "develop", "add-x", "add-y"], "context <engineering|develop|document> [<change-id>]"],
      [["next-id"], "next-id <series-id> [--count <n>]"],
      [["next-id", "add-x", "--count"], "next-id <series-id> [--count <n>]"],
      [["next-id", "add-x", "-c", "2"], "next-id <series-id> [--count <n>]"],
      [["validate-id"], "validate-id <id> [--series]"],
      [["validate-id", "add-x", "--series=yes"], "validate-id <id> [--series]"],
      [["validate-id", "add-x", "-h"], "validate-id <id> [--series]"],
    ]
    for (const [args, usage] of cases) {
      const res = run(w, args)
      expect([args, res.status, res.stdout, res.stderr]).toEqual([args, 1, "", `changes: usage: ${usage}\n`])
    }
    expect(existsSync(changesOf(w))).toBe(false)
  },
  SLOW,
)

test(
  "an empty change id, a --count that is not a positive integer and an unknown phase write their own line",
  () => {
    const w = world()
    const { script } = repoCopy(NAMED_STANDARDS)
    const empty = "changes: invalid change id '': must not be empty\n"
    const cases: [string[], string][] = [
      [["change", ""], empty],
      [["task", "done", "", "1"], empty],
      [["archive", ""], empty],
      [["path", ""], empty],
      [["next-id", "add-x", "--count", "0"], "changes: --count: must be a positive integer\n"],
      [["next-id", "add-x", "--count=x"], "changes: --count: must be a positive integer\n"],
      [["context", "deploy"], "changes: invalid phase 'deploy': must be engineering, develop or document\n"],
      [["context", "a\nb"], "changes: invalid phase 'a\\nb': must be engineering, develop or document\n"],
    ]
    for (const [args, stderr] of cases) {
      const res = run(w, args, script)
      expect([args, res.status, res.stdout, res.stderr]).toEqual([args, 1, "", stderr])
    }
  },
  SLOW,
)

// Needs a removed working directory.
test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
  "a command run from a removed directory exits 1 with git's line",
  () => {
    const w = world()
    const gone = temp("changes-gone-")
    const res = spawnSync(
      "sh",
      ["-c", 'cd "$1" && rmdir "$1" && exec "$2" "$3" task done c1 1', "sh", gone, NODE, SCRIPT],
      {
        encoding: "utf-8",
        env: w.env,
      },
    )
    expect([res.status, res.stdout, res.stderr]).toEqual([
      1,
      "",
      "changes: git rev-parse failed: fatal: Unable to read current working directory: No such file or directory\n",
    ])
  },
)

test("the bundle runs with node alone, from a folder with no node_modules", () => {
  const bundle = readFileSync(SCRIPT, "utf-8")
  const imports = [...bundle.matchAll(/^import\s[^;]*?from\s+"([^"]+)"/gm)].map((m) => m[1] as string)
  expect(imports.length > 0).toBe(true)
  expect(imports.filter((m) => !m.startsWith("node:"))).toEqual([])
  const { repo, script } = repoCopy({})
  expect(existsSync(join(repo, "node_modules"))).toBe(false)
  const w = world()
  const file = join(changesOf(w), "add-x", "change.yaml")
  put(file, changeYaml([false, true]))
  const ticked = run(w, ["task", "done", "add-x", "1"], script)
  expect([ticked.status, ticked.stdout, ticked.stderr]).toEqual([0, "2/2 tasks done\n", ""])
  expect(readFileSync(file, "utf-8")).toBe(changeYaml([true, true]))
  expect(run(w, ["validate-id", "add-x"], script).status).toBe(0)
})
