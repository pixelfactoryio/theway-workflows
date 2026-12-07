/** Helpers shared by the test files. */
import { type SpawnSyncReturns, spawnSync } from "node:child_process"
import { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { delimiter, dirname, join } from "node:path"

/** The bundle the tests run. */
export const SCRIPT = join(import.meta.dirname, "..", "scripts", "changes.mjs")

/** The full path of the `node` on the PATH: under `bun test`, `process.execPath` is bun itself. */
export const NODE = ((): string => {
  const name = process.platform === "win32" ? "node.exe" : "node"
  for (const dir of (process.env.PATH ?? "").split(delimiter).filter((d) => d !== "")) {
    try {
      if (statSync(join(dir, name)).isFile()) return join(dir, name)
    } catch {
      // not in this folder
    }
  }
  throw new Error("node is not on the PATH")
})()

/** The time a test that starts many processes may take. */
export const SLOW = 60_000

/** Writes `text` to `path`, creating its folders. */
export function put(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}

const temps: string[] = []

/** A new empty temporary folder, its physical path in its long form, removed by `cleanup`. */
export function temp(prefix = "changes-"): string {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), prefix)))
  temps.push(dir)
  return dir
}

/** Removes the temporary folders the test created. */
export function cleanup(): void {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true })
}

/** What a run gave: its exit code, stdout and stderr. */
export type Run = { status: number | null; stdout: string; stderr: string }

const result = (r: SpawnSyncReturns<string>): Run => ({ status: r.status, stdout: r.stdout, stderr: r.stderr })

/** The folder the commands run in, a new git repository, and their environment. */
export type World = { cwd: string; env: Record<string, string | undefined> }

/** Runs `git <args>` in `cwd` and returns its stdout; throws when it exits non-zero. */
export function git(cwd: string, ...args: string[]): string {
  const res = spawnSync("git", args, { cwd, encoding: "utf-8" })
  if (res.status !== 0) throw new Error(`git ${args.join(" ")} exited ${res.status}: ${res.stderr}`)
  return res.stdout
}

/** Makes an empty commit in the repository `cwd`, whatever the developer's git configuration. */
export function commit(cwd: string): void {
  const identity = ["-c", "user.name=test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false"]
  git(cwd, ...identity, "commit", "--allow-empty", "-m", "init")
}

/** A new world: an empty git repository to run the commands in. */
export function world(): World {
  const cwd = temp("changes-cwd-")
  git(cwd, "init", "-q")
  return { cwd, env: { ...process.env } }
}

/** Runs the script `script` (the bundle by default) with `args`, in the world's folder and environment. */
export function run(w: World, args: string[], script = SCRIPT): Run {
  return result(spawnSync(NODE, [script, ...args], { cwd: w.cwd, env: w.env, encoding: "utf-8" }))
}

/** Today's date in the local time zone of the world's environment, as `node` gives it: `bun test` runs in UTC. */
export function localDate(w: World): string {
  const code =
    "const d = new Date(); const p = (n) => String(n).padStart(2, '0'); process.stdout.write(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`)"
  return spawnSync(NODE, ["-e", code], { env: w.env, encoding: "utf-8" }).stdout
}

/** The folder of the world's changes: `.changes` at its root. */
export const changesOf = (w: World): string => join(w.cwd, ".changes")

/** A `change.yaml` with one task per entry of `done`, ticked when true. */
export function changeYaml(done: boolean[]): string {
  const tasks = done.map((d, i) => `  - text: task ${i + 1}\n${d ? "    done: true\n" : ""}`).join("")
  return `version: theway.change/v1beta1\ndescription: Do the thing\ntasks:\n${tasks}`
}

/** The standards every fixture repository holds: the three the context names. */
export const NAMED_STANDARDS: Record<string, string> = {
  "commits.md": "# Commits\n",
  "git-host.md": "# Git host\n",
  "develop.md": "# Develop\n",
}

/**
 * A copy of the bundle at `<tmp>/repo/scripts/changes.mjs`, with `standards` (name to text) written in
 * `<tmp>/repo/standards/`. Returns the repository and the copy.
 */
export function repoCopy(standards: Record<string, string>): { repo: string; script: string } {
  const repo = join(temp("changes-repo-"), "repo")
  const script = join(repo, "scripts", "changes.mjs")
  mkdirSync(dirname(script), { recursive: true })
  copyFileSync(SCRIPT, script)
  for (const [name, text] of Object.entries(standards)) put(join(repo, "standards", name), text)
  return { repo, script }
}
