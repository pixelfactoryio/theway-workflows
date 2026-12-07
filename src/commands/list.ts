/** `list`: the active and archived changes of the project. */

import { checkChangeText } from "../change"
import { print, warning } from "../output"
import { locate } from "../project"
import { Store } from "../store"
import { lossy } from "../text"

export function cmdList(): void {
  const loc = locate()
  const store = new Store(loc.changes)
  for (const folder of store.skipped()) warning(`${folder} is not a valid change id; skipped`)
  let text = `theway changes — ${loc.key}\n\nActive changes\n\n`
  const active = store.activeIds()
  for (const id of active) {
    const listing = store.listing(id, active)
    const files = listing?.fileCount ?? 0
    const read = listing === null ? null : store.readIn(listing)
    const check = read === null ? { ok: false as const, issues: ["not found"] } : checkChangeText(lossy(read.bytes))
    const state = check.ok
      ? `${check.change.tasks.filter((t) => t.done).length}/${check.change.tasks.length} tasks done`
      : `invalid: ${check.issues[0] ?? ""}`
    text += `  ${id.padEnd(20)} ${files} files   ${state}\n`
  }
  if (active.length === 0) text += "  No active changes.\n"
  text += "\n"
  const archived = store.archived().map((e) => e.reference)
  text += `Archived changes (${archived.length})\n\n`
  if (archived.length === 0) text += "  No archived changes.\n"
  else for (const name of archived) text += `  ${name}\n`
  text += `\nSummary: ${active.length} active change(s), ${archived.length} archived.\n`
  print(text)
}
