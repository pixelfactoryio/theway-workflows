/** `path`: a change's folder. */

import { parseChangeId } from "../ids"
import { print } from "../output"
import { locate } from "../project"
import { Store } from "../store"

/** `path <change-id>`: the folder of a change of the project, existing or not. */
export function cmdPath(changeId: string): void {
  const loc = locate()
  const id = parseChangeId(changeId)
  print(`${new Store(loc.changes).dirOf(id)}\n`)
}
