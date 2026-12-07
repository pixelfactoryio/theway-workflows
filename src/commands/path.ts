/** `path`: a change's folder. */

import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { CliError, osReason } from "../errors"
import { parseChangeId } from "../ids"
import { print } from "../output"
import { locate } from "../project"
import { Store } from "../store"

/** The `.gitignore` the changes folder gets when it is created: everything in the folder is out of git. */
const IGNORE_ALL = "*\n"

/**
 * Creates the changes folder `changes` with its `.gitignore` when it does not exist; writes nothing when it does, so a
 * deleted `.gitignore` is never written back.
 */
function ensureChanges(changes: string): void {
  if (existsSync(changes)) return
  const write = (path: string, f: () => void): void => {
    try {
      f()
    } catch (e) {
      throw new CliError(`cannot create ${path}: ${osReason(e)}`)
    }
  }
  write(changes, () => mkdirSync(changes))
  const ignore = join(changes, ".gitignore")
  write(ignore, () => writeFileSync(ignore, IGNORE_ALL))
}

/** `path <change-id>`: the folder of a change of the project, existing or not; creates the changes folder if missing. */
export function cmdPath(changeId: string): void {
  const loc = locate()
  const id = parseChangeId(changeId)
  ensureChanges(loc.changes)
  print(`${new Store(loc.changes).dirOf(id)}\n`)
}
