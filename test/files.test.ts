import { expect, test } from "bun:test"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { parse } from "yaml"

/** This repository. */
const REPO = join(import.meta.dirname, "..")

/** The folders of the files the workflows run. */
const FOLDERS = ["prompts", "standards", "templates", "workflows"]

/** Every file of the folders, as `<folder>/<name>`, with its text. */
const FILES: [string, string][] = FOLDERS.flatMap((folder) =>
  readdirSync(join(REPO, folder))
    .sort()
    .map((name): [string, string] => [`${folder}/${name}`, readFileSync(join(REPO, folder, name), "utf-8")]),
)

/** The sentence that says what `<prompt-repository>` is, in every file that calls the script. */
const PROMPT_REPOSITORY =
  "`<prompt-repository>` is the folder your context names on its `Prompt repository:` line; in a session step, the step's `root` in the resolved workflow."

/** The files that hold `pattern`. */
const holding = (pattern: RegExp | string): string[] =>
  FILES.filter(([, text]) => (typeof pattern === "string" ? text.includes(pattern) : pattern.test(text))).map(
    ([file]) => file,
  )

test("the folders hold the 48 prompts, 8 standards, 3 templates and 10 workflows", () => {
  const count = (folder: string): number => FILES.filter(([f]) => f.startsWith(`${folder}/`)).length
  expect(FOLDERS.map(count)).toEqual([48, 8, 3, 10])
})

test("no file names a slash command", () => {
  expect(holding("/theway:")).toEqual([])
})

test("no file holds a backquoted theway call of a command the engine drops", () => {
  expect(
    holding(/`theway (list|archive|change|task|context|next-id|validate-id|config|standards|install)(?![\w-])/),
  ).toEqual([])
})

test("no file depends on a change type, the shipped files list, a config or the home's standards and templates", () => {
  for (const s of [
    "type: change",
    ".shipped.json",
    "config.yaml",
    "<home>/templates/",
    "<home>/standards/",
    "<home>/projects/<key>/standards/",
  ]) {
    expect([s, holding(s)]).toEqual([s, []])
  }
})

test("no workflow has a default key", () => {
  const keys = (value: unknown): string[] => {
    if (Array.isArray(value)) return value.flatMap(keys)
    if (value === null || typeof value !== "object") return []
    return Object.entries(value).flatMap(([k, v]) => [k, ...keys(v)])
  }
  for (const [file, text] of FILES.filter(([f]) => f.startsWith("workflows/"))) {
    expect([file, keys(parse(text)).includes("default")]).toEqual([file, false])
  }
})

test("every prompts/, standards/ and templates/ path a file mentions exists in this repository", () => {
  const missing: string[] = []
  for (const [file, text] of FILES) {
    for (const m of text.matchAll(/(?<![\w./<>-])((?:prompts|standards|templates)\/[\w.-]+\.md)/g)) {
      if (!existsSync(join(REPO, m[1]!))) missing.push(`${file}: ${m[1]}`)
    }
  }
  expect(missing).toEqual([])
})

test("every file that calls the script says what <prompt-repository> is", () => {
  const calling = holding("scripts/changes.mjs")
  expect(calling.length).not.toBe(0)
  expect(calling.filter((f) => !FILES.find(([g]) => g === f)![1].includes(PROMPT_REPOSITORY))).toEqual([])
})

/** The staging rule of every prompt that commits. */
const STAGING =
  "Stage the files you changed by their paths: never `git add -A`, `git add .` or `git commit -a`, and never a file of `.changes/`."

test("the prompts that commit hold the staging rule, and no other file names a git command that stages everything", () => {
  for (const file of ["prompts/change.md", "prompts/fix-ci.md"]) {
    expect([file, FILES.find(([f]) => f === file)![1].includes(STAGING)]).toEqual([file, true])
  }
  const staging = FILES.filter(([f]) => !f.startsWith("templates/"))
    .filter(([, text]) => /git add -A|git add \.|git commit -a/.test(text.split(STAGING).join("")))
    .map(([f]) => f)
  expect(staging).toEqual([])
})
