/** The file operations the commands share. */

import { createHash } from "node:crypto"
import {
  closeSync,
  constants,
  fchmodSync,
  fsyncSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeSync,
} from "node:fs"
import { dirname } from "node:path"
import { PathError } from "./errors"

/** The SHA-256 of `data`, as hex: a file's version. */
export function sha256(data: Uint8Array): string {
  return createHash("sha256").update(data).digest("hex")
}

/** Whether `path` is a folder, a link followed. */
export function isDir(path: string): boolean {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

/** Whether `path` is a regular file, a link followed. */
export function isFile(path: string): boolean {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

/** The bytes of a file, `null` when it cannot be read. */
export function readBytes(path: string): Uint8Array | null {
  try {
    return readFileSync(path)
  } catch {
    return null
  }
}

/** The names of the entries of a folder; the error naming it when it cannot be read. */
export function readNames(dir: string): string[] {
  try {
    return readdirSync(dir)
  } catch (e) {
    throw new PathError(dir, e)
  }
}

/** The names of a folder's entries, none when it does not exist; the error naming it when it cannot be read. */
export function namesOrNone(dir: string): string[] {
  try {
    return readdirSync(dir)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return []
    throw new PathError(dir, e)
  }
}

/** The permission bits of a file, which a replace keeps; `null` on Windows. */
export function modeOf(path: string): number | null {
  if (process.platform === "win32") return null
  try {
    return statSync(path).mode & 0o777
  } catch {
    return null
  }
}

/** Opens the file at `path` for writing and closes it, writing nothing: the error of a file that cannot be written. */
export function probeWrite(path: string): void {
  try {
    closeSync(openSync(path, constants.O_WRONLY))
  } catch (e) {
    throw new PathError(path, e)
  }
}

/**
 * Writes `data` to `target` through a temporary file in the same folder, so an interrupted write never leaves a
 * truncated target: the data is flushed before the rename over the target, and the folder after it where the platform
 * allows it. With `mode`, the target gets that mode.
 */
export function writeAtomic(target: string, data: Uint8Array, mode: number | null): void {
  const tmp = `${target}.tmp-${process.pid}`
  try {
    let fd: number
    try {
      fd = openSync(tmp, "w", mode ?? 0o666)
    } catch (e) {
      throw new PathError(tmp, e)
    }
    try {
      let written = 0
      while (written < data.length) written += writeSync(fd, data, written, data.length - written)
      if (mode !== null) fchmodSync(fd, mode)
      fsyncSync(fd)
    } catch (e) {
      throw new PathError(tmp, e)
    } finally {
      closeSync(fd)
    }
    try {
      renameSync(tmp, target)
    } catch (e) {
      throw new PathError(target, e)
    }
  } finally {
    rmSync(tmp, { force: true })
  }
  syncDir(dirname(target))
}

/** Flushes a folder's entries to disk, ignoring any error: the write before it has already succeeded. */
function syncDir(dir: string): void {
  try {
    const fd = openSync(dir, "r")
    try {
      fsyncSync(fd)
    } finally {
      closeSync(fd)
    }
  } catch {
    // Windows cannot open a folder; the rename is done.
  }
}
