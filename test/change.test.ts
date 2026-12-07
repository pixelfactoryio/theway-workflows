import { afterEach, expect, test } from "bun:test"
import { spawnSync } from "node:child_process"
import { chmodSync, readdirSync, readFileSync, rmSync, statSync, utimesSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { parse } from "yaml"
import { changesOf, changeYaml, cleanup, NODE, put, run, SCRIPT, SLOW, temp, world } from "./helpers"

afterEach(cleanup)

const EXAMPLE = `version: theway.change/v1beta1
description: Limit requests per API key with a token bucket
tasks:
  - text: Add a token bucket per API key, kept in memory
    done: true
  - text: Answer 429 with a \`Retry-After\` header when the bucket is empty
  - text: Read the limit and the burst from the settings
`

const V = "version: theway.change/v1beta1\n"
const D = "description: Do it\n"
const T = "tasks:\n  - text: a\n"

/** A file with comments, quoted and plain scalars and a `>-` description. */
const BLOCK = `# A change
version: theway.change/v1beta1
description: >-
  Limit requests
  per API key
tasks:
  # the list
  - text: "Add a bucket"   # first
  # above second
  - text: 'Answer 429'
    done: true
  - text: Read the limit
    done: false
  # above fourth
  - text: Document it
# end
`

/** The same change in flow style. */
const FLOW = `# A change
{version: theway.change/v1beta1, description: "Limit requests per API key", tasks: [{text: "Add a bucket"}, {text: 'Answer 429', done: true}, {text: Read the limit, done: false}, {text: Document it}]}
`

/** The comments of a YAML text, in order: each `#` that starts a line or follows a blank, to its line's end. */
const commentsOf = (text: string): string[] =>
  [...text.matchAll(/(?:^|[ \t])(#[^\r\n]*)/gm)].map((m) => (m[1] as string).trimEnd())

/** The tasks a `change.yaml` text holds: each item's text, and whether its `done` is `true`. */
function tasksOf(text: string): { text: string; done: boolean }[] {
  const doc = parse(text) as { tasks: { text: string; done?: unknown }[] }
  return doc.tasks.map((t) => ({ text: t.text, done: t.done === true }))
}

test("change prints the change of a valid change.yaml as JSON, tasks numbered from 1", () => {
  const w = world()
  const folder = join(changesOf(w), "add-x")
  put(join(folder, "change.yaml"), EXAMPLE)
  const res = run(w, ["change", "add-x"])
  expect([res.status, res.stderr]).toEqual([0, ""])
  expect(JSON.parse(res.stdout)).toEqual({
    id: "add-x",
    dir: folder,
    description: "Limit requests per API key with a token bucket",
    tasks: [
      { n: 1, text: "Add a token bucket per API key, kept in memory", done: true },
      { n: 2, text: "Answer 429 with a `Retry-After` header when the bucket is empty", done: false },
      { n: 3, text: "Read the limit and the burst from the settings", done: false },
    ],
  })
  expect(Object.keys(JSON.parse(res.stdout))).toEqual(["id", "dir", "description", "tasks"])
  expect(res.stdout).toBe(
    `${JSON.stringify(
      {
        id: "add-x",
        dir: folder,
        description: "Limit requests per API key with a token bucket",
        tasks: [
          { n: 1, text: "Add a token bucket per API key, kept in memory", done: true },
          { n: 2, text: "Answer 429 with a `Retry-After` header when the bucket is empty", done: false },
          { n: 3, text: "Read the limit and the burst from the settings", done: false },
        ],
      },
      null,
      2,
    )}\n`,
  )
})

test("change prints one error line per issue and exits 1 with nothing on stdout", () => {
  const w = world()
  const file = join(changesOf(w), "add-x", "change.yaml")
  const cases: [string | null, string[]][] = [
    [null, ["not found"]],
    [
      "phase: 1\nversion: x\ntasks:\n  - text: a\n",
      ["phase: unknown key", "version: must be theway.change/v1beta1", "description: is required"],
    ],
  ]
  for (const [text, issues] of cases) {
    rmSync(file, { force: true })
    if (text !== null) put(file, text)
    const res = run(w, ["change", "add-x"])
    expect([res.status, res.stdout]).toEqual([1, ""])
    expect(res.stderr).toBe(issues.map((i) => `changes: .changes/add-x/change.yaml: ${i}\n`).join(""))
  }
})

test(
  "change gives one issue per broken rule in the file's key order, then the missing keys",
  () => {
    const w = world()
    const file = join(changesOf(w), "add-x", "change.yaml")
    const cases: [string, string[]][] = [
      ["a: [\n", ["invalid YAML"]],
      [`${V}${D}${T}---\na: 1\n`, ["invalid YAML"]],
      ["- a\n", ["must be a map"]],
      ["", ["must be a map"]],
      [`version: theway.change/v1\n${D}${T}`, ["version: must be theway.change/v1beta1"]],
      [`version: theway.change/v1beta\n${D}${T}`, ["version: must be theway.change/v1beta1"]],
      [`${V}description: ""\n${T}`, ["description: must be a non-empty string on one line"]],
      [`${V}description: "a\\nb"\n${T}`, ["description: must be a non-empty string on one line"]],
      [`${V}${D}tasks: []\n`, ["tasks: must be a list with at least one task"]],
      [`${V}${D}tasks: a\n`, ["tasks: must be a list with at least one task"]],
      [`${V}${D}tasks:\n  - text: a\n  - b\n`, ["tasks[1]: must be a map"]],
      [`${V}${D}tasks:\n  - text: ""\n`, ["tasks[0].text: must be a non-empty string"]],
      [`${V}${D}tasks:\n  - done: true\n`, ["tasks[0].text: is required"]],
      [`${V}${D}tasks:\n  - text: a\n    done: "yes"\n`, ["tasks[0].done: must be true or false"]],
      [`${V}${D}tasks:\n  - text: a\n    owner: me\n`, ["tasks[0].owner: unknown key"]],
      [`${V}${D}${T}phase: 1\n`, ["phase: unknown key"]],
      [`${D}${T}`, ["version: is required"]],
      [`${V}${T}`, ["description: is required"]],
      [`${V}${D}`, ["tasks: is required"]],
      [
        `phase: 1\nversion: x\n${T}`,
        ["phase: unknown key", "version: must be theway.change/v1beta1", "description: is required"],
      ],
    ]
    for (const [text, issues] of cases) {
      put(file, text)
      const res = run(w, ["change", "add-x"])
      expect([text, res.status, res.stdout]).toEqual([text, 1, ""])
      if (issues[0] === "invalid YAML") {
        expect(res.stderr.split("\n")).toHaveLength(2)
        expect(res.stderr).toStartWith("changes: .changes/add-x/change.yaml: invalid YAML: ")
      } else {
        expect([text, res.stderr]).toEqual([
          text,
          issues.map((i) => `changes: .changes/add-x/change.yaml: ${i}\n`).join(""),
        ])
      }
    }
  },
  SLOW,
)

test("change reads a change.yaml only from a change folder of the project, and an unreadable one as not found", () => {
  const w = world()
  const changes = changesOf(w)
  put(join(changes, "add-a", "notes.txt"), "N\n")
  put(join(changes, "add-b", "change.yaml", "inner"), "a folder named change.yaml\n")
  for (const id of ["add-a", "add-b", "add-z"]) {
    const res = run(w, ["change", id])
    expect([id, res.status, res.stdout, res.stderr]).toEqual([
      id,
      1,
      "",
      `changes: .changes/${id}/change.yaml: not found\n`,
    ])
  }
  if (process.platform !== "win32" && process.getuid?.() !== 0) {
    const file = join(changes, "add-c", "change.yaml")
    put(file, changeYaml([false]))
    chmodSync(file, 0o000)
    try {
      expect(run(w, ["change", "add-c"]).stderr).toBe("changes: .changes/add-c/change.yaml: not found\n")
    } finally {
      chmodSync(file, 0o644)
    }
  }
})

test("task done ticks the named tasks, keeps the rest of the file's text and refuses an unknown number without writing", () => {
  const w = world()
  const file = join(changesOf(w), "add-x", "change.yaml")
  const long = "Read the limit and the burst from the settings, then document both of them in the README of the service"
  const text = `version: theway.change/v1beta1
# The work, in order.
description: Limit requests per API key
tasks:
  - text: '${long}'
  - text: Answer 429 with a \`Retry-After\` header
  - text: "Keep the bucket in memory"
`
  put(file, text)
  const bad = run(w, ["task", "done", "add-x", "9"])
  expect([bad.status, bad.stdout, bad.stderr]).toEqual([
    1,
    "",
    "changes: .changes/add-x/change.yaml: task 9: no such task (1 to 3)\n",
  ])
  const partial = run(w, ["task", "done", "add-x", "1", "9"])
  expect(partial.status).toBe(1)
  expect(run(w, ["task", "done", "add-x", "0"]).stderr).toBe(
    "changes: .changes/add-x/change.yaml: task 0: not a task number\n",
  )
  expect(readFileSync(file, "utf-8")).toBe(text)

  const res = run(w, ["task", "done", "add-x", "2", "3"])
  expect([res.status, res.stdout, res.stderr]).toEqual([0, "2/3 tasks done\n", ""])
  const after = readFileSync(file, "utf-8")
  expect(tasksOf(after)).toEqual([
    { text: long, done: false },
    { text: "Answer 429 with a `Retry-After` header", done: true },
    { text: "Keep the bucket in memory", done: true },
  ])
  expect(commentsOf(after)).toEqual(commentsOf(text))
  const again = run(w, ["task", "done", "add-x", "2", "3"])
  expect([again.status, again.stdout]).toEqual([0, "2/3 tasks done\n"])
  expect(readFileSync(file, "utf-8")).toBe(after)

  const styles = `version: theway.change/v1beta1
description: Limit requests per API key
tasks:
  - text: >-
      A long task that wraps over several lines because it is long, with \`backticks\`
      and a second line here
  - text: Read the limit and
      the burst from the settings
  - text: "double quoted
      folded"
  - text: b   # trailing
  - text: c
    done: false   # not yet
  - {text: d}
  - text: >-
      last task in block style
      at the end of the file`
  put(file, styles)
  const ticked = run(w, ["task", "done", "add-x", "1", "4", "5", "6", "7"])
  expect([ticked.status, ticked.stdout, ticked.stderr]).toEqual([0, "5/7 tasks done\n", ""])
  const styled = readFileSync(file, "utf-8")
  expect(tasksOf(styled)).toEqual(tasksOf(styles).map((t, i) => ({ ...t, done: [0, 3, 4, 5, 6].includes(i) })))
  expect(commentsOf(styled)).toEqual(commentsOf(styles))
  expect(styled).not.toContain("done: false")
  expect(styled).toContain("{text: d, done: true}")

  put(file, "version: x\n")
  const invalid = run(w, ["task", "done", "add-x", "1"])
  expect([invalid.status, invalid.stderr]).toEqual([
    1,
    "changes: .changes/add-x/change.yaml: version: must be theway.change/v1beta1\nchanges: .changes/add-x/change.yaml: description: is required\nchanges: .changes/add-x/change.yaml: tasks: is required\n",
  ])
  expect(readFileSync(file, "utf-8")).toBe("version: x\n")
})

test("task done sets done: true or adds one done: true line, and keeps every other byte", () => {
  const w = world()
  const file = join(changesOf(w), "add-a", "change.yaml")
  const two = `${V}${D}tasks:\n  - text: a\n  - text: b\n    done: true\n`
  put(file, two)
  const res = run(w, ["task", "done", "add-a", "1", "1", "2"])
  expect([res.status, res.stdout, res.stderr]).toEqual([0, "2/2 tasks done\n", ""])
  expect(readFileSync(file, "utf-8")).toBe(two.replace("  - text: a\n", "  - text: a\n    done: true\n"))

  const cases: [string, string[], string][] = [
    [
      `${V}${D}tasks:\n  - text: a\n    done: !!bool false\n  - text: b\n    done: FALSE # no\n`,
      ["1", "2"],
      `${V}${D}tasks:\n  - text: a\n    done: true\n  - text: b\n    done: true # no\n`,
    ],
    [
      `${V}${D}tasks:\n  - text: |+\n      kept\n\n\n  - text: c\n`,
      ["1"],
      `${V}${D}tasks:\n  - text: |+\n      kept\n\n\n    done: true\n  - text: c\n`,
    ],
    [
      `${V}${D}tasks:\n  - text: >\n      folded\n\n  # comment\n\n  - text: c\n`,
      ["1"],
      `${V}${D}tasks:\n  - text: >\n      folded\n\n    done: true\n  # comment\n\n  - text: c\n`,
    ],
    [
      `${V}${D}tasks:\n- text: a\n- {text: b,}\n- { text: c }\n-\n  text: d # d\n`,
      ["1", "2", "3", "4"],
      `${V}${D}tasks:\n- text: a\n  done: true\n- {text: b, done: true,}\n- { text: c, done: true }\n-\n  text: d # d\n  done: true\n`,
    ],
    [`\uFEFF${V}${D}tasks:\n  - text: a\n`, ["1"], `\uFEFF${V}${D}tasks:\n  - text: a\n    done: true\n`],
  ]
  for (const [text, numbers, expected] of cases) {
    put(file, text)
    const ticked = run(w, ["task", "done", "add-a", ...numbers])
    expect([text, ticked.status, ticked.stderr]).toEqual([text, 0, ""])
    expect([text, readFileSync(file, "utf-8")]).toEqual([text, expected])
  }
})

test("task done ticks each task of the same change in block and in flow style, which stays in flow style", () => {
  const w = world()
  const file = join(changesOf(w), "add-a", "change.yaml")
  for (const source of [BLOCK, FLOW]) {
    for (const [n, done] of [
      ["1", [true, true, false, false]],
      ["3", [false, true, true, false]],
      ["4", [false, true, false, true]],
    ] as const) {
      put(file, source)
      const res = run(w, ["task", "done", "add-a", n])
      expect([n, res.status, res.stderr]).toEqual([n, 0, ""])
      const out = readFileSync(file, "utf-8")
      expect(tasksOf(out).map((t) => t.done)).toEqual([...done])
      expect((parse(out) as { description: string }).description).toBe("Limit requests per API key")
      expect(commentsOf(out).sort()).toEqual(commentsOf(source).sort())
      if (source === FLOW) {
        expect(out.split("\n").some((l) => l.trimStart().startsWith("- "))).toBe(false)
        expect(out.replace("# A change\n", "").trimStart()).toStartWith("{")
      } else {
        expect(out).toContain("description: >-\n")
        expect(out).not.toContain("done: false\n    done")
      }
    }
    put(file, source)
    const already = run(w, ["task", "done", "add-a", "2"])
    expect([already.status, already.stdout]).toEqual([0, "1/4 tasks done\n"])
    expect(readFileSync(file, "utf-8")).toBe(source)
    expect(run(w, ["task", "done", "add-a", "5"]).stderr).toBe(
      "changes: .changes/add-a/change.yaml: task 5: no such task (1 to 4)\n",
    )
  }
})

test("task done ticks a CRLF file and keeps every line break CRLF", () => {
  const w = world()
  const file = join(changesOf(w), "add-a", "change.yaml")
  const source = BLOCK.replace(/\n/g, "\r\n")
  for (const n of ["1", "3", "4"]) {
    put(file, source)
    expect(run(w, ["task", "done", "add-a", n]).status).toBe(0)
    const out = readFileSync(file, "utf-8")
    expect(/(^|[^\r])\n/.test(out)).toBe(false)
    expect(tasksOf(out)[Number(n) - 1]?.done).toBe(true)
    expect(commentsOf(out).sort()).toEqual(commentsOf(source).sort())
  }
})

test("task done writes nothing when every task named is done already", () => {
  const w = world()
  const file = join(changesOf(w), "add-a", "change.yaml")
  put(file, changeYaml([true, false]))
  const past = new Date("2026-01-01T00:00:00Z")
  utimesSync(file, past, past)
  const res = run(w, ["task", "done", "add-a", "1"])
  expect([res.status, res.stdout, res.stderr]).toEqual([0, "1/2 tasks done\n", ""])
  expect(statSync(file).mtime.getTime()).toBe(past.getTime())
})

/**
 * A module for `node --import` that appends `# edited` to the first `change.yaml` the script reads, right after the
 * read: the file then changes on disk between the read and the write of `task done`.
 */
const EDIT_AFTER_READ = `import fs from "node:fs"
import { syncBuiltinESMExports } from "node:module"
const read = fs.readFileSync
let edited = false
fs.readFileSync = function (path, ...rest) {
  const out = read.call(this, path, ...rest)
  if (!edited && String(path).endsWith("change.yaml")) {
    edited = true
    fs.appendFileSync(path, "# edited\\n")
  }
  return out
}
syncBuiltinESMExports()
`

test("task done refuses to write a change.yaml that changed on disk since the read, and leaves it as it is", () => {
  const w = world()
  const file = join(changesOf(w), "add-a", "change.yaml")
  const text = changeYaml([false, false])
  put(file, text)
  const hook = join(temp("changes-hook-"), "edit-after-read.mjs")
  put(hook, EDIT_AFTER_READ)
  const res = spawnSync(NODE, ["--import", pathToFileURL(hook).href, SCRIPT, "task", "done", "add-a", "1"], {
    cwd: w.cwd,
    env: w.env,
    encoding: "utf-8",
  })
  expect([res.status, res.stdout, res.stderr]).toEqual([
    1,
    "",
    "changes: .changes/add-a/change.yaml: changed on disk while ticking; run the command again\n",
  ])
  expect(readFileSync(file, "utf-8")).toBe(`${text}# edited\n`)
})

test("task done ticks a task written with explicit keys as ? done and : true lines at the column of the ?", () => {
  const w = world()
  const file = join(changesOf(w), "add-x", "change.yaml")
  const head = "version: theway.change/v1beta1\ndescription: d\ntasks:\n"
  const cases: [string, string][] = [
    [`${head}  - ? text\n    : a\n`, `${head}  - ? text\n    : a\n    ? done\n    : true\n`],
    [
      `${head}  -\n      ? text\n      : a # c\n  - text: b\n`,
      `${head}  -\n      ? text\n      : a # c\n      ? done\n      : true\n  - text: b\n`,
    ],
    [`${head}  - ? text\n    : a`, `${head}  - ? text\n    : a\n    ? done\n    : true`],
    [
      "version: theway.change/v1beta1\r\ndescription: d\r\ntasks:\r\n  - ? text\r\n    : a\r\n",
      "version: theway.change/v1beta1\r\ndescription: d\r\ntasks:\r\n  - ? text\r\n    : a\r\n    ? done\r\n    : true\r\n",
    ],
  ]
  for (const [before, after] of cases) {
    put(file, before)
    const res = run(w, ["task", "done", "add-x", "1"])
    expect([before, res.status, res.stderr]).toEqual([before, 0, ""])
    expect(readFileSync(file, "utf-8")).toBe(after)
  }
})

test("a tagged scalar reads as v0.30.0 reads it: quoted is a string, a verbatim tag keeps the text", () => {
  const w = world()
  const file = join(changesOf(w), "add-x", "change.yaml")
  const head = "version: theway.change/v1beta1\ndescription: d\ntasks:\n"
  const refused: [string, string][] = [
    ['  - text: a\n    done: !!bool "false"\n', "tasks[0].done: must be true or false"],
    ["  - text: a\n    done: !!bool 'true'\n", "tasks[0].done: must be true or false"],
    ["  - text: a\n    done: !<tag:yaml.org,2002:bool> false\n", "tasks[0].done: must be true or false"],
    ["  - text: a\n    done: !!bool yes\n", "tasks[0].done: must be true or false"],
    ["  - text: !!float 1\n", "tasks[0].text: must be a non-empty string"],
    ["  - text: !!null x\n", "tasks[0].text: must be a non-empty string"],
  ]
  for (const [tasks, line] of refused) {
    const text = `${head}${tasks}`
    put(file, text)
    const res = run(w, ["change", "add-x"])
    expect([tasks, res.status, res.stdout, res.stderr]).toEqual([
      tasks,
      1,
      "",
      `changes: .changes/add-x/change.yaml: ${line}\n`,
    ])
    const tick = run(w, ["task", "done", "add-x", "1"])
    expect([tasks, tick.status]).toEqual([tasks, 1])
    expect(readFileSync(file, "utf-8")).toBe(text)
  }
  const read: [string, { text: string; done: boolean }][] = [
    ["  - text: !!str 1\n    done: !!bool true\n", { text: "1", done: true }],
    ["  - text: !<tag:yaml.org,2002:str> x\n", { text: "x", done: false }],
    ["  - text: !foo bar\n", { text: "bar", done: false }],
  ]
  for (const [tasks, task] of read) {
    put(file, `${head}${tasks}`)
    const res = run(w, ["change", "add-x"])
    expect([tasks, res.status, res.stderr]).toEqual([tasks, 0, ""])
    expect((JSON.parse(res.stdout) as { tasks: unknown[] }).tasks).toEqual([{ n: 1, ...task }])
  }
})

test("change, task done, list and archive refuse anchors and aliases, one line per use in document order", () => {
  const w = world()
  const file = join(changesOf(w), "al", "change.yaml")
  const text =
    "version: theway.change/v1beta1\ndescription: Do a thing\ntasks:\n  - &t\n    text: one\n  - *t\n  - text: three\n"
  put(file, text)
  const lines =
    "changes: .changes/al/change.yaml: tasks[0]: anchors and aliases are not allowed\nchanges: .changes/al/change.yaml: tasks[1]: anchors and aliases are not allowed\n"
  for (const args of [
    ["change", "al"],
    ["task", "done", "al", "2"],
  ]) {
    const res = run(w, args)
    expect([res.status, res.stdout, res.stderr]).toEqual([1, "", lines])
  }
  expect(readFileSync(file, "utf-8")).toBe(text)
  expect(run(w, ["list"]).stdout).toContain("invalid: tasks[0]: anchors and aliases are not allowed")
  const archived = run(w, ["archive", "al"])
  expect(archived.status).toBe(1)
  expect(archived.stderr).toContain(
    ".changes/al/change.yaml: tasks[0]: anchors and aliases are not allowed\n.changes/al/change.yaml: tasks[1]: anchors and aliases are not allowed\n",
  )

  const v = "version: theway.change/v1beta1\n"
  const cases: [string, string[]][] = [
    [`${v}description: Do it\ntasks: &s\n  - text: a\n`, ["tasks: anchors and aliases are not allowed"]],
    [`&r\n${v}description: Do it\ntasks:\n  - text: a\n`, ["anchors and aliases are not allowed"]],
    [`${v}description: [&a x]\ntasks:\n  - text: a\n`, ["description: anchors and aliases are not allowed"]],
    [`${v}description: Do it\ntasks:\n  - text: {k: &a v}\n`, ["tasks[0].text: anchors and aliases are not allowed"]],
    [`${v}description: Do it\ntasks:\n  - &k text: a\n`, ["tasks[0]: anchors and aliases are not allowed"]],
    [`${v}description: Do it\nfoo: {b: &a c}\ntasks:\n  - text: a\n`, ["foo: anchors and aliases are not allowed"]],
    [
      `&k version: theway.change/v1beta1\ndescription: *k\ntasks:\n  - text: a\n`,
      ["anchors and aliases are not allowed", "description: anchors and aliases are not allowed"],
    ],
  ]
  for (const [t, issues] of cases) {
    put(file, t)
    const res = run(w, ["change", "al"])
    expect([res.status, res.stdout, res.stderr]).toEqual([
      1,
      "",
      issues.map((i) => `changes: .changes/al/change.yaml: ${i}\n`).join(""),
    ])
  }
})

test("task done refuses an argument that is not a task number, one line per argument in order, without writing", () => {
  const w = world()
  const file = join(changesOf(w), "t", "change.yaml")
  const text = changeYaml([false, false, false])
  put(file, text)
  const bad = run(w, ["task", "done", "t", "01", "+1", "1e0", "0"])
  expect([bad.status, bad.stdout]).toEqual([1, ""])
  expect(bad.stderr).toBe(
    ["01", "+1", "1e0", "0"].map((n) => `changes: .changes/t/change.yaml: task ${n}: not a task number\n`).join(""),
  )
  expect(run(w, ["task", "done", "t", "--", " 1"]).stderr).toBe(
    "changes: .changes/t/change.yaml: task  1: not a task number\n",
  )
  expect(run(w, ["task", "done", "t", "1", "4"]).stderr).toBe(
    "changes: .changes/t/change.yaml: task 4: no such task (1 to 3)\n",
  )
  expect(run(w, ["task", "done", "t", "x", "0", "4", "1"]).stderr).toBe(
    [
      "changes: .changes/t/change.yaml: task x: not a task number\n",
      "changes: .changes/t/change.yaml: task 0: not a task number\n",
      "changes: .changes/t/change.yaml: task 4: no such task (1 to 3)\n",
    ].join(""),
  )
  expect(readFileSync(file, "utf-8")).toBe(text)
})

test("task done refuses an absent change.yaml and one whose edit does not pass the check", () => {
  const w = world()
  const absent = run(w, ["task", "done", "add-a", "1"])
  expect([absent.status, absent.stdout, absent.stderr]).toEqual([
    1,
    "",
    "changes: .changes/add-a/change.yaml: not found\n",
  ])
  const file = join(changesOf(w), "add-a", "change.yaml")
  const tagged = `${V}${D}tasks:\n  - !!map\n    text: one\n`
  put(file, tagged)
  const res = run(w, ["task", "done", "add-a", "1"])
  expect([res.status, res.stdout, res.stderr]).toEqual([
    1,
    "",
    "changes: .changes/add-a/change.yaml: change.yaml does not pass the check\n",
  ])
  expect(readFileSync(file, "utf-8")).toBe(tagged)
})

test("task done ends the inserted line as the line it follows", () => {
  const w = world()
  const file = join(changesOf(w), "add-x", "change.yaml")
  const text =
    "version: theway.change/v1beta1\r\n# why\r\ndescription: x\r\ntasks:\r\n  # first\r\n  - text: one # one\r\n  - text: two\r\n"
  put(file, text)
  expect(run(w, ["task", "done", "add-x", "1"]).status).toBe(0)
  const after = readFileSync(file, "utf-8")
  expect(tasksOf(after)).toEqual([
    { text: "one", done: true },
    { text: "two", done: false },
  ])
  expect(commentsOf(after)).toEqual(commentsOf(text))
  expect(after.split("\r\n").every((l) => !l.includes("\n"))).toBe(true)
  put(file, "version: theway.change/v1beta1\r\ndescription: x\r\ntasks:\r\n  - text: one")
  expect(run(w, ["task", "done", "add-x", "1"]).status).toBe(0)
  const last = readFileSync(file, "utf-8")
  expect(tasksOf(last)).toEqual([{ text: "one", done: true }])
  expect(last.split("\r\n").every((l) => !l.includes("\n"))).toBe(true)
})

// Needs POSIX file modes.
test.skipIf(process.platform === "win32")("task done keeps the file's mode", () => {
  const w = world()
  const file = join(changesOf(w), "add-x", "change.yaml")
  put(file, changeYaml([false, false]))
  chmodSync(file, 0o600)
  expect(run(w, ["task", "done", "add-x", "1"]).status).toBe(0)
  expect(statSync(file).mode & 0o777).toBe(0o600)
})

// Needs a chmod-based permission error.
test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
  "task done reports a file or folder it cannot write in one line and leaves the file as it was",
  () => {
    const w = world()
    const changes = changesOf(w)
    const ro = join(changes, "ro", "change.yaml")
    const text = changeYaml([false, false])
    put(ro, text)
    chmodSync(ro, 0o444)
    const res = run(w, ["task", "done", "ro", "1"])
    expect([res.status, res.stdout]).toEqual([1, ""])
    expect(res.stderr).toStartWith(`changes: .changes/ro/change.yaml: cannot write: ${ro}: `)
    expect(res.stderr).toContain("Permission denied")
    expect(res.stderr.split("\n")).toHaveLength(2)
    expect(readFileSync(ro, "utf-8")).toBe(text)
    expect(statSync(ro).mode & 0o777).toBe(0o444)

    const folder = join(changes, "rd")
    put(join(folder, "change.yaml"), text)
    chmodSync(folder, 0o555)
    try {
      const rd = run(w, ["task", "done", "rd", "1"])
      expect([rd.status, rd.stdout]).toEqual([1, ""])
      expect(rd.stderr).toStartWith("changes: .changes/rd/change.yaml: cannot write: ")
      expect(rd.stderr).toContain("Permission denied")
      expect(rd.stderr.split("\n")).toHaveLength(2)
      expect(readFileSync(join(folder, "change.yaml"), "utf-8")).toBe(text)
      expect(readdirSync(folder)).toEqual(["change.yaml"])
    } finally {
      chmodSync(folder, 0o755)
    }
  },
)

test("change and task done validate the change id", () => {
  const w = world()
  for (const args of [["change"], ["task", "done"]]) {
    const extra = args[0] === "task" ? ["1"] : []
    expect(run(w, [...args, "..", ...extra]).stderr).toBe(
      "changes: invalid change id '..': must be lowercase letters and digits in words separated by single hyphens\n",
    )
    expect(run(w, [...args, "", ...extra]).stderr).toBe("changes: invalid change id '': must not be empty\n")
  }
})
