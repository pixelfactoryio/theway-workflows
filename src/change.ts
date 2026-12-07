/**
 * The text of a `change.yaml`: its check, and the edit that ticks a task. No file system access.
 */

import { isAlias, isMap, isPair, isScalar, isSeq, Scalar } from "yaml"
import { escaped } from "./text"
import { Doc, scalarText, type Value, type YNode, YMap } from "./yaml"

/** The file of a change that holds its description and tasks. */
export const CHANGE_FILE = "change.yaml"
export const CHANGE_VERSION = "theway.change/v1beta1"
const ROOT_KEYS = ["version", "description", "tasks"] as const
const ANCHOR = "anchors and aliases are not allowed"

export type Task = { text: string; done: boolean }
export type Change = { description: string; tasks: Task[] }

/** The change a `change.yaml` text holds, or every reason it is invalid. */
export type ChangeCheck = { ok: true; change: Change } | { ok: false; issues: string[] }

/** The reasons the edit of a task is refused. */
export const POSITION = "no task at that position"
export const CHECK = "change.yaml does not pass the check"

/** Whether `v` is a string with more than white space. */
const nonEmpty = (v: Value | undefined): boolean => typeof v === "string" && v.trim() !== ""

/** A task's `<where>: <message>` errors, in its key order, then its missing keys. */
function taskIssues(v: Value, at: string): string[] {
  if (!(v instanceof YMap)) return [`${at}: must be a map`]
  const out: string[] = []
  for (const [k, value] of v.entries) {
    const key = scalarText(k)
    if (key === "text") {
      if (!nonEmpty(value)) out.push(`${at}.text: must be a non-empty string`)
    } else if (key === "done") {
      if (typeof value !== "boolean") out.push(`${at}.done: must be true or false`)
    } else {
      out.push(`${at}.${escaped(key)}: unknown key`)
    }
  }
  if (!v.has("text")) out.push(`${at}.text: is required`)
  return out
}

/** A key node as text: a scalar's text, `""` for any other node. */
function nodeKey(doc: Doc, key: YNode): string {
  if (key === null || key === undefined) return "null"
  return isScalar(key) ? scalarText(doc.valueOf(key)) : ""
}

/** Whether a node carries an anchor or is an alias. */
const anchored = (n: YNode): boolean =>
  n !== null && n !== undefined && (isAlias(n) || (typeof n.anchor === "string" && n.anchor !== ""))

/**
 * One `<where>: anchors and aliases are not allowed` line per anchor and per alias of the document, in document order.
 * `<where>` is the node's path, never deeper than `tasks[i].<key>`; the root and the root map's keys have no path.
 */
function anchorIssues(doc: Doc): string[] {
  const out: string[] = []
  const root = doc.root
  if (root === null) return out
  const flag = (n: YNode, at: string | null): void => {
    if (anchored(n)) out.push(at === null ? ANCHOR : `${at}: ${ANCHOR}`)
  }
  const all = (n: YNode, at: string | null): void => {
    flag(n, at)
    if (isSeq(n)) for (const i of n.items) all(i, at)
    else if (isMap(n)) {
      for (const p of n.items) {
        all(isPair(p) ? p.key : p, at)
        all(isPair(p) ? p.value : null, at)
      }
    }
  }
  if (!isMap(root)) {
    all(root, null)
    return out
  }
  flag(root, null)
  for (const p of root.items as YNode[]) {
    const k = p.key
    const v = p.value
    all(k, null)
    const key = escaped(nodeKey(doc, k))
    if (!isSeq(v) || key !== "tasks") {
      all(v, key)
      continue
    }
    flag(v, "tasks")
    v.items.forEach((task: YNode, i: number) => {
      const at = `tasks[${i}]`
      if (!isMap(task)) {
        all(task, at)
        return
      }
      flag(task, at)
      for (const pair of task.items as YNode[]) {
        all(pair.key, at)
        all(pair.value, `${at}.${escaped(nodeKey(doc, pair.key))}`)
      }
    })
  }
  return out
}

/** The check of a parsed `change.yaml`. */
function checkDoc(doc: Doc): ChangeCheck {
  const read = doc.value()
  if (!read.ok) return { ok: false, issues: [read.error.reason] }
  const anchors = anchorIssues(doc)
  if (anchors.length > 0) return { ok: false, issues: anchors }
  const root = read.value
  if (!(root instanceof YMap)) return { ok: false, issues: ["must be a map"] }

  const issues: string[] = []
  for (const [k, value] of root.entries) {
    const key = scalarText(k)
    if (key === "version") {
      if (value !== CHANGE_VERSION) issues.push(`version: must be ${CHANGE_VERSION}`)
    } else if (key === "description") {
      if (!nonEmpty(value) || (typeof value === "string" && /[\r\n]/.test(value))) {
        issues.push("description: must be a non-empty string on one line")
      }
    } else if (key === "tasks") {
      if (Array.isArray(value) && value.length > 0) {
        value.forEach((t, i) => issues.push(...taskIssues(t, `tasks[${i}]`)))
      } else {
        issues.push("tasks: must be a list with at least one task")
      }
    } else {
      issues.push(`${escaped(key)}: unknown key`)
    }
  }
  for (const key of ROOT_KEYS) if (!root.has(key)) issues.push(`${key}: is required`)
  if (issues.length > 0) return { ok: false, issues }

  const items = root.get("tasks") as Value[]
  const tasks = items.map((t) => {
    const map = t as YMap
    const text = map.get("text")
    return { text: typeof text === "string" ? text : "", done: map.get("done") === true }
  })
  const description = root.get("description")
  return { ok: true, change: { description: typeof description === "string" ? description : "", tasks } }
}

/** The change a `change.yaml` text holds, or every reason it is invalid, in the file's key order, then the missing keys. */
export function checkChangeText(text: string): ChangeCheck {
  return checkDoc(new Doc(text))
}

/** The line break that ends the line before `at` in `text`, `\n` when there is none. */
function breakBefore(text: string, at: number): string {
  const i = text.lastIndexOf("\n", at - 1)
  if (i < 0) return "\n"
  return i > 0 && text[i - 1] === "\r" ? "\r\n" : "\n"
}

/** The offset past the line break that ends the line of `at`, the text's end when that line has none. */
function pastLine(text: string, at: number): number {
  const i = text.indexOf("\n", at)
  return i < 0 ? text.length : i + 1
}

/** The offset past the lines after `at` that hold only spaces and tabs, `at` being a line's start. */
function pastBlankLines(text: string, at: number): number {
  let pos = at
  for (;;) {
    const end = text.indexOf("\n", pos)
    if (end < 0) {
      return /^[ \t\r]*$/.test(text.slice(pos)) && pos < text.length ? text.length : pos
    }
    if (!/^[ \t\r]*$/.test(text.slice(pos, end))) return pos
    pos = end + 1
  }
}

/** The 0-based column of the offset `at` in its line. */
function columnOf(text: string, at: number): number {
  return at - (text.lastIndexOf("\n", at - 1) + 1)
}

/** The offset of the first `?` that starts a pair of the block map `task`, `null` when no key of it is explicit. */
function explicitKeyAt(task: YNode): number | null {
  for (const item of (task.srcToken?.items ?? []) as { start: { type: string; offset: number }[] }[]) {
    const mark = item.start.find((t) => t.type === "explicit-key-ind")
    if (mark !== undefined) return mark.offset
  }
  return null
}

/**
 * `text` with a `done: true` line inserted in the block map `task`, after its last pair; as `? done` and `: true`
 * lines at the column of the `?` when a key of the map is explicit.
 */
function insertBlock(text: string, task: YNode): string {
  const pairs = task.items as YNode[]
  const first = pairs[0]
  const last = pairs[pairs.length - 1]
  const explicit = explicitKeyAt(task)
  const indent = " ".repeat(columnOf(text, explicit ?? (first.key.range[0] as number)))
  const value = last.value ?? last.key
  const blockScalar = isScalar(value) && (value.type === Scalar.BLOCK_LITERAL || value.type === Scalar.BLOCK_FOLDED)
  const end = value.range[1] as number
  let at: number
  if (blockScalar && end > 0 && text[end - 1] === "\n") at = pastBlankLines(text, end)
  else at = pastLine(text, end)
  const eol = breakBefore(text, at)
  const line = explicit === null ? `${indent}done: true` : `${indent}? done${eol}${indent}: true`
  if (at > 0 && text[at - 1] === "\n") return `${text.slice(0, at)}${line}${eol}${text.slice(at)}`
  return `${text.slice(0, at)}${eol}${line}${text.slice(at)}`
}

/** The offset where the scalar `value` starts with its tag, when it carries one. */
function startWithTag(text: string, value: YNode): number {
  const start = value.range[0] as number
  if (value.tag === undefined || value.tag === null) return start
  let i = start
  while (i > 0 && /[ \t\r\n]/.test(text[i - 1] as string)) i--
  let j = i
  while (j > 0 && !/[ \t\r\n]/.test(text[j - 1] as string)) j--
  return text[j] === "!" ? j : start
}

/**
 * `text`, whose check gave `change`, with the task at `index` (from 0) ticked, and the check of the result. The edit
 * sets an existing `done` value to `true`, or inserts one `done: true` in the task's map, and keeps every other byte;
 * an edit that changes nothing returns the source text. The result must pass the check.
 */
export function tickedText(
  text: string,
  change: Change,
  index: number,
): { ok: true; text: string; change: Change } | { ok: false; reason: string } {
  const refused = (reason: string) => ({ ok: false as const, reason })
  const doc = new Doc(text)
  if (doc.error() !== null) return refused(CHECK)
  const root = doc.root
  if (!isMap(root)) return refused(CHECK)
  const seq = root.get("tasks", true)
  if (!isSeq(seq)) return refused(CHECK)
  if (index < 0 || index >= seq.items.length) return refused(POSITION)
  const task = seq.items[index] as YNode
  if (!isMap(task) || (task.tag !== undefined && task.tag !== null)) return refused(CHECK)

  const pair = (task.items as YNode[]).find((p) => isScalar(p.key) && p.key.value === "done")
  let printed: string
  if (pair !== undefined) {
    const value: YNode = pair.value
    if (!isScalar(value)) return refused(CHECK)
    if (value.value === true) return { ok: true, text, change }
    const end = (pair.value as YNode).range[1] as number
    printed = `${text.slice(0, startWithTag(text, pair.value))}true${text.slice(end)}`
  } else if (task.flow === true) {
    const items = task.items as YNode[]
    const last = items[items.length - 1]
    const end = (last.value ?? last.key).range[1] as number
    printed = `${text.slice(0, end)}, done: true${text.slice(end)}`
  } else {
    printed = insertBlock(text, task)
  }
  if (printed === text) return { ok: true, text, change }
  const checked = checkChangeText(printed)
  if (!checked.ok) return refused(CHECK)
  return { ok: true, text: printed, change: checked.change }
}
