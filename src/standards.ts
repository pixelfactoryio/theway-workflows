/** The standards of the repository: the three it names, and the others that apply to a phase. */

import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { CliError, osReason } from "./errors"
import { byteOrder, escaped, lossy, splitHeader } from "./text"
import { parseYaml, YMap } from "./yaml"

/** The phases a standard can apply to. */
export const PHASES = ["engineering", "develop", "document"] as const

/** The standards the context names by key, never listed under `standards`. */
export const NAMED = [
  ["commits", "commits.md"],
  ["git_host", "git-host.md"],
  ["develop", "develop.md"],
] as const

/** The error `invalid phase '<phase>': …` when `phase` is not a phase. */
export function checkPhase(phase: string): void {
  if (!(PHASES as readonly string[]).includes(phase)) {
    throw new CliError(`invalid phase '${escaped(phase)}': must be engineering, develop or document`)
  }
}

/** The phases a standard applies to: its `applies_to`, all three without one; none, with a warning, when it is invalid. */
export function phasesOf(path: string): { phases: string[]; warning: string | null } {
  let text: string
  try {
    text = lossy(readFileSync(path))
  } catch (e) {
    return { phases: [], warning: `${path}: cannot be read: ${osReason(e)}; skipped` }
  }
  const all = { phases: [...PHASES], warning: null }
  const header = splitHeader(text)
  if (header.end === null) return all
  const front = header.lines.slice(1, header.end)
  const invalid = {
    phases: [],
    warning: `${path}: applies_to must list engineering, develop and/or document; skipped`,
  }
  const parsed = parseYaml(front.join("\n"))
  if (!parsed.ok) return front.some((l) => l.startsWith("applies_to:")) ? invalid : all
  const value = parsed.value
  if (value === null) return all
  if (!(value instanceof YMap)) return invalid
  const applies = value.get("applies_to")
  if (applies === undefined) return all
  if (!Array.isArray(applies) || applies.length === 0) return invalid
  const phases: string[] = []
  for (const v of applies) {
    if (typeof v !== "string" || !(PHASES as readonly string[]).includes(v)) return invalid
    phases.push(v)
  }
  return { phases, warning: null }
}

/** What `context` prints of the standards: the three named files and the paths of the others that apply. */
export type Standards = { named: Record<(typeof NAMED)[number][0], string>; standards: string[]; warnings: string[] }

/**
 * The standards of the repository `repository` for `phase`: the regular `*.md` files directly in its `standards/`
 * folder. The three named files are given by key, or the error naming the first that is missing; every other file is
 * listed when it applies to the phase, by name in byte order, with one warning per file whose `applies_to` is invalid
 * or that cannot be read.
 */
export function selectStandards(repository: string, phase: string): Standards {
  const dir = join(repository, "standards")
  const isFile = (p: string): boolean => {
    try {
      return statSync(p).isFile()
    } catch {
      return false
    }
  }
  const named = {} as Record<(typeof NAMED)[number][0], string>
  for (const [key, name] of NAMED) {
    const path = join(dir, name)
    if (!isFile(path)) throw new CliError(`standards/${name} not found in ${repository}`)
    named[key] = path
  }
  let names: string[]
  try {
    names = readdirSync(dir)
  } catch {
    names = []
  }
  const skip = new Set<string>(NAMED.map(([, name]) => name))
  const standards: string[] = []
  const warnings: string[] = []
  for (const name of names.filter((n) => n.endsWith(".md") && !skip.has(n)).sort(byteOrder)) {
    const path = join(dir, name)
    if (!isFile(path)) continue
    const { phases, warning } = phasesOf(path)
    if (warning !== null) warnings.push(warning)
    if (phases.includes(phase)) standards.push(path)
  }
  return { named, standards, warnings }
}
