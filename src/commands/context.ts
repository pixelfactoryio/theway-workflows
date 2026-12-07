/** `context`: what a phase loads in its first step, as one YAML document. */

import { dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { parseChangeId } from "../ids"
import { print, warning } from "../output"
import { locate } from "../project"
import { checkPhase, selectStandards } from "../standards"
import { Store } from "../store"
import { stringify, type Value, YMap } from "../yaml"

/** The repository of the script: the parent folder of the folder that holds it. */
export function repository(): string {
  return dirname(dirname(fileURLToPath(import.meta.url)))
}

/** `context <engineering|develop|document> [<change-id>]`. */
export function cmdContext(phase: string, changeId: string | null): void {
  const loc = locate()
  checkPhase(phase)
  const id = changeId === null ? null : parseChangeId(changeId)
  const repo = repository()
  const selected = selectStandards(repo, phase)
  const doc: [Value, Value][] = [
    ["home", loc.home],
    ["project", loc.key],
    ["project_dir", loc.projectDir],
    ["repository", repo],
  ]
  if (id !== null) doc.push(["change_dir", new Store(loc.changes).dirOf(id)])
  doc.push(
    ["commits", selected.named.commits],
    ["git_host", selected.named.git_host],
    ["develop", selected.named.develop],
  )
  for (const w of selected.warnings) warning(w)
  doc.push(["standards", selected.standards])
  print(stringify(new YMap(doc)))
}
