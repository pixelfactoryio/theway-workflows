/** The only writer to stdout and stderr. */

import { PREFIX } from "./errors"

/** Writes `text` to stdout as given. */
export function print(text: string): void {
  process.stdout.write(text)
}

/** Writes `text` to stderr as given. */
export function stderr(text: string): void {
  process.stderr.write(text)
}

/** Writes `changes: warning: <message>` to stderr. */
export function warning(message: string): void {
  stderr(`${PREFIX} warning: ${message}\n`)
}

/** Writes `line` to stderr without a prefix: a line that belongs to the warning before it. */
export function detail(line: string): void {
  stderr(`${line}\n`)
}
