import { afterEach, expect, test } from "bun:test"
import { chmodSync, mkdirSync, realpathSync, rmSync } from "node:fs"
import { join } from "node:path"
import { parse } from "yaml"
import { cleanup, NAMED_STANDARDS, projectDir, put, repoCopy, run, SLOW, theway, world } from "./helpers"

afterEach(cleanup)

type Context = {
  home: string
  project: string
  project_dir: string
  repository: string
  change_dir?: string
  commits: string
  git_host: string
  develop: string
  standards: string[]
}

/** The context the copy `script` prints for `args`, its exit code 0 and stderr `stderr` checked. */
function context(w: ReturnType<typeof world>, script: string, args: string[], stderr = ""): Context {
  const res = run(w, ["context", ...args], script)
  expect([args, res.status, res.stderr]).toEqual([args, 0, stderr])
  return parse(res.stdout) as Context
}

/** The paths of the standards `names` of the repository the context printed. */
const paths = (doc: Context, ...names: string[]): string[] => names.map((n) => join(doc.repository, "standards", n))

test("context prints home, project, project_dir, repository, change_dir, the named standards and standards in that order", () => {
  const w = world()
  const { repo, script } = repoCopy({ ...NAMED_STANDARDS, "tdd.md": "# tdd\n" })
  const res = run(w, ["context", "develop", "add-x"], script)
  expect([res.status, res.stderr]).toEqual([0, ""])
  const doc = parse(res.stdout) as Context
  expect(Object.keys(doc)).toEqual([
    "home",
    "project",
    "project_dir",
    "repository",
    "change_dir",
    "commits",
    "git_host",
    "develop",
    "standards",
  ])
  expect(doc.home).toBe(theway(w, "path").stdout.replace(/\r?\n$/, ""))
  expect(`key: ${doc.project}\ndir: ${doc.project_dir}\n`).toBe(theway(w, "project").stdout.replace(/\r\n/g, "\n"))
  expect(doc.project_dir).toBe(join(w.home, "projects", doc.project))
  expect(realpathSync(doc.repository)).toBe(realpathSync(repo))
  expect(doc.change_dir).toBe(run(w, ["path", "add-x"]).stdout.replace(/\r?\n$/, ""))
  expect([doc.commits, doc.git_host, doc.develop]).toEqual(paths(doc, "commits.md", "git-host.md", "develop.md"))
  expect(doc.standards).toEqual(paths(doc, "tdd.md"))
  expect(res.stdout).toBe(
    [
      `home: ${doc.home}`,
      `project: ${doc.project}`,
      `project_dir: ${doc.project_dir}`,
      `repository: ${doc.repository}`,
      `change_dir: ${doc.change_dir}`,
      `commits: ${doc.commits}`,
      `git_host: ${doc.git_host}`,
      `develop: ${doc.develop}`,
      "standards:",
      `  - ${doc.standards[0]}`,
      "",
    ].join("\n"),
  )
})

test("context has no change_dir without a change id and prints standards: [] when none apply", () => {
  const w = world()
  const { script } = repoCopy({ ...NAMED_STANDARDS, "tdd.md": "---\napplies_to: [develop]\n---\n# tdd\n" })
  const res = run(w, ["context", "document"], script)
  expect([res.status, res.stderr]).toEqual([0, ""])
  expect(res.stdout).toEndWith("standards: []\n")
  expect(res.stdout).not.toContain("change_dir")
  expect(Object.keys(parse(res.stdout) as object)).toEqual([
    "home",
    "project",
    "project_dir",
    "repository",
    "commits",
    "git_host",
    "develop",
    "standards",
  ])
})

test("context writes a path that does not read back plain double-quoted", () => {
  const w = world()
  const odd = { ...w, env: { ...w.env, THEWAY_HOME: join(w.home, "a #b: c") } }
  const { script } = repoCopy(NAMED_STANDARDS)
  const res = run(odd, ["context", "engineering"], script)
  expect([res.status, res.stderr]).toEqual([0, ""])
  expect(res.stdout).toStartWith(`home: ${JSON.stringify(join(w.home, "a #b: c"))}\n`)
  expect((parse(res.stdout) as Context).home).toBe(join(w.home, "a #b: c"))
})

test(
  "context exits 1 on an invalid phase or change id, with nothing on stdout",
  () => {
    const w = world()
    const { script } = repoCopy(NAMED_STANDARDS)
    for (const [args, line] of [
      [["deploy"], "changes: invalid phase 'deploy': must be engineering, develop or document\n"],
      [["deploy", "Add_X"], "changes: invalid phase 'deploy': "],
      [
        ["develop", "Add_X"],
        "changes: invalid change id 'Add_X': must be lowercase letters and digits in words separated by single hyphens\n",
      ],
      [["develop", ""], "changes: invalid change id '': must not be empty\n"],
    ] as const) {
      const res = run(w, ["context", ...args], script)
      expect([args, res.status, res.stdout]).toEqual([args, 1, ""])
      expect(res.stderr).toStartWith(line)
    }
  },
  SLOW,
)

test(
  "standards rule: the repository's own standards/ files are listed, and no config.yaml is read",
  () => {
    const w = world()
    const { repo, script } = repoCopy({ ...NAMED_STANDARDS, "alpha.md": "# a\n", "zeta.md": "# z\n" })
    put(join(w.home, "config.yaml"), "standards:\n  alpha:\n    enabled: false\n  zeta: [not, a, map\n")
    put(join(projectDir(w), "config.yaml"), "standards:\n  zeta:\n    enabled: false\n")
    put(join(repo, "config.yaml"), "standards: nope\n")
    for (const phase of ["engineering", "develop", "document"]) {
      const doc = context(w, script, [phase])
      expect(doc.standards).toEqual(paths(doc, "alpha.md", "zeta.md"))
    }
  },
  SLOW,
)

test(
  "standards rule: a file in <home>/standards/ or <project_dir>/standards/ changes nothing, whatever its name",
  () => {
    const w = world()
    const { script } = repoCopy({ ...NAMED_STANDARDS, "tdd.md": "# tdd\n" })
    const before = run(w, ["context", "develop"], script)
    expect([before.status, before.stderr]).toEqual([0, ""])
    for (const dir of [join(w.home, "standards"), join(projectDir(w), "standards")]) {
      for (const name of ["tdd.md", "commits.md", "git-host.md", "develop.md", "sre.md", "other.md"]) {
        put(join(dir, name), "---\napplies_to: [nope\n---\n# elsewhere\n")
      }
    }
    put(join(w.home, ".shipped.json"), "{}\n")
    const after = run(w, ["context", "develop"], script)
    expect(after).toEqual(before)
    if (process.platform !== "win32" && process.getuid?.() !== 0) {
      chmodSync(join(w.home, "standards", "other.md"), 0o000)
      chmodSync(join(projectDir(w), "standards", "tdd.md"), 0o000)
      expect(run(w, ["context", "develop"], script)).toEqual(before)
    }
  },
  SLOW,
)

test(
  "standards rule: commits.md, git-host.md and develop.md are named, never listed, whatever their front matter",
  () => {
    const w = world()
    const front = "---\napplies_to: [document]\n---\n# named\n"
    const { script } = repoCopy({
      "commits.md": front,
      "git-host.md": "---\napplies_to: [nope]\n---\n",
      "develop.md": front,
    })
    for (const phase of ["engineering", "develop", "document"]) {
      const doc = context(w, script, [phase])
      expect([doc.commits, doc.git_host, doc.develop]).toEqual(paths(doc, "commits.md", "git-host.md", "develop.md"))
      expect(doc.standards).toEqual([])
    }
  },
  SLOW,
)

test(
  "standards rule: a missing named standard is an error naming it and the repository",
  () => {
    const w = world()
    for (const name of ["commits.md", "git-host.md", "develop.md"]) {
      const { repo, script } = repoCopy({ ...NAMED_STANDARDS, "tdd.md": "# tdd\n" })
      rmSync(join(repo, "standards", name))
      if (name === "develop.md") mkdirSync(join(repo, "standards", name))
      const res = run(w, ["context", "develop"], script)
      expect([name, res.status, res.stdout]).toEqual([name, 1, ""])
      expect(res.stderr).toMatch(new RegExp(`^changes: standards/${name.replace(".", "\\.")} not found in [^\\n]+\\n$`))
      expect(realpathSync(res.stderr.slice(`changes: standards/${name} not found in `.length).trimEnd())).toBe(
        realpathSync(repo),
      )
    }
    const { repo, script } = repoCopy({})
    rmSync(join(repo, "standards"), { recursive: true, force: true })
    expect(run(w, ["context", "engineering"], script).stderr).toStartWith("changes: standards/commits.md not found in ")
  },
  SLOW,
)

test(
  "standards rule: applies_to keeps and drops a file per phase",
  () => {
    const w = world()
    const { script } = repoCopy({
      ...NAMED_STANDARDS,
      "a-none.md": "# no front matter\n",
      "b-both.md": "---\napplies_to: [engineering, develop]\n---\n",
      "c-flow-eng.md": "---\ntitle: x\napplies_to: [engineering]\n---\n",
      "d-block-dev.md": "---\napplies_to:\n  - develop\nother: y\n---\n",
      "e-nokey.md": "---\ntitle: x\n---\n",
      "f-doc.md": "---\napplies_to: [document]\n---\n",
      "g-quoted.md": '---\napplies_to: ["develop"]\n---\n',
      "h-comment.md": "---\napplies_to: [develop] # comment\n---\n",
      "i-block-comment.md": "---\napplies_to:\n  # the phases\n  - develop\n---\n",
      "j-crlf.md": "---\r\napplies_to: [develop]\r\n---\r\n",
      "k-bom.md": "\uFEFF---\napplies_to: [develop]\n---\n# x\n",
      "l-empty.md": "---\n---\n",
      "m-nokey-invalid.md": "---\ntitle: a: b\n---\n",
    })
    const eng = context(w, script, ["engineering"])
    expect(eng.standards).toEqual(
      paths(eng, "a-none.md", "b-both.md", "c-flow-eng.md", "e-nokey.md", "l-empty.md", "m-nokey-invalid.md"),
    )
    const dev = context(w, script, ["develop"])
    expect(dev.standards).toEqual(
      paths(
        dev,
        "a-none.md",
        "b-both.md",
        "d-block-dev.md",
        "e-nokey.md",
        "g-quoted.md",
        "h-comment.md",
        "i-block-comment.md",
        "j-crlf.md",
        "k-bom.md",
        "l-empty.md",
        "m-nokey-invalid.md",
      ),
    )
    const doc = context(w, script, ["document"])
    expect(doc.standards).toEqual(paths(doc, "a-none.md", "e-nokey.md", "f-doc.md", "l-empty.md", "m-nokey-invalid.md"))
  },
  SLOW,
)

test(
  "standards rule: a file with an invalid applies_to applies to no phase, with a warning",
  () => {
    const w = world()
    const { script } = repoCopy({
      ...NAMED_STANDARDS,
      "a-bad-yaml.md": "---\napplies_to: [develop\n---\n",
      "b-review.md": "---\napplies_to: [review]\n---\n",
      "c-empty.md": "---\napplies_to: []\n---\n",
      "d-string.md": "---\napplies_to: develop\n---\n",
      "e-keep.md": "# kept\n",
    })
    for (const phase of ["engineering", "develop", "document"]) {
      const res = run(w, ["context", phase], script)
      expect(res.status).toBe(0)
      const doc = parse(res.stdout) as Context
      expect(doc.standards).toEqual(paths(doc, "e-keep.md"))
      expect(res.stderr).toBe(
        ["a-bad-yaml.md", "b-review.md", "c-empty.md", "d-string.md"]
          .map(
            (n) =>
              `changes: warning: ${join(doc.repository, "standards", n)}: applies_to must list engineering, develop and/or document; skipped\n`,
          )
          .join(""),
      )
    }
  },
  SLOW,
)

// Needs a chmod-based permission error.
test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
  "standards rule: an unreadable file is skipped with a warning and the others are listed",
  () => {
    const w = world()
    const { repo, script } = repoCopy({ ...NAMED_STANDARDS, "a.md": "x\n", "b.md": "x\n", "c.md": "x\n" })
    chmodSync(join(repo, "standards", "b.md"), 0o000)
    for (const phase of ["engineering", "develop"]) {
      const res = run(w, ["context", phase], script)
      expect(res.status).toBe(0)
      const doc = parse(res.stdout) as Context
      expect(doc.standards).toEqual(paths(doc, "a.md", "c.md"))
      expect(res.stderr).toBe(
        `changes: warning: ${join(doc.repository, "standards", "b.md")}: cannot be read: Permission denied (os error 13); skipped\n`,
      )
    }
  },
)

test(
  "standards rule: only regular .md files directly in standards/ are listed, by name in byte order",
  () => {
    const w = world()
    const { repo, script } = repoCopy({
      ...NAMED_STANDARDS,
      "zeta.md": "x\n",
      "Beta.md": "x\n",
      "alpha.md": "x\n",
      "_under.md": "x\n",
      "éclair.md": "x\n",
      ".hidden.md": "x\n",
      "notes.txt": "x\n",
      "sub/nested.md": "x\n",
    })
    mkdirSync(join(repo, "standards", "dir.md"))
    const doc = context(w, script, ["develop"])
    expect(doc.standards).toEqual(paths(doc, ".hidden.md", "Beta.md", "_under.md", "alpha.md", "zeta.md", "éclair.md"))
  },
  SLOW,
)
