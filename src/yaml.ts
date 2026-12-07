/**
 * YAML text: one parse of a text gives its first document's tree, its value with aliases resolved, and its error with
 * the line it is on; and the YAML text of a value. No file system access.
 */

import { type Document, isAlias, isMap, isPair, isScalar, isSeq, Parser, parseDocument, Scalar } from "yaml"
import { charCount } from "./text"

/** A YAML map, its keys kept as written and in order. */
export class YMap {
  constructor(readonly entries: [Value, Value][]) {}

  /** The value of the string key `key`; `undefined` when absent. */
  get(key: string): Value | undefined {
    for (const [k, v] of this.entries) if (typeof k === "string" && k === key) return v
    return undefined
  }

  /** Whether the map holds the string key `key`. */
  has(key: string): boolean {
    return this.get(key) !== undefined
  }
}

/** A YAML value: a scalar, a list, or a map. */
export type Value = null | boolean | number | string | Value[] | YMap

/** A node of the tree the `yaml` package builds. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type YNode = any

/** A scalar value as text: a string as it is, any other scalar as its YAML text; a list or a map has none, `""`. */
export function scalarText(v: Value): string {
  if (v === null) return "null"
  if (typeof v === "boolean") return v ? "true" : "false"
  if (typeof v === "number") {
    if (v === Infinity) return "inf"
    if (v === -Infinity) return "-inf"
    return String(v)
  }
  if (typeof v === "string") return v
  return ""
}

/** Why a text is not valid YAML, with the 1-based line of the error. */
export type YamlError = { reason: string; line: number }

/** The prefix of the tags of the YAML core schema. */
const CORE_SCHEMA = "tag:yaml.org,2002:"

/** The most nodes the aliases of a text may expand to. */
const ALIAS_BUDGET = 100_000

/** The reasons of the `yaml` package's error codes that have their own wording. */
const REASONS: Record<string, string> = {
  DUPLICATE_KEY: "duplicated key in mapping",
  MULTIPLE_DOCS: "more than one document",
}

/** The 1-based line and column of the offset `at` of `text`. */
function position(text: string, at: number): { line: number; col: number } {
  const before = text.slice(0, Math.max(0, Math.min(at, text.length)))
  const line = before.split("\n").length
  const start = before.lastIndexOf("\n") + 1
  return { line, col: charCount(before.slice(start)) + 1 }
}

/** The error `invalid YAML: <info> at line <L>, column <C>` of `info` at the offset `at`. */
function yamlError(text: string, info: string, at: number): YamlError {
  const reason = info.endsWith(":") ? info.slice(0, -1) : info
  const { line, col } = position(text, at)
  const failing = text.split("\n")[line - 1] ?? ""
  const hint = failing.includes("${{") ? "; quote a ${{ … }} reference written inside {…}" : ""
  return { reason: `invalid YAML: ${reason} at line ${line}, column ${col}${hint}`, line }
}

/** A text's first document, its tree, the node each alias names, and the first reason it is not valid YAML. */
export class Doc {
  readonly text: string
  readonly doc: Document.Parsed
  /** The root node of the first document; `null` when it has none. */
  readonly root: YNode | null
  /** The node each alias names, `null` when it names no complete node. */
  readonly targets = new Map<YNode, YNode | null>()
  private readonly firstError: YamlError | null

  constructor(text: string) {
    this.text = text
    this.doc = parseDocument(text, { prettyErrors: false, keepSourceTokens: true })
    this.root = this.doc.contents ?? null
    const found: { at: number; info: string }[] = this.doc.errors.map((e) => ({
      at: e.pos[0],
      info: REASONS[e.code] ?? e.message,
    }))
    found.push(...this.walk())
    found.sort((a, b) => a.at - b.at)
    const first = found[0]
    this.firstError = first === undefined ? null : yamlError(text, first.info, first.at)
  }

  /**
   * Reads the tree in document order: the node each alias names, a key that is not a scalar, and aliases that
   * expand past the budget.
   */
  private walk(): { at: number; info: string }[] {
    const problems: { at: number; info: string }[] = []
    const anchors = new Map<string, { node: YNode; size: number }>()
    const started = new Set<string>()
    let budget = ALIAS_BUDGET
    const start = (n: YNode): number => (n?.range?.[0] as number | undefined) ?? 0
    const visit = (n: YNode): number => {
      let size = 1
      if (n === null || n === undefined) return 1
      if (isAlias(n)) {
        const named = anchors.get(n.source)
        this.targets.set(n, named?.node ?? null)
        if (!started.has(n.source)) problems.push({ at: start(n), info: "while parsing node, found unknown anchor" })
        if (named === undefined) return 1
        if (named.size > budget) {
          problems.push({
            at: start(n),
            info: "alias expansion exceeded the maximum node budget (possible billion-laughs attack)",
          })
        } else {
          budget -= named.size
        }
        return named.size
      }
      const anchor = typeof n.anchor === "string" && n.anchor !== "" ? (n.anchor as string) : null
      if (anchor !== null) started.add(anchor)
      if (isSeq(n)) {
        for (const item of n.items) size += visit(item)
      } else if (isMap(n)) {
        for (const pair of n.items) {
          const key = isPair(pair) ? pair.key : pair
          visit(key)
          const plain =
            key === null ||
            key === undefined ||
            isScalar(key) ||
            (isAlias(key) && !isMap(this.targets.get(key)) && !isSeq(this.targets.get(key)))
          if (!plain) problems.push({ at: start(key), info: "a key must be a plain value" })
          size += 1 + visit(isPair(pair) ? pair.value : null)
        }
      }
      if (anchor !== null) anchors.set(anchor, { node: n, size })
      return size
    }
    visit(this.root)
    return problems
  }

  /** The first reason the text is not valid YAML, `null` when it is. */
  error(): YamlError | null {
    return this.firstError
  }

  /** The text's value, aliases resolved (`null` for a text with no document), or its error. */
  value(): { ok: true; value: Value } | { ok: false; error: YamlError } {
    if (this.firstError !== null) return { ok: false, error: this.firstError }
    return { ok: true, value: this.valueOf(this.root) }
  }

  /** The value of a node; an alias that names nothing is `null`. */
  valueOf(n: YNode): Value {
    if (n === null || n === undefined) return null
    if (isAlias(n)) {
      const target = this.targets.get(n)
      return target === null || target === undefined ? null : this.valueOf(target)
    }
    if (isSeq(n)) return n.items.map((i: YNode) => this.valueOf(i))
    if (isMap(n)) {
      return new YMap(
        n.items.map((p: YNode): [Value, Value] =>
          isPair(p) ? [this.valueOf(p.key), this.valueOf(p.value)] : [this.valueOf(p), null],
        ),
      )
    }
    if (isScalar(n)) {
      if (typeof n.tag === "string" && n.tag !== "") return this.taggedValue(n)
      const v = n.value
      if (v === null || v === undefined) return null
      if (typeof v === "boolean" || typeof v === "number" || typeof v === "string") return v
      if (typeof v === "bigint") return Number(v)
      return n.source === undefined ? String(v) : String(n.source)
    }
    return null
  }

  /** The tag tokens of the text, in order: each one's offset and its text as written. */
  private tags: { offset: number; source: string }[] | null = null

  /** The tag of the scalar `n` as written: the last tag token before its value. */
  private writtenTag(n: YNode): string {
    if (this.tags === null) {
      const found: { offset: number; source: string }[] = []
      const walk = (t: unknown): void => {
        if (Array.isArray(t)) t.forEach(walk)
        else if (t !== null && typeof t === "object") {
          const token = t as { type?: unknown; offset?: unknown; source?: unknown }
          if (token.type === "tag" && typeof token.offset === "number" && typeof token.source === "string") {
            found.push({ offset: token.offset, source: token.source })
          } else Object.values(t).forEach(walk)
        }
      }
      for (const token of new Parser().parse(this.text)) walk(token)
      this.tags = found.sort((a, b) => a.offset - b.offset)
    }
    const start = n.range[0] as number
    let tag = ""
    for (const t of this.tags) if (t.offset < start) tag = t.source
    return tag
  }

  /**
   * The value of a scalar written with a tag, as v0.30.0 reads it: a quoted or block scalar is its text; a plain one
   * with a tag outside the core schema (a verbatim `!<…>` tag included) is its text, with a core-schema tag the value
   * of that type, `null` when its text is not one.
   */
  private taggedValue(n: YNode): Value {
    const text = typeof n.source === "string" ? n.source : String(n.value ?? "")
    if (n.type !== Scalar.PLAIN) return text
    const tag = n.tag as string
    if (!tag.startsWith(CORE_SCHEMA) || this.writtenTag(n).startsWith("!<")) return text
    switch (tag.slice(CORE_SCHEMA.length)) {
      case "bool":
        return text === "true" ? true : text === "false" ? false : null
      case "int": {
        if (!/^[+-]?[0-9]+$/.test(text)) return null
        const i = BigInt(text)
        return i >= -(2n ** 63n) && i < 2n ** 63n ? Number(i) : null
      }
      case "float":
        if (/^(\.inf|\.Inf|\.INF|\+\.inf|\+\.Inf|\+\.INF)$/.test(text)) return Infinity
        if (/^-\.(inf|Inf|INF)$/.test(text)) return -Infinity
        if (/^\.(nan|NaN|NAN)$/.test(text)) return NaN
        return /^[+-]?([0-9]+\.?[0-9]*|\.[0-9]+)([eE][+-]?[0-9]+)?$/.test(text) ? Number(text) : null
      case "str":
        return text
      default:
        return null
    }
  }
}

/** The YAML root of `text` (`null` for a text with no document), or its error. */
export function parseYaml(text: string): { ok: true; value: Value } | { ok: false; error: YamlError } {
  return new Doc(text).value()
}

/** Whether `s` reads back as itself when written plain as the value of `k: `. */
export function readsPlain(s: string): boolean {
  if (s === "" || s.includes("\n") || s.includes("\r")) return false
  const read = parseYaml(`k: ${s}`)
  if (!read.ok || !(read.value instanceof YMap)) return false
  return read.value.entries.length === 1 && read.value.get("k") === s
}

/** `s` as a YAML scalar: plain when it reads back as itself, else double-quoted with JSON escaping. */
export function quotedUnlessPlain(s: string): string {
  return readsPlain(s) ? s : JSON.stringify(s)
}

function scalarYaml(v: Value): string {
  if (typeof v === "string") return quotedUnlessPlain(v)
  if (Array.isArray(v)) return v.length === 0 ? "[]" : ""
  if (v instanceof YMap) return v.entries.length === 0 ? "{}" : ""
  return scalarText(v)
}

function emitMap(entries: [Value, Value][], indent: number): string {
  const pad = " ".repeat(indent)
  let out = ""
  for (const [k, v] of entries) {
    const key = quotedUnlessPlain(scalarText(k))
    if (v instanceof YMap && v.entries.length > 0) {
      out += `${pad}${key}:\n${emitMap(v.entries, indent + 2)}`
    } else if (Array.isArray(v) && v.length > 0) {
      out += `${pad}${key}:\n${emitSeq(v, indent + 2)}`
    } else {
      out += `${pad}${key}: ${scalarYaml(v)}\n`
    }
  }
  return out
}

function emitSeq(items: Value[], indent: number): string {
  const pad = " ".repeat(indent)
  let out = ""
  for (const item of items) {
    if (item instanceof YMap && item.entries.length > 0) {
      out += `${pad}- ${emitMap(item.entries, indent + 2).slice(indent + 2)}`
    } else if (Array.isArray(item) && item.length > 0) {
      out += `${pad}- ${emitSeq(item, indent + 2).slice(indent + 2)}`
    } else {
      out += `${pad}- ${scalarYaml(item)}\n`
    }
  }
  return out
}

/**
 * The YAML text of a value: block style, two-space indent, map keys in order, a list under a key as `key:` then
 * `  - item` lines, `{}` and `[]` for empty collections, strings plain when they read back as themselves, else
 * double-quoted.
 */
export function stringify(v: Value): string {
  if (v instanceof YMap && v.entries.length > 0) return emitMap(v.entries, 0)
  if (Array.isArray(v) && v.length > 0) return emitSeq(v, 0)
  return `${scalarYaml(v)}\n`
}
