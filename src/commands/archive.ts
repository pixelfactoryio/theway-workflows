/** `archive`: moves a change to `.changes/archive/<date>-<change-id>`. */

import { CHANGE_FILE } from "../change"
import { CliError } from "../errors"
import { parseChangeId } from "../ids"
import { detail, print, warning } from "../output"
import { locate } from "../project"
import { Store } from "../store"
import { checkRead, issueLines } from "./change"

/** Today's date in the local time zone, `YYYY-MM-DD`. */
function localDate(): string {
  const d = new Date()
  const pad = (n: number): string => String(n).padStart(2, "0")
  return `${String(d.getFullYear()).padStart(4, "0")}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** `archive <change-id> [--force]`: moves a change to `.changes/archive/<date>-<change-id>`. */
export function cmdArchive(changeId: string, force: boolean): void {
  const loc = locate()
  const id = parseChangeId(changeId)
  const store = new Store(loc.changes)
  const reference = `${localDate()}-${id}`
  const source = store.dirOf(id)
  const target = store.archivedDir(reference)
  const ids = store.activeIds()
  if (!ids.includes(id)) throw new CliError(`${source} not found`)
  const listing = store.listing(id, ids)
  const read = listing === null ? null : store.readIn(listing)
  if (store.archiveTaken(reference)) throw new CliError(`${target} already exists — not archiving.`)

  const notes: [string, "warning" | "detail"][] = []
  const check = checkRead(read)
  if (!check.ok) {
    if (!force) {
      throw new CliError(`${id} has an invalid ${CHANGE_FILE} — not archiving.`, [
        ...issueLines(id, check.issues),
        "Fix it, or re-run with --force.",
      ])
    }
    notes.push([`archiving with an invalid ${CHANGE_FILE} (--force)`, "warning"])
  } else {
    const open = check.change.tasks
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => !t.done)
      .map(({ t, i }) => `${i + 1}. ${t.text.split("\n")[0] ?? ""}`)
    if (open.length > 0 && force) {
      notes.push(["archiving with open tasks (--force):", "warning"])
      notes.push(...open.map((l): [string, "detail"] => [l, "detail"]))
    } else if (open.length > 0) {
      throw new CliError(`${id} has open tasks — not archiving.`, [
        ...open,
        "Tick them with task done, or re-run with --force.",
      ])
    }
  }
  for (const [line, kind] of notes) {
    if (kind === "warning") warning(line)
    else detail(line)
  }
  try {
    store.archive(id, reference)
  } catch (e) {
    throw new CliError(`cannot move: ${(e as Error).message}`)
  }
  print(`Archived: ${target}\n`)
}
