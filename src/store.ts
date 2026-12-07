/**
 * The changes of a project, in the folder that holds them: `<changes>/<id>` for an active change and
 * `<changes>/archive/<ref>` for an archived one, `<ref>` being `<date>-<id>` for a dated archive.
 */

import { lstatSync, mkdirSync, readFileSync, renameSync } from "node:fs"
import { join } from "node:path"
import { CHANGE_FILE } from "./change"
import { PathError } from "./errors"
import { isChangeId } from "./ids"
import { isDir, isFile, modeOf, namesOrNone, probeWrite, sha256, writeAtomic } from "./io"
import { byteOrder } from "./text"

/** An archive folder with a date: a date, `-`, then the change's ID. */
const DATED = /^[0-9]{4}-[0-9]{2}-[0-9]{2}-[^\n]+/

/** A file's bytes and its version: the SHA-256 of the bytes, as hex. */
export type FileRead = { bytes: Uint8Array; version: string }

/** One archived change: dated when its folder name is a date and a valid change ID. */
export type ArchiveEntry = { reference: string; id: string | null }

/** A change folder read once: its visible regular file count and whether it holds a `change.yaml` file. */
export type Listing = { dir: string; fileCount: number; hasChangeFile: boolean }

/** The non-hidden folders directly in `dir`, links followed, sorted; none when it does not exist. */
function subdirs(dir: string): string[] {
  return namesOrNone(dir)
    .filter((n) => !n.startsWith(".") && isDir(join(dir, n)))
    .sort(byteOrder)
}

/** The archive entry of a folder name, `null` when it names a date and an invalid change ID. */
function entryOf(reference: string): ArchiveEntry | null {
  if (!DATED.test(reference)) return { reference, id: null }
  const id = reference.slice(11)
  return isChangeId(id) ? { reference, id } : null
}

/** The changes of one project, in the folder `changes` holds them in. */
export class Store {
  constructor(readonly changes: string) {}

  /** The folder of the active change `id`, existing or not. */
  dirOf(id: string): string {
    return join(this.changes, id)
  }

  /** The folder an archived change `reference` is at, existing or not. */
  archivedDir(reference: string): string {
    return join(this.changes, "archive", reference)
  }

  private activeDirs(): string[] {
    return subdirs(this.changes).filter((n) => n !== "archive")
  }

  private archiveDirs(): string[] {
    return subdirs(join(this.changes, "archive"))
  }

  /** The active change IDs, sorted; a folder whose name is not a valid change ID left out. */
  activeIds(): string[] {
    return this.activeDirs().filter(isChangeId)
  }

  /** Every archived change, dated or not, sorted by folder name. */
  archived(): ArchiveEntry[] {
    return this.archiveDirs()
      .map(entryOf)
      .filter((e): e is ArchiveEntry => e !== null)
  }

  /** The change folders the listings leave out because their name is not a valid change ID. */
  skipped(): string[] {
    const tryList = (f: () => string[]): string[] => {
      try {
        return f()
      } catch {
        return []
      }
    }
    const active = tryList(() => this.activeDirs())
      .filter((n) => !isChangeId(n))
      .map((n) => `.changes/${n}`)
    const archived = tryList(() => this.archiveDirs())
      .filter((n) => entryOf(n) === null)
      .map((n) => `.changes/archive/${n}`)
    return [...active, ...archived]
  }

  /** The change folder `id` read once: its non-hidden regular files counted, and whether `change.yaml` is a file. */
  private readListing(id: string): Listing {
    const dir = this.dirOf(id)
    let names: string[]
    try {
      names = namesOrNone(dir)
    } catch {
      names = []
    }
    const files = names.filter((n) => !n.startsWith(".") && isFile(join(dir, n)))
    return { dir, fileCount: files.length, hasChangeFile: isFile(join(dir, CHANGE_FILE)) }
  }

  /** The active change `id` read once when `active` (the IDs the caller read) holds it, else `null`. */
  listing(id: string, active: string[]): Listing | null {
    return active.includes(id) ? this.readListing(id) : null
  }

  /** The listing of an active change, `null` when it is not listed or its folder cannot be read. */
  private listed(id: string): Listing | null {
    try {
      return this.activeDirs().includes(id) ? this.readListing(id) : null
    } catch {
      return null
    }
  }

  /** The `change.yaml` of a listing, `null` when it holds none or it cannot be read. */
  readIn(listing: Listing): FileRead | null {
    if (!listing.hasChangeFile) return null
    try {
      const bytes = readFileSync(join(listing.dir, CHANGE_FILE))
      return { bytes, version: sha256(bytes) }
    } catch {
      return null
    }
  }

  /** The `change.yaml` of the active change `id`, `null` when it is absent or cannot be read. */
  readChange(id: string): FileRead | null {
    const listing = this.listed(id)
    return listing === null ? null : this.readIn(listing)
  }

  /**
   * Replaces the `change.yaml` of the active change `id` with `bytes` when its current version is `base`, keeping its
   * mode; equal bytes write nothing. `conflict` when the file changed since it was read.
   */
  writeChange(id: string, bytes: Uint8Array, base: string): "written" | "unchanged" | "conflict" {
    const listing = this.listed(id)
    if (listing === null || !listing.hasChangeFile) throw new Error(`${CHANGE_FILE} of ${id} not found`)
    const path = join(listing.dir, CHANGE_FILE)
    let current: Uint8Array
    try {
      current = readFileSync(path)
    } catch {
      return "conflict"
    }
    if (sha256(current) !== base) return "conflict"
    if (Buffer.compare(current, bytes) === 0) return "unchanged"
    probeWrite(path)
    writeAtomic(path, bytes, modeOf(path))
    return "written"
  }

  /** Whether anything, a dangling link included, is at the archive folder `reference`. */
  archiveTaken(reference: string): boolean {
    try {
      lstatSync(this.archivedDir(reference))
      return true
    } catch {
      return false
    }
  }

  /** Moves the active change `id` to `archive/<reference>`, creating the archive folder when missing. */
  archive(id: string, reference: string): void {
    const archive = join(this.changes, "archive")
    try {
      mkdirSync(archive, { recursive: true })
    } catch (e) {
      throw new PathError(archive, e)
    }
    const src = this.dirOf(id)
    try {
      renameSync(src, this.archivedDir(reference))
    } catch (e) {
      throw new PathError(src, e)
    }
  }
}
