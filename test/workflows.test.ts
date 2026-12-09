import { afterEach, expect, test } from "bun:test"
import { spawnSync } from "node:child_process"
import { realpathSync } from "node:fs"
import { join } from "node:path"
import { cleanup, type Run, SLOW, temp } from "./helpers"

afterEach(cleanup)

/** This repository. */
const REPO = realpathSync.native(join(import.meta.dirname, ".."))

/** The ref the tests lock to this repository. */
const REF = "pixelfactoryio/theway-workflows@v1"

/** The lowest theway that has `lock` and checks a workflow by ref. */
const MIN_VERSION = [0, 30, 0]

/** Each workflow and the `--input` values its check is given. */
const WORKFLOWS: [string, string[]][] = [
  ["engineering", ["request=x"]],
  ["engineering-light", ["request=x"]],
  ["develop", ["change=add-example"]],
  ["agents", ["change=add-example"]],
  ["code-audit", ["change=add-example"]],
  ["site-audit", ["change=add-example"]],
  ["site-design", ["change=add-example"]],
  ["archive", ["change=add-example"]],
  ["list", []],
  ["document", []],
]

/** What `theway workflow --compact` prints of a step or of its `on_fail`. */
type Step = { root: string | null; on_fail: { root: string | null } | null }

/** A path as the file system names it, without the `\\?\` prefix Windows may add. */
const physical = (p: string): string => realpathSync.native(p.replace(/^\\\\\?\\/, ""))

/** A theway home of the test's own, and the folder theway runs in. */
type Home = { cwd: string; env: Record<string, string | undefined> }

/** Runs the real `theway` of the PATH with `args`, in the home's folder and environment. */
function theway(w: Home, ...args: string[]): Run {
  const r = spawnSync("theway", args, { cwd: w.cwd, env: w.env, encoding: "utf-8" })
  return { status: r.status, stdout: r.stdout, stderr: r.stderr }
}

/** A new home whose lock maps the ref to this repository, after checking the theway of the PATH is recent enough. */
function locked(): Home {
  const w: Home = { cwd: temp("changes-cwd-"), env: { ...process.env, THEWAY_HOME: temp("changes-home-") } }
  const version = theway(w, "--version")
  const found = /(\d+)\.(\d+)\.(\d+)/.exec(version.stdout)
  const parts = found === null ? null : found.slice(1).map(Number)
  const recent =
    parts !== null && (parts[0]! - MIN_VERSION[0]! || parts[1]! - MIN_VERSION[1]! || parts[2]! - MIN_VERSION[2]!) >= 0
  if (!recent) {
    throw new Error(
      `the tests need theway ${MIN_VERSION.join(".")} or later on the PATH; \`theway --version\` printed ${JSON.stringify(version.stdout.trim() || version.stderr.trim())}`,
    )
  }
  const lock = theway(w, "lock", REF, "--path", REPO)
  if (lock.status !== 0) throw new Error(`theway lock exited ${lock.status}: ${lock.stderr}`)
  return w
}

test(
  "every workflow passes theway's check by ref, with every step read from this repository",
  () => {
    const w = locked()
    for (const [name, inputs] of WORKFLOWS) {
      const args = ["workflow", `pixelfactoryio/theway-workflows/workflows/${name}.yaml@v1`, "--compact"]
      for (const i of inputs) args.push("--input", i)
      const res = theway(w, ...args)
      expect([name, res.status]).toEqual([name, 0])
      const doc = JSON.parse(res.stdout) as { resolved: boolean; steps: Step[] }
      expect([name, doc.resolved]).toEqual([name, true])
      expect(doc.steps.length).not.toBe(0)
      for (const step of doc.steps) {
        for (const root of [step.root, ...(step.on_fail === null ? [] : [step.on_fail.root])]) {
          expect([name, root === null ? null : physical(root)]).toEqual([name, REPO])
        }
      }
    }
  },
  SLOW,
)

test(
  "develop refuses a change ID that does not match the pattern",
  () => {
    const w = locked()
    const res = theway(
      w,
      "workflow",
      "pixelfactoryio/theway-workflows/workflows/develop.yaml@v1",
      "--input",
      "change=Bad_ID",
      "--compact",
    )
    expect(res.status).toBe(1)
    expect(res.stderr).toContain("--input change: must match")
  },
  SLOW,
)
