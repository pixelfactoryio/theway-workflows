/** The one error a command fails with, and the lines it prints as. */

/** The prefix of every line the script writes on stderr. */
export const PREFIX = "changes:"

/** Why a command failed: error lines, each printed after the prefix, then detail lines printed as they are. */
export class CliError extends Error {
  readonly errors: string[]
  readonly details: string[]

  constructor(errors: string | string[], details: string[] = []) {
    const list = typeof errors === "string" ? [errors] : errors
    super(list.join("\n"))
    this.errors = list
    this.details = details
  }

  /** The text the error prints on stderr. */
  text(): string {
    return [...this.errors.map((e) => `${PREFIX} ${e}`), ...this.details].map((l) => `${l}\n`).join("")
  }
}

/** An error whose text is written to stderr as it is: what a failing `theway` wrote. */
export class RawError extends Error {
  constructor(readonly raw: string) {
    super(raw)
  }
}

/** The description of the common OS errors, as Rust prints them before `(os error <n>)`. */
const DESCRIPTIONS: Record<string, string> = {
  EACCES: "Permission denied",
  EPERM: "Operation not permitted",
  ENOENT: "No such file or directory",
  EEXIST: "File exists",
  ENOTDIR: "Not a directory",
  EISDIR: "Is a directory",
  ENOTEMPTY: "Directory not empty",
  EROFS: "Read-only file system",
  EBUSY: "Resource busy",
  ENOSPC: "No space left on device",
}

/** The reason of a Node file system error, written as Rust writes an OS error where it can be. */
export function osReason(e: unknown): string {
  const err = e as NodeJS.ErrnoException
  const code = err?.code
  if (process.platform !== "win32" && code !== undefined && code in DESCRIPTIONS && typeof err.errno === "number") {
    return `${DESCRIPTIONS[code]} (os error ${Math.abs(err.errno)})`
  }
  return err instanceof Error ? err.message : String(e)
}

/** An I/O error on a path: `<path>: <reason>`. */
export class PathError extends Error {
  constructor(
    readonly path: string,
    readonly cause: unknown,
  ) {
    super(`${path}: ${osReason(cause)}`)
  }
}
