/**
 * The changes script: lists, checks, edits and archives the changes of a project. Run as
 * `node <repository>/scripts/changes.mjs <command>`.
 */

import { cmdArchive } from "./commands/archive"
import { cmdChange, cmdTaskDone } from "./commands/change"
import { cmdContext } from "./commands/context"
import { cmdNextId, cmdValidateId } from "./commands/ids"
import { cmdList } from "./commands/list"
import { cmdPath } from "./commands/path"
import { CliError, PathError, PREFIX, RawError } from "./errors"
import { stderr } from "./output"

/** The usage line of each command. */
const USAGE = {
  list: "list",
  archive: "archive <change-id> [--force]",
  change: "change <change-id>",
  task: "task done <change-id> <n>...",
  path: "path <change-id>",
  context: "context <engineering|develop|document> [<change-id>]",
  "next-id": "next-id <series-id> [--count <n>]",
  "validate-id": "validate-id <id> [--series]",
} as const

type Command = keyof typeof USAGE

/** A wrong call of the command `command`. */
class UsageError extends Error {
  constructor(readonly command: Command | null) {
    super("usage")
  }
}

/** The arguments of a command: its positionals, the flags given and the last value of each option given. */
type Args = { positionals: string[]; flags: Set<string>; values: Map<string, string> }

/**
 * Reads `args` for `command`, which takes the flags `flags` and the options with a value `options`: `--name` or
 * `--name=value`; a repeated option keeps its last value; `--` ends the options; any other `-` argument is unknown.
 */
function parseArgs(command: Command, args: string[], flags: string[], options: string[]): Args {
  const out: Args = { positionals: [], flags: new Set(), values: new Map() }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string
    if (arg === "--") {
      out.positionals.push(...args.slice(i + 1))
      break
    }
    if (arg.startsWith("--")) {
      const eq = arg.indexOf("=")
      const name = eq < 0 ? arg.slice(2) : arg.slice(2, eq)
      if (options.includes(name)) {
        let value: string | undefined
        if (eq >= 0) value = arg.slice(eq + 1)
        else value = args[++i]
        if (value === undefined) throw new UsageError(command)
        out.values.set(name, value)
      } else if (flags.includes(name) && eq < 0) {
        out.flags.add(name)
      } else {
        throw new UsageError(command)
      }
    } else if (arg.startsWith("-") && arg !== "-") {
      throw new UsageError(command)
    } else {
      out.positionals.push(arg)
    }
  }
  return out
}

/** Requires between `min` and `max` positionals. */
function count(command: Command, a: Args, min: number, max: number): string[] {
  if (a.positionals.length < min || a.positionals.length > max) throw new UsageError(command)
  return a.positionals
}

/** A `<change-id>` argument: any text but the empty one. */
function nonEmpty(id: string): string {
  if (id === "") throw new CliError("invalid change id '': must not be empty")
  return id
}

/** A `--count` value: a positive integer, digits only, that fits in 64 bits. */
function positive(value: string): bigint {
  if (!/^[1-9][0-9]*$/.test(value) || BigInt(value) > 18446744073709551615n) {
    throw new CliError("--count: must be a positive integer")
  }
  return BigInt(value)
}

/** Runs the command of `argv`. */
function run(argv: string[]): void {
  const [name, ...rest] = argv
  switch (name) {
    case "list": {
      count("list", parseArgs("list", rest, [], []), 0, 0)
      return cmdList()
    }
    case "archive": {
      const a = parseArgs("archive", rest, ["force"], [])
      const [id] = count("archive", a, 1, 1)
      return cmdArchive(nonEmpty(id as string), a.flags.has("force"))
    }
    case "change": {
      const [id] = count("change", parseArgs("change", rest, [], []), 1, 1)
      return cmdChange(nonEmpty(id as string))
    }
    case "task": {
      const [sub, ...more] = rest
      if (sub !== "done") throw new UsageError(null)
      const [id, ...numbers] = count("task", parseArgs("task", more, [], []), 2, Infinity)
      return cmdTaskDone(nonEmpty(id as string), numbers)
    }
    case "path": {
      const [id] = count("path", parseArgs("path", rest, [], []), 1, 1)
      return cmdPath(id as string)
    }
    case "context": {
      const [phase, id] = count("context", parseArgs("context", rest, [], []), 1, 2)
      return cmdContext(phase as string, id ?? null)
    }
    case "next-id": {
      const a = parseArgs("next-id", rest, [], ["count"])
      const [series] = count("next-id", a, 1, 1)
      const n = a.values.get("count")
      return cmdNextId(series as string, n === undefined ? 1n : positive(n))
    }
    case "validate-id": {
      const a = parseArgs("validate-id", rest, ["series"], [])
      const [id] = count("validate-id", a, 1, 1)
      return cmdValidateId(id as string, a.flags.has("series"))
    }
    default:
      throw new UsageError(null)
  }
}

/** The text of a usage error. */
function usage(command: Command | null): string {
  if (command !== null) return `${PREFIX} usage: ${USAGE[command]}\n`
  return `${PREFIX} usage:\n${Object.values(USAGE)
    .map((l) => `  ${l}\n`)
    .join("")}`
}

for (const stream of [process.stdout, process.stderr]) stream.on("error", () => {})

try {
  run(process.argv.slice(2))
} catch (e) {
  process.exitCode = 1
  if (e instanceof UsageError) stderr(usage(e.command))
  else if (e instanceof CliError) stderr(e.text())
  else if (e instanceof RawError) stderr(e.raw)
  else if (e instanceof PathError) stderr(`${PREFIX} ${e.message}\n`)
  else stderr(`${PREFIX} ${e instanceof Error ? e.message : String(e)}\n`)
}
