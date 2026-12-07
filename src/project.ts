/**
 * Where the project's changes are: the root of the repository the command runs in, and its `.changes` folder.
 * The only code that runs `git`.
 */

import { spawnSync } from "node:child_process"
import { readdirSync, realpathSync, statSync } from "node:fs"
import { delimiter, join, resolve } from "node:path"
import { CliError } from "./errors"

/** The root of the project and the folder that holds its changes, `<root>/.changes`. */
export type Location = { root: string; changes: string }

/** The name of the folder, at the root, that holds the changes. */
export const CHANGES_DIR = ".changes"

/** The `git` program on the `PATH`, looked up as a shell would; `null` when none is found. */
export function findGit(env: NodeJS.ProcessEnv = process.env): string | null {
  const windows = process.platform === "win32"
  const folders = (env.PATH ?? "").split(delimiter).filter((d) => d !== "")
  const exts = windows ? (env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD").split(";").filter((e) => e !== "") : [""]
  const isFile = (p: string): boolean => {
    try {
      return statSync(p).isFile()
    } catch {
      return false
    }
  }
  for (const folder of folders) {
    if (!windows) {
      const candidate = join(folder, "git")
      if (isFile(candidate)) return candidate
      continue
    }
    let names: string[]
    try {
      names = readdirSync(folder)
    } catch {
      continue
    }
    for (const ext of exts) {
      const wanted = `git${ext}`.toLowerCase()
      const name = names.find((n) => n.toLowerCase() === wanted)
      if (name !== undefined && isFile(join(folder, name))) return join(folder, name)
    }
  }
  return null
}

/** What a `git` run gave: its exit code, stdout and stderr. */
type GitRun = { status: number | null; stdout: string; stderr: string }

/** Runs `git <args>` in the current folder, with `LC_ALL=C` added to the environment it inherits. */
function git(program: string, args: string[]): GitRun {
  const env = { ...process.env, LC_ALL: "C" }
  const script = /\.(cmd|bat)$/i.test(program)
  const res = script
    ? spawnSync(`"${program}" ${args.join(" ")}`, { shell: true, encoding: "utf-8", windowsHide: true, env })
    : spawnSync(program, args, { encoding: "utf-8", windowsHide: true, env })
  if (res.error !== undefined) throw new CliError(`cannot run ${program}: ${res.error.message}`)
  return { status: res.status, stdout: res.stdout ?? "", stderr: res.stderr ?? "" }
}

/** The lines of a run's output, without their line endings. */
const lines = (text: string): string[] => text.split(/\r?\n/)

/** The first line of a run's stderr. */
const firstLine = (text: string): string => lines(text)[0] ?? ""

/** A path's physical form, or its resolved form when it cannot be read. */
function physical(path: string): string {
  try {
    return realpathSync(path)
  } catch {
    return resolve(path)
  }
}

/**
 * The root of the project: the main worktree of the repository the current folder is in, or the current folder outside
 * a repository or without `git`.
 */
function findRoot(): string {
  const program = findGit()
  if (program === null) return process.cwd()
  const rev = git(program, ["rev-parse", "--show-toplevel", "--git-dir", "--git-common-dir"])
  if (rev.status !== 0) {
    if (rev.stderr.includes("not a git repository")) return process.cwd()
    throw new CliError(`git rev-parse failed: ${firstLine(rev.stderr)}`)
  }
  const [top = "", gitDir = "", commonDir = ""] = lines(rev.stdout)
  const topLevel = resolve(top)
  const common = resolve(commonDir)
  if (physical(resolve(gitDir)) === physical(common)) return topLevel

  // A linked worktree: the main worktree is the first entry of the list.
  const list = git(program, ["worktree", "list", "--porcelain"])
  if (list.status !== 0) throw new CliError(`git worktree list failed: ${firstLine(list.stderr)}`)
  const entries = lines(list.stdout)
  const first = entries.findIndex((l) => l.startsWith("worktree "))
  if (first < 0 || entries[first + 1] === "bare") return topLevel
  const main = resolve((entries[first] as string).slice("worktree ".length))
  if (physical(main) !== physical(common)) return main

  // A linked worktree of a submodule: the first entry is the submodule's git dir, whose core.worktree is its checkout.
  const config = git(program, ["config", "core.worktree"])
  if (config.status === 0) {
    const worktree = lines(config.stdout)[0] ?? ""
    return worktree === "" ? topLevel : resolve(common, worktree)
  }
  if (config.status === 1 && config.stdout === "") return topLevel
  throw new CliError(`git config failed: ${firstLine(config.stderr)}`)
}

/** The root of the project and the folder that holds its changes. */
export function locate(): Location {
  const root = findRoot()
  return { root, changes: join(root, CHANGES_DIR) }
}
