/**
 * Where the project's data is: the theway home, the project key and folder, and the folder that holds its changes.
 * The only code that runs `theway`.
 */

import { spawnSync } from "node:child_process"
import { readdirSync, statSync } from "node:fs"
import { delimiter, join } from "node:path"
import { CliError, RawError } from "./errors"

/** The theway home, the project's key and folder, and the folder that holds its changes. */
export type Location = { home: string; key: string; projectDir: string; changes: string }

/** The theway program on the `PATH`, looked up as a shell would; `null` when none is found. */
export function findTheway(env: NodeJS.ProcessEnv = process.env): string | null {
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
      const candidate = join(folder, "theway")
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
      const wanted = `theway${ext}`.toLowerCase()
      const name = names.find((n) => n.toLowerCase() === wanted)
      if (name !== undefined && isFile(join(folder, name))) return join(folder, name)
    }
  }
  return null
}

/** The stdout of `theway <command>` run in the caller's folder and environment; its stderr when it fails. */
function theway(program: string, command: "path" | "project"): string {
  const script = /\.(cmd|bat)$/i.test(program)
  const res = script
    ? spawnSync(`"${program}" ${command}`, { shell: true, encoding: "utf-8", windowsHide: true })
    : spawnSync(program, [command], { encoding: "utf-8", windowsHide: true })
  if (res.error !== undefined) throw new CliError(`cannot run ${program}: ${res.error.message}`)
  if (res.status !== 0) throw new RawError(res.stderr ?? "")
  return res.stdout ?? ""
}

/**
 * The theway home (`theway path`) and the project (`theway project`) of the current folder, and the folder that holds
 * the project's changes.
 */
export function locate(): Location {
  const program = findTheway()
  if (program === null) throw new CliError("theway is not on the PATH")
  const home = theway(program, "path").split(/\r?\n/)[0] ?? ""
  const lines = theway(program, "project").split(/\r?\n/)
  const field = (name: string): string => {
    const line = lines.find((l) => l.startsWith(`${name}: `))
    if (line === undefined) throw new CliError(`theway project printed no ${name} line`)
    return line.slice(name.length + 2)
  }
  const key = field("key")
  const projectDir = field("dir")
  return { home, key, projectDir, changes: join(projectDir, "changes") }
}
