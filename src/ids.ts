/** The ID grammars: change IDs, the verb-prefixed IDs of `validate-id`, series IDs and their members. */

import { CliError } from "./errors"
import { charCount, escaped } from "./text"

const VERBS = "add|update|refactor|remove|fix"
const CHANGE_ID_MAX = 200

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const VERB = new RegExp(`^(${VERBS})-`)
const KEBAB = new RegExp(`^(${VERBS})-[a-z0-9]+(-[a-z0-9]+)*$`)
const SERIES = new RegExp(`^(${VERBS})-[a-z0-9]+(-[a-z0-9]+)*-[0-9]{2}$`)
/** The two-digit ordinal at the end of a series member's ID. */
export const ORDINAL = /-[0-9]{2}$/
const NUMBER = /^[0-9]{1,2}$/
const LETTER = /^[a-z]$/
const DOUBLE = /-([0-9]{2})-[0-9]{2}$/
/** A series member's ID: the series ID, `-`, then a two-digit ordinal. */
export const MEMBER = /^([^\n]+)-([0-9]{2})$/

/** Why `v` is not a valid change ID, `null` when it is one. */
export function changeIdReason(v: string): string | null {
  if (v === "") return "must not be empty"
  if (charCount(v) > CHANGE_ID_MAX) return "must be at most 200 characters"
  if (!NAME.test(v)) return "must be lowercase letters and digits in words separated by single hyphens"
  return null
}

/** Whether `v` is a valid change ID. */
export const isChangeId = (v: string): boolean => changeIdReason(v) === null

/** The text after the last hyphen (the whole ID without one). */
function last(id: string): string {
  const i = id.lastIndexOf("-")
  return i < 0 ? id : id.slice(i + 1)
}

/** Why an ID breaks the verb-prefixed kebab-case grammar. */
function formatReason(id: string): string | null {
  if (id === "") return "empty change id"
  if (/[A-Z]/.test(id)) return "uppercase letters are not allowed; use lowercase kebab-case"
  if (id.includes("_")) return "underscores are not allowed; use kebab-case (-)"
  if (!VERB.test(id)) return "must start with a verb prefix: add-, update-, refactor-, remove- or fix-"
  if (!KEBAB.test(id)) return "must be kebab-case: lowercase [a-z0-9] segments joined by single hyphens"
  return null
}

/** Why `id` is not a valid change ID outside a series. */
export function standaloneReason(id: string): string | null {
  const format = formatReason(id)
  if (format !== null) return format
  if (ORDINAL.test(id)) {
    return `ends in an ordinal (-${last(id)}) but is not a series member; drop it or pass --series`
  }
  if (NUMBER.test(last(id))) {
    return `ends in a number (-${last(id)}); ordinals are only for series members (--series), as -NN`
  }
  return null
}

/** Why `id` is not a valid series member ID. */
export function seriesReason(id: string): string | null {
  const format = formatReason(id)
  if (format !== null) return format
  if (LETTER.test(last(id))) {
    return `letter suffix (-${last(id)}) is not allowed; series members end in a two-digit ordinal (-NN, e.g. -01)`
  }
  if (!SERIES.test(id)) return "series member must end in a zero-padded two-digit ordinal (-NN, e.g. -01)"
  if (last(id) === "00") return "series ordinal must start at 01, not 00"
  const m = DOUBLE.exec(id)
  if (m !== null) return `double ordinal (-${m[1]}-${last(id)}); a series member carries exactly one -NN`
  return null
}

/** Why a series ID (its trailing `-NN` already removed) is invalid. */
export function seriesIdReason(id: string): string | null {
  const format = formatReason(id)
  if (format !== null) return format
  const tail = last(id)
  if (NUMBER.test(tail)) return `ends in a number (-${tail}); a series id cannot end in a number`
  return null
}

/** The line `invalid change id '<id>': <reason>`. */
export function invalidId(id: string, reason: string): string {
  return `invalid change id '${escaped(id)}': ${reason}`
}

/** `id` once it is a valid change ID, else the error `invalid change id '<id>': <reason>`. */
export function parseChangeId(id: string): string {
  const reason = changeIdReason(id)
  if (reason !== null) throw new CliError(invalidId(id, reason))
  return id
}
