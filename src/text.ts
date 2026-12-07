/** Text helpers with no access to the file system, the process or its environment. */

/** `s` with its newlines and carriage returns written as `\n` and `\r`, for an error line. */
export function escaped(s: string): string {
  return s.replace(/\n/g, "\\n").replace(/\r/g, "\\r")
}

/** The number of characters (code points) of `s`. */
export function charCount(s: string): number {
  return [...s].length
}

/** Compares two strings by the bytes of their UTF-8 encoding, as a Rust `String` sorts. */
export function byteOrder(a: string, b: string): number {
  return Buffer.compare(Buffer.from(a, "utf-8"), Buffer.from(b, "utf-8"))
}

/** A file's text with a leading BOM dropped and CRLF read as LF, its lines, and the index of the header's closing `---` line. */
export type Header = { text: string; lines: string[]; end: number | null }

/** Splits a file into its text, its lines and the index of its front matter's closing `---` line. */
export function splitHeader(raw: string): Header {
  const text = (raw.startsWith("\uFEFF") ? raw.slice(1) : raw).replace(/\r\n/g, "\n")
  const lines = text.split("\n")
  const fence = (l: string): boolean => (l.endsWith("\r") ? l.slice(0, -1) : l) === "---"
  let end: number | null = null
  if (lines.length > 0 && fence(lines[0] as string)) {
    for (let i = 1; i < lines.length; i++) {
      if (fence(lines[i] as string)) {
        end = i
        break
      }
    }
  }
  return { text, lines, end }
}

/** Decodes bytes as UTF-8, invalid bytes replaced and a BOM kept, as Rust's `from_utf8_lossy` does. */
export function lossy(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes)
}
