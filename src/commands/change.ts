/** `change` and `task done`: a change's tasks, read and ticked. */

import { type Change, CHANGE_FILE, checkChangeText, type ChangeCheck, tickedText } from "../change"
import { CliError } from "../errors"
import { parseChangeId } from "../ids"
import { print } from "../output"
import { locate } from "../project"
import { type FileRead, Store } from "../store"
import { escaped, lossy } from "../text"

const TASK_NUMBER = /^[1-9][0-9]*$/

/** The path of a change's file relative to the project's root, as error lines name it. */
const changeRel = (id: string): string => `.changes/${id}/${CHANGE_FILE}`

/** The check of a `change.yaml` read from the store: `not found` when it is `null`. */
export function checkRead(read: FileRead | null): ChangeCheck {
  return read === null ? { ok: false, issues: ["not found"] } : checkChangeText(lossy(read.bytes))
}

/** The error lines of `issues` for the change `id`: `.changes/<id>/change.yaml: <issue>`. */
export function issueLines(id: string, issues: string[]): string[] {
  return issues.map((issue) => `${changeRel(id)}: ${issue}`)
}

/** `change <change-id>`: checks `change.yaml` and prints the change as JSON. */
export function cmdChange(changeId: string): void {
  const loc = locate()
  const id = parseChangeId(changeId)
  const store = new Store(loc.changes)
  const check = checkRead(store.readChange(id))
  if (!check.ok) throw new CliError(issueLines(id, check.issues))
  const doc = {
    id,
    dir: store.dirOf(id),
    description: check.change.description,
    tasks: check.change.tasks.map((t, i) => ({ n: i + 1, text: t.text, done: t.done })),
  }
  print(`${JSON.stringify(doc, null, 2)}\n`)
}

/** What ticking decided: the text to write against the version it was read at, `null` when nothing changes, and the counts after. */
export type Ticks = { write: { text: string; base: string } | null; done: number; total: number }

/** Decides how to tick the tasks numbered `numbers` (from 1) of the change `id` whose `change.yaml` is `read`. */
export function planTicks(id: string, read: FileRead | null, numbers: string[]): Ticks {
  if (read === null) throw new CliError(issueLines(id, ["not found"]))
  const check = checkRead(read)
  if (!check.ok) throw new CliError(issueLines(id, check.issues))
  const total = check.change.tasks.length
  const errors: string[] = []
  for (const n of numbers) {
    if (!TASK_NUMBER.test(n)) errors.push(`${changeRel(id)}: task ${escaped(n)}: not a task number`)
    else if (Number(n) > total) errors.push(`${changeRel(id)}: task ${n}: no such task (1 to ${total})`)
  }
  if (errors.length > 0) throw new CliError(errors)

  const todo: number[] = []
  for (const n of numbers.map(Number)) {
    if (!todo.includes(n) && !(check.change.tasks[n - 1] as { done: boolean }).done) todo.push(n)
  }
  let write: Ticks["write"] = null
  if (todo.length > 0) {
    let text = lossy(read.bytes)
    let change: Change = check.change
    for (const n of todo) {
      const edited = tickedText(text, change, n - 1)
      if (!edited.ok) throw new CliError(`${changeRel(id)}: ${edited.reason}`)
      text = edited.text
      change = edited.change
    }
    write = { text, base: read.version }
  }
  const done = check.change.tasks.filter((t, i) => t.done || todo.includes(i + 1)).length
  return { write, done, total }
}

/** Writes the text `ticks` decided once, against the version it was read at. */
export function applyTicks(store: Store, id: string, ticks: Ticks): void {
  if (ticks.write === null) return
  let result: string
  try {
    result = store.writeChange(id, Buffer.from(ticks.write.text, "utf-8"), ticks.write.base)
  } catch (e) {
    throw new CliError(`${changeRel(id)}: cannot write: ${(e as Error).message}`)
  }
  if (result === "conflict")
    throw new CliError(`${changeRel(id)}: changed on disk while ticking; run the command again`)
}

/** `task done <change-id> <n>...`: ticks the tasks numbered `<n>`. */
export function cmdTaskDone(changeId: string, numbers: string[]): void {
  const loc = locate()
  const id = parseChangeId(changeId)
  const store = new Store(loc.changes)
  const ticks = planTicks(id, store.readChange(id), numbers)
  applyTicks(store, id, ticks)
  print(`${ticks.done}/${ticks.total} tasks done\n`)
}
