import { afterEach, expect, test } from "bun:test"
import { spawnSync } from "node:child_process"
import { chmodSync, existsSync, mkdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import {
  changeYaml,
  cleanup,
  NAMED_STANDARDS,
  NODE,
  projectDir,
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
    expect(existsSync(join(w.home, "projects"))).toBe(false)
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

test("a command that needs theway exits 1 when theway is not on the PATH", () => {
  const w = world()
  const env = { ...w.env, PATH: temp("changes-empty-path-") }
  for (const args of [["list"], ["path", "add-x"], ["next-id", "add-x"]]) {
    const res = spawnSync(NODE, [SCRIPT, ...args], { cwd: w.cwd, env, encoding: "utf-8" })
    expect([args, res.status, res.stdout, res.stderr]).toEqual([args, 1, "", "changes: theway is not on the PATH\n"])
  }
})

/** A folder holding a stub `theway` that prints `home` for `path` and fails `project` with one fixed line. */
function stubTheway(home: string): string {
  const dir = temp("changes-stub-")
  const sh = join(dir, "theway")
  put(
    sh,
    `#!/bin/sh\nif [ "$1" = path ]; then echo "theway: warning: a warning theway writes" >&2; echo "${home}"; exit 0; fi\necho "theway: stub project failed" >&2\nexit 1\n`,
  )
  chmodSync(sh, 0o755)
  put(
    join(dir, "theway.cmd"),
    `@echo off\r\nif "%1"=="path" (\r\n  echo theway: warning: a warning theway writes 1>&2\r\n  echo ${home}\r\n  exit /b 0\r\n)\r\necho theway: stub project failed 1>&2\r\nexit /b 1\r\n`,
  )
  return dir
}

test("a failing theway project passes its lines through unchanged and exits 1", () => {
  const w = world()
  const stub = stubTheway(w.home)
  const env = { ...w.env, PATH: `${stub}${process.platform === "win32" ? ";" : ":"}${w.env.PATH}` }
  for (const args of [["list"], ["change", "add-x"], ["next-id", "add-x"]]) {
    const res = spawnSync(NODE, [SCRIPT, ...args], { cwd: w.cwd, env, encoding: "utf-8" })
    expect([args, res.status, res.stdout, res.stderr.replace(/\r\n/g, "\n")]).toEqual([
      args,
      1,
      "",
      "theway: stub project failed\n",
    ])
  }
})

test(
  "a project whose key would be longer than 200 characters cannot be used, theway's line passed through",
  () => {
    const w = world()
    let cwd = temp("changes-long-")
    while (cwd.length <= 200) cwd = join(cwd, "d".repeat(40))
    mkdirSync(cwd, { recursive: true })
    const { script } = repoCopy(NAMED_STANDARDS)
    const at = { ...w, cwd }
    for (const args of [["list"], ["path", "add-x"], ["context", "develop", "Add_X"]]) {
      const res = run(at, args, script)
      expect([args, res.status, res.stdout]).toEqual([args, 1, ""])
      expect(res.stderr).toMatch(/^theway: project key for .+ is longer than 200 characters; pass --project <key>\n$/)
    }
  },
  SLOW,
)

test("a folder whose key is already claimed by another folder is refused, theway's line passed through", () => {
  const tmp = temp("changes-claim-")
  const first = join(tmp, "x", "a-b")
  const second = join(tmp, "x", "a", "b")
  for (const dir of [first, second]) mkdirSync(dir, { recursive: true })
  const w = world()
  const one = { ...w, cwd: first }
  const two = { ...w, cwd: second }
  const folder = projectDir(one)
  expect(projectDir(two)).toBe(folder)
  expect(run(one, ["list"]).status).toBe(0)
  expect(existsSync(folder)).toBe(false)
  put(join(folder, "changes", "add-x", "change.yaml"), changeYaml([true]))
  expect(run(one, ["list"]).status).toBe(0)
  const recorded = readFileSync(join(folder, "root"), "utf-8").replace(/\r?\n$/, "")
  const refused = run(two, ["list"])
  expect([refused.status, refused.stdout]).toEqual([1, ""])
  expect(refused.stderr).toMatch(
    /^theway: project key \S+ is used by .+; pass --project <key> to use another key for .+\n$/,
  )
  expect(refused.stderr).toContain(`is used by ${recorded};`)
})

// Needs a removed working directory.
test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
  "a command run from a removed directory passes theway's line through and exits 1",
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
    expect([res.status, res.stdout]).toEqual([1, ""])
    expect(res.stderr).toStartWith("theway: cannot read the current directory: ")
    expect(res.stderr.split("\n")).toHaveLength(2)
    expect(res.stderr.split("\n").some((line) => /^\s+at/.test(line))).toBe(false)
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
  const file = join(projectDir(w), "changes", "add-x", "change.yaml")
  put(file, changeYaml([false, true]))
  const ticked = run(w, ["task", "done", "add-x", "1"], script)
  expect([ticked.status, ticked.stdout, ticked.stderr]).toEqual([0, "2/2 tasks done\n", ""])
  expect(readFileSync(file, "utf-8")).toBe(changeYaml([true, true]))
  expect(run(w, ["validate-id", "add-x"], script).status).toBe(0)
})
