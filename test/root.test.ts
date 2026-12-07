import { afterEach, expect, test } from "bun:test"
import { chmodSync, mkdirSync, readdirSync } from "node:fs"
import { delimiter, join } from "node:path"
import {
  changesOf,
  changeYaml,
  cleanup,
  commit,
  git,
  NAMED_STANDARDS,
  put,
  repoCopy,
  run,
  SLOW,
  temp,
  world,
  type World,
} from "./helpers"

afterEach(cleanup)

/** The changes folder the script uses when run in `cwd`: the parent of the folder `path` prints. */
function changesFrom(w: World, cwd: string): string {
  const res = run({ ...w, cwd }, ["path", "add-x"])
  expect([cwd, res.status, res.stderr]).toEqual([cwd, 0, ""])
  return res.stdout.replace(/[\\/]add-x\r?\n$/, "")
}

/** `env` with its `PATH` replaced by `value`, whatever the case of its key. */
function withPath(env: World["env"], value: string): World["env"] {
  const out = Object.fromEntries(Object.entries(env).filter(([k]) => k.toUpperCase() !== "PATH"))
  return { ...out, PATH: value }
}

test("from the repository's root and from a subfolder, the changes folder is <top level>/.changes", () => {
  const w = world()
  const sub = join(w.cwd, "a", "b")
  mkdirSync(sub, { recursive: true })
  expect(changesFrom(w, w.cwd)).toBe(changesOf(w))
  expect(changesFrom(w, sub)).toBe(changesOf(w))
})

test(
  "from a linked worktree, path and list use the main worktree's .changes",
  () => {
    const w = world()
    commit(w.cwd)
    const linked = join(temp("changes-linked-"), "wt")
    git(w.cwd, "worktree", "add", "-q", linked)
    const sub = join(linked, "sub")
    mkdirSync(sub)
    expect(changesFrom(w, linked)).toBe(changesOf(w))
    expect(changesFrom(w, sub)).toBe(changesOf(w))
    put(join(changesOf(w), "add-x", "change.yaml"), changeYaml([true]))
    const res = run({ ...w, cwd: linked }, ["list"])
    expect([res.status, res.stderr]).toEqual([0, ""])
    expect(res.stdout).toStartWith(`Changes of ${w.cwd}\n`)
    expect(res.stdout).toContain("  add-x                1 files   1/1 tasks done\n")
  },
  SLOW,
)

test("in a plain folder, the changes folder is <current directory>/.changes", () => {
  const plain = temp("changes-plain-")
  const w = { cwd: plain, env: { ...process.env } }
  expect(changesFrom(w, plain)).toBe(join(plain, ".changes"))
})

test("without git on the PATH, the changes folder is <current directory>/.changes", () => {
  const w = world()
  const sub = join(w.cwd, "sub")
  mkdirSync(sub)
  const noGit = { ...w, env: withPath(w.env, temp("changes-no-git-")) }
  expect(changesFrom(noGit, sub)).toBe(join(sub, ".changes"))
})

test("a git that fails exits 1 with its first stderr line", () => {
  const w = world()
  const stub = temp("changes-stub-")
  put(join(stub, "git"), '#!/bin/sh\necho "fatal: stub git failed" >&2\necho "second line" >&2\nexit 1\n')
  chmodSync(join(stub, "git"), 0o755)
  put(join(stub, "git.cmd"), "@echo off\r\n>&2 echo fatal: stub git failed\r\n>&2 echo second line\r\nexit /b 1\r\n")
  const env = withPath(w.env, `${stub}${delimiter}${w.env.PATH ?? w.env.Path ?? ""}`)
  for (const args of [["list"], ["path", "add-x"], ["next-id", "add-x"]]) {
    const res = run({ ...w, env }, args)
    expect([args, res.status, res.stdout, res.stderr]).toEqual([
      args,
      1,
      "",
      "changes: git rev-parse failed: fatal: stub git failed\n",
    ])
  }
})

/** A repository with one commit, at `<tmp>/<name>`. */
function committed(name: string): string {
  const dir = join(temp("changes-repo-"), name)
  mkdirSync(dir)
  git(dir, "init", "-q")
  commit(dir)
  return dir
}

/** A super repository holding the submodule `mod`. */
function withSubmodule(): { superRepo: string; mod: string } {
  const source = committed("source")
  const superRepo = committed("super")
  git(superRepo, "-c", "protocol.file.allow=always", "submodule", "add", "-q", source, "mod")
  return { superRepo, mod: join(superRepo, "mod") }
}

test(
  "from a submodule's folder, the changes folder is the submodule's .changes",
  () => {
    const { mod } = withSubmodule()
    const w = { cwd: mod, env: { ...process.env } }
    expect(changesFrom(w, mod)).toBe(join(mod, ".changes"))
  },
  SLOW,
)

test(
  "from a linked worktree of a submodule, the changes folder is the submodule checkout's .changes",
  () => {
    const { mod } = withSubmodule()
    const linked = join(temp("changes-linked-"), "wt")
    git(mod, "worktree", "add", "-q", linked)
    const w = { cwd: linked, env: { ...process.env } }
    expect(changesFrom(w, linked)).toBe(join(mod, ".changes"))
  },
  SLOW,
)

test(
  "from a worktree of a bare repository, the changes folder is that worktree's .changes",
  () => {
    const bare = join(temp("changes-bare-"), "bare.git")
    git(committed("source"), "clone", "-q", "--bare", ".", bare)
    const linked = join(temp("changes-linked-"), "wt")
    git(bare, "worktree", "add", "-q", linked)
    const w = { cwd: linked, env: { ...process.env } }
    expect(changesFrom(w, linked)).toBe(join(linked, ".changes"))
  },
  SLOW,
)

test(
  "list, next-id, change, validate-id and context create nothing in a repository without .changes",
  () => {
    const w = world()
    const { script } = repoCopy(NAMED_STANDARDS)
    for (const args of [
      ["list"],
      ["next-id", "add-x"],
      ["change", "add-x"],
      ["validate-id", "add-x"],
      ["context", "develop", "add-x"],
    ]) {
      run(w, args, script)
      expect([args, readdirSync(w.cwd)]).toEqual([args, [".git"]])
    }
  },
  SLOW,
)
