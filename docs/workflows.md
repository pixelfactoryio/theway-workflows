# Workflows

Asked for a change in one line, Claude decides as it codes, and nothing says in advance which steps run, who does them, or when the work stops for you. Each workflow of this repository fixes that: a list of steps, each done by Claude in your session or by an agent, each ending with `pass`, `fail` or `blocked`. This page gives, for each workflow, its input, its steps, the cases where it stops, and the files it reads and writes.

A workflow runs by its name in this repository and a version:

```text
/theway:workflow pixelfactoryio/theway-workflows/<name>@v1 <arguments>
```

A pointer gives a workflow a short name: see [Running a workflow](../README.md#running-a-workflow).

## Steps and results

A step names a prompt of this repository, such as `prompts/scaffold.md`, and is labelled by its position and the prompt's name, such as `1.scaffold`. A step on `session` is done by Claude in your session; a step on `agents` is done by an agent started for it, which reads the reports of the steps before it. See [steps](https://pixelfactoryio.github.io/theway/docs/concepts/steps/) and [workflows](https://pixelfactoryio.github.io/theway/docs/concepts/workflows/).

| Result | Then |
|---|---|
| `pass` | The next step runs. |
| `fail` | The step's fix runs, then the step runs again as a new round, as many times as its `tries` allow. Without a fix, or with no tries left, the run stops as `failed`. |
| `blocked` | The run stops and brings you the question. It is never retried. |

See [results](https://pixelfactoryio.github.io/theway/docs/concepts/results/). Every prompt that reads or writes a change runs `scripts/changes.mjs` of this repository, from the commit the workflows are locked to: see [The changes script](./script.md).

## engineering

Investigates a request and writes its [change](./changes.md): a spec and its ordered tasks. Two agents review them, an agent checks which findings are real, and an agent fixes those, once. Claude writes no code, creates no branch and makes no commit.

```text
/theway:workflow pixelfactoryio/theway-workflows/engineering@v1 <request>
/theway:workflow pixelfactoryio/theway-workflows/engineering@v1 <change-id>: <request>
```

**Input:** `request`, every argument joined. The form `<change-id>: <request>` names the change ID, and the run writes over that change's existing files. Action words in the request ("rename X", "try the fix") say what the spec plans, never something to do now.

| Step | Done by | Does |
|---|---|---|
| `scaffold` | Session | Investigates the request: reads the code, runs throwaway probes in a `mktemp -d` folder, settles the unknowns. Chooses the change ID and checks it with `validate-id`, or takes a series' IDs from `next-id`, then gets each change folder from `path`. Writes `spec.md` from `prompts/spec-template.md`, or `prompts/fix-spec-template.md` for a `fix-` ID, `change.yaml` from `prompts/change-template.md`, checked with `change`, and `design.md` when the change needs contracts, data models or diagrams written out. |
| `spec-review` | Agents, two runs | Reviews the change folders, one run per lens: `prompts/grounding.md` checks every claim of the spec against the code, the docs and single-question probes; `prompts/implementability.md` checks that the tasks can be done without guessing. Edits nothing, and always answers `pass` with its findings. |
| `spec-triage` | Agents | Gives each finding a verdict: `confirmed`, `false_positive`, `duplicate`, `nit` or `out_of_scope`, and each confirmed one a kind, `fixable` or `decision`. Answers `fail` when a finding is confirmed. |
| `fix-spec` | Agents, the fix of `spec-triage`, once | Fixes every confirmed `fixable` finding in the change files. Then `spec-triage` runs again and checks each one as resolved or not resolved. |

**Stops:**

| When | Result |
|---|---|
| A decision (a choice the code, the docs and the request do not settle), a question the investigation cannot settle, an open point recorded in the spec, or a request that contradicts a standard | `scaffold` answers `blocked` with each open question. The review does not run. |
| A `fix-` change whose bug is not reproduced, possibly covered by an active change, or works as intended | `scaffold` writes no change folder and answers `blocked` with the stop report. See [Fix checks](#fix-checks). |
| A confirmed finding that is a `decision` | `fix-spec` fixes the others and answers `blocked`: `open question:`, then each question. |
| A confirmed finding still not resolved after the fix | `spec-triage` answers `fail` with no tries left: the run stops as `failed`. |

The run keeps no state: after a stop, run it again with the missing information.

**Series:** when the request asks for a series, for several sequential changes or for a split into N changes, or when the change ID it names ends in `-NN`, `scaffold` writes one change per member, with the member IDs `next-id` prints, in dependency order. The reviewers read every member together. See [Series](./changes.md#series).

**Files:**

| | |
|---|---|
| Reads | Your repository's code and docs, `docs/architecture/coding-standards.md` when it exists, the standards of the `engineering` phase, [TAMM](./tamm.md) and the templates. |
| Writes | `.changes/<change-id>/spec.md`, `change.yaml` and, when needed, `design.md`; on first use, `.changes/` and its `.gitignore`. Nothing else in your repository. |

`spec.md` holds Solution, Technical Approach, Scope, [Hardpoints](./tamm.md#the-hardpoints-table) and Implementation (phases and Success Criteria). A `fix-` spec holds Solution, Symptom, Reproduction, Root Cause, Fix, Regression Test, Scope, Hardpoints and Implementation.

## engineering-light

The same for a small change with nothing to decide (a known cause, a local change, no public contract change): a short spec, 1 to 3 tasks and one reviewer.

```text
/theway:workflow pixelfactoryio/theway-workflows/engineering-light@v1 <request>
```

**Input:** `request`, as for `engineering`.

| Step | Done by | Does |
|---|---|---|
| `scaffold-light` | Session | Investigates the request as `scaffold` does, then runs the escalation check before any file is written. Checks the ID with `validate-id`, never with `--series`, and writes `spec.md` from `prompts/light-spec-template.md` and `change.yaml` from `prompts/change-template.md`, checked with `change`. |
| `spec-review` | Agents | One run, with the `prompts/grounding.md` lens. |
| `spec-triage` | Agents | As in `engineering`. |
| `fix-spec` | Agents, the fix of `spec-triage`, once | As in `engineering`, with another first line for a decision (below). |

**Stops:**

| When | Result |
|---|---|
| A request for a series, or a change ID ending in `-NN` | `scaffold-light` writes nothing and answers `blocked`: `a series is not a light change; run the engineering workflow`. |
| The escalation check finds a decision to make, a public contract change, a [TAMM](./tamm.md) risk at Medium or High, or a request for a series | `scaffold-light` writes no change file and answers `blocked`: `escalated: <what was found>; run the engineering workflow for <request>`. |
| A `fix-` change with a stop outcome | As in `engineering`. |
| A confirmed finding that is a `decision` | `fix-spec` answers `blocked`: `escalated: run the engineering workflow for this request`, then each question. |
| A confirmed finding still not resolved after the fix | The run stops as `failed`. |

A request that contradicts a standard is a decision to make. A public contract change is a change to a command, CLI, API, config key or file format that others rely on; adding a response field, flag, option, config key or file key is one, even when nothing existing breaks.

**Files:** as `engineering`, with a light `spec.md`: the line `**Mode:** light` under its title, then Problem, Evidence, Change (file by file, ending "Nothing else changes.") and Success Criteria. `change.yaml` has 1 to 3 tasks. A light change has no `design.md` and no Hardpoints table, and is never a series.

## develop

Does the tasks of a change in your session, on the working tree, and commits nothing.

```text
/theway:workflow pixelfactoryio/theway-workflows/develop@v1 <change-id>...
```

**Input:** one or more change IDs. The workflow runs once per ID, in order, with no question between two runs. A run that is blocked or failed stops the IDs after it.

| Step | Done by | Does |
|---|---|---|
| `implement` | Session | Does the tasks of `change.yaml` in order, as `spec.md` and `design.md` describe, following the `develop` standard. Ticks each task with `task done` once it is done. Verifies: the project's tests and build, the CI's commands that can run locally, and each Success Criterion of `spec.md`. Commits nothing. |

**Stops:**

| When | Result |
|---|---|
| The code contradicts the spec, a task cannot be done as written, or doing it well needs a decision the spec does not make | `blocked`, with what was found and the options. |
| A check fails and cannot be made to pass | `fail`, with the check and its output. The run stops as `failed`. |

**Files:**

| | |
|---|---|
| Reads | The change folder (`spec.md`, `change.yaml`, `notes.md` and `design.md` when present), `commits.md`, `git-host.md`, `develop.md` and the other [standards](./standards.md) of the `develop` phase, and `docs/architecture/coding-standards.md` when it exists. |
| Writes | The working tree, the ticked tasks of `change.yaml`, and `notes.md`: discoveries, the choices the spec does not settle and, for a `fix-` change, the regression check's outputs. |

## agents

Creates the feature branch, then agents do the tasks and commit, review the diff, fix the confirmed findings, open the pull request and fix failed checks. It needs the `gh` CLI, signed in.

```text
/theway:workflow pixelfactoryio/theway-workflows/agents@v1 <change-id>...
```

**Input:** one or more change IDs, as for `develop`. Several IDs of one series run in order: see [Series](../README.md#series).

| Step | Done by | Does |
|---|---|---|
| `branch` | Session | Finds the base and creates the feature branch `<change-id>` from it, or checks it out when it exists. Without a remote, the base is the current branch, with no sync. For a series member above `-01` whose previous member's pull request is open (`PR state` in `git-host.md`), the base is the previous member's branch, synced. Otherwise the base is the default branch, synced (`Default branch`, `Sync the default branch`). |
| `implement` | Agents | Does the tasks as in `develop`, and commits on the feature branch. Does not push. |
| `review` | Agents, two runs | Tries to refute or break the diff (`git diff <base>...<branch>`), one run per lens: `prompts/conformance.md` checks it against `spec.md` (each Success Criterion met, nothing outside Scope), `prompts/correctness.md` checks correctness, edge cases and conventions. Both check it against the standards. Edits nothing, and always answers `pass` with its findings. |
| `triage` | Agents | Checks each finding against the code and `spec.md` and gives it a verdict: `confirmed`, `false_positive`, `duplicate`, `nit` or `out_of_scope`. Answers `fail` when a finding is confirmed. |
| `fix-review` | Agents, the fix of `triage`, once | Fixes the confirmed findings and nothing else, commits, re-runs the CI's commands that can run locally, and does not push. Then `triage` runs again and checks each fix as resolved or not resolved. |
| `open-pr` | Agents | Pushes the feature branch once, never with force (`Push the feature branch`), and opens its pull request against the base (`Open the PR`). |
| `ci` | Agents | Waits for the checks of the pull request on its latest commit (`Wait for the checks`). Answers `fail` with each failed check. |
| `fix-ci` | Agents, the fix of `ci`, up to twice | Reads each failed check's log (`Read a failed check's log`) and quotes its error line. A failure this pull request causes is fixed, committed and pushed once. When the base fails the same way and a commit on the base fixes it, that commit is ported and pushed once. When the base fails with no fix, or the infrastructure failed, the failed jobs are re-run once (`Re-run failed jobs`). Then `ci` runs again. |

**Stops:**

| When | Result |
|---|---|
| The repository has no commit | `branch` answers `blocked`: `the repository has no commit: run git init and commit once`. |
| No remote, and HEAD is detached | `branch` answers `blocked`: `HEAD is detached: check out a branch`. |
| A git command fails, or the `PR state` command fails in another way than its no-pull-request line | `branch` answers `fail`, with the error quoted. |
| The spec does not fit the code, a task cannot be done as written, or a decision the spec does not make | `implement` answers `blocked`, with what was found and the options. |
| A check fails and cannot be made to pass | `implement` or `fix-review` answers `fail`. |
| A confirmed finding that cannot be fixed without a decision the spec does not make | `fix-review` answers `blocked`, with the options. |
| A confirmed finding still not resolved after the fix | `triage` answers `fail` with no tries left: the run stops as `failed`. |
| The push or the pull request fails | `open-pr` answers `fail`, with the reason quoted. |
| The pull request is red with no failed check to name | `ci` answers `blocked`. |
| `fix-ci` neither pushed a fix nor started a re-run | `fix-ci` answers `fail`, and the run stops as `failed`. |
| A failure that cannot be fixed without a decision the spec does not make | `fix-ci` answers `blocked`, with the options. |
| Checks still failing after two fixes | `ci` answers `fail` with no tries left: the run stops as `failed`. |

Commits go only on the feature branch. No step force-pushes, pushes the default branch or merges a pull request. Files are staged by their paths, never with `git add -A`, `git add .` or `git commit -a`, and never a file of `.changes/`.

**Files:**

| | |
|---|---|
| Reads | As `develop`, plus the reports of the steps before. |
| Writes | Commits on the feature branch, the ticked tasks of `change.yaml`, `notes.md` (`fix-review` adds each finding and its fix), the pushed branch and its pull request. |
| Commit subject | `type(scope): description`, named as `commits.md` says. A breaking change is `type(scope)!: description`, never `type!(scope):`. |

## code-audit

Audits code as it stands through four code lenses, fixes the findings that are real and opens the pull request. Claude settles the audit's scope with you first. It needs the `gh` CLI, signed in.

```text
/theway:workflow pixelfactoryio/theway-workflows/code-audit@v1 <change-id>
```

**Input:** one change ID. The request is your messages before the run.

| Step | Done by | Does |
|---|---|---|
| `code-audit-brief` | Session | Checks the ID with `validate-id` and gets the change folder from `path`. Settles with you, asking only what the request and the repository do not answer: the code (a git range or a list of paths), the lenses (all four by default), the intent sources (specs, notes or docs that say what the code must do) and what stays (public contracts and anything the audit must not change without your yes). Writes a light `spec.md` (Problem, Scope, Change, Success Criteria) and a `change.yaml` with one task, fix the findings the triage confirms, checked with `change`. |
| `branch` | Session | As in `agents`. |
| `code-audit-review` | Agents, four runs | Audits the code the Scope names as it stands on the feature branch, with the code that calls it or that it calls, one run per lens: `prompts/code-lens-handrolled.md` (logic that re-implements a library or a helper), `prompts/code-lens-slop.md` (AI slop), `prompts/code-lens-overengineering.md` (over-engineering) and `prompts/code-lens-tests.md` (unnecessary tests). Reports each finding with its evidence, the fix it calls for and a confidence. A lens that the spec's Scope does not list answers `pass` with "lens not in scope". Edits nothing, and always answers `pass` with its findings. |
| `triage` | Agents | As in `agents`. |
| `fix-review` | Agents, the fix of `triage`, once | As in `agents`. |
| `audit-done` | Agents | Ticks task 1 with `task done` once the triage has passed. Edits, commits and pushes nothing. |
| `open-pr` | Agents | As in `agents`. |
| `ci` | Agents | As in `agents`. |
| `fix-ci` | Agents, the fix of `ci`, up to twice | As in `agents`. |

**Stops:**

| When | Result |
|---|---|
| An ID that `validate-id` refuses | `code-audit-brief` answers `blocked` with the reason it prints. |
| You stop the run, or a point cannot be settled | `code-audit-brief` answers `blocked` with the open question. |
| A finding whose fix would change what the Scope says stays | The reviewer reports it as needing your decision. |
| The triage confirms no finding | No commit is made on the feature branch, and `open-pr` answers `fail` when the push or the pull request is refused. |
| `audit-done`: `task done` exits 1 | `fail`, with the error lines. |
| `branch`, `triage`, `fix-review`, `open-pr`, `ci`, `fix-ci` | They stop as in `agents`. |

**Files:**

| | |
|---|---|
| Reads | Your repository's code, the intent sources the Scope lists, the change folder, the standards of the `develop` phase, and the reports of the steps before. |
| Writes | `.changes/<change-id>/spec.md` and `change.yaml`, the ticked task, `notes.md` (`fix-review` adds each finding and its fix), the commits of the fixes on the feature branch, the pushed branch and its pull request. The reviewers write nothing. |

## site-audit

Audits a site as it stands through six design lenses, fixes the findings that are real and the issues you already saw, and opens the pull request. Claude settles the audit's scope with you first. It needs the `gh` CLI, signed in, and the tools of the README's [Requirements](../README.md#requirements).

```text
/theway:workflow pixelfactoryio/theway-workflows/site-audit@v1 <change-id>
```

**Input:** one change ID. The request is your messages before the run.

| Step | Done by | Does |
|---|---|---|
| `site-audit-brief` | Session | Checks the ID with `validate-id` and gets the change folder from `path`. Settles with you, asking only what the request and the repository do not answer: the surface (the pages, and the live URL when it is deployed), the lenses (all six by default), the fact source every product claim is checked against, what stays (locked parts and the checks that guard them), the design record (`DESIGN.md`, `PRODUCT.md`), the known issues you already saw, and the widths and themes. Writes a light `spec.md` (Problem, Scope, Known issues, Change, Success Criteria) and a `change.yaml` with one task, fix the findings the triage confirms, checked with `change`. |
| `branch` | Session | As in `agents`. |
| `site-audit-review` | Agents, six runs | Audits the surface the Scope names as it stands on the feature branch: its source, its built output and the live site when the spec gives its URL. One run per lens: `prompts/design-lens-finish.md`, `prompts/design-lens-polish.md`, `prompts/design-lens-interaction.md`, `prompts/design-lens-copy.md`, `prompts/design-lens-seo.md` (SEO and meta) and `prompts/design-lens-system.md`. Reports as `prompts/design-lens-findings.md` says: how it was run, the lens score, then each finding with its severity, the rule it breaks, its evidence and one correction. A lens that the spec's Scope does not list answers `pass` with "lens not in scope". Edits nothing, and always answers `pass` with its findings. |
| `triage` | Agents | As in `agents`. |
| `fix-review` | Agents, the fix of `triage`, once | As in `agents`. |
| `audit-done` | Agents | Ticks task 1 with `task done` once the triage has passed. Edits, commits and pushes nothing. |
| `open-pr` | Agents | As in `agents`. |
| `ci` | Agents | As in `agents`. |
| `fix-ci` | Agents, the fix of `ci`, up to twice | As in `agents`. |

Each issue of the spec's `## Known issues` is reported by the lens it falls under as a finding of at least P1, with its evidence measured on the surface.

**Stops:**

| When | Result |
|---|---|
| An ID that `validate-id` refuses | `site-audit-brief` answers `blocked` with the reason it prints. |
| You stop the run, or a point cannot be settled | `site-audit-brief` answers `blocked` with the open question. |
| A fix that would touch a locked part | The reviewer reports it as needing your decision. |
| The triage confirms no finding | No commit is made on the feature branch, and `open-pr` answers `fail` when the push or the pull request is refused. |
| `audit-done`: `task done` exits 1 | `fail`, with the error lines. |
| `branch`, `triage`, `fix-review`, `open-pr`, `ci`, `fix-ci` | They stop as in `agents`. |

**Files:**

| | |
|---|---|
| Reads | Your repository's source and built output, the live site when the spec gives its URL, the fact source, `DESIGN.md` and `PRODUCT.md` when present, the change folder, the standards of the `develop` phase, and the reports of the steps before. |
| Writes | `.changes/<change-id>/spec.md` and `change.yaml`, the ticked task, `notes.md` (`fix-review` adds each finding and its fix), the commits of the fixes on the feature branch, the pushed branch and its pull request. The reviewers write nothing; their probes write only to a `mktemp -d` folder. |

## site-design

Designs or redesigns a site with you: Claude settles the brief and the visual direction, builds the design until you approve it, then agents review it through six design lenses, fix the findings that are real, write `DESIGN.md` and open the pull request. It needs the `gh` CLI, signed in, and the tools of the README's [Requirements](../README.md#requirements).

```text
/theway:workflow pixelfactoryio/theway-workflows/site-design@v1 <change-id>
```

**Input:** one change ID. The request is your messages before the run.

| Step | Done by | Does |
|---|---|---|
| `design-brief` | Session | Checks the ID with `validate-id` and gets the change folder from `path`; when its `spec.md` exists, continues that design. Settles with you, in single questions: the surface and its mode, the audience and the one action, tone and voice, what stays, the fact source, references and anti-references, and private material. Writes `spec.md` (Brief, Locked, Fact source, References, Private material, Direction, Approved build, Success Criteria) and a `change.yaml` with four tasks, checked with `change`, then asks for your yes. |
| `design-direction` | Session | Runs the direction round of the `impeccable:impeccable` skill when it is available, or proposes two or three directions itself, as images or mockups whenever it can, and iterates until you pick one and name its craft bar. Writes the chosen direction into the spec and ticks task 1. |
| `branch` | Session | As in `agents`. |
| `design-build` | Session | Builds the direction on the feature branch, runs the project's dev server and iterates with you until you approve the build. Then records the approved build in the spec, runs the project's CI commands that run locally, commits the build only after your approval, and ticks task 2. Does not push. |
| `review` | Agents, six runs | The `review` step of `agents`, run with the six design lenses: `prompts/design-lens-finish.md`, `prompts/design-lens-polish.md`, `prompts/design-lens-interaction.md`, `prompts/design-lens-copy.md`, `prompts/design-lens-seo.md` and `prompts/design-lens-system.md`. |
| `triage` | Agents | As in `agents`. |
| `fix-review` | Agents, the fix of `triage`, once | As in `agents`. |
| `design-document` | Agents | Writes `DESIGN.md` from what the feature branch ships, checking every value in the code, commits it as a `docs` commit, and ticks tasks 3 and 4. Does not push. |
| `open-pr` | Agents | As in `agents`. |
| `ci` | Agents | As in `agents`. |
| `fix-ci` | Agents, the fix of `ci`, up to twice | As in `agents`. |

**Stops:**

| When | Result |
|---|---|
| An ID that `validate-id` refuses | `design-brief` answers `blocked` with the reason it prints. |
| You stop the run, or a point cannot be settled | `design-brief` answers `blocked` with the open question. |
| You stop the run | `design-direction` answers `blocked` with where it stopped. |
| You stop the run, or a decision is open | `design-build` answers `blocked` with the options. |
| A check fails and cannot pass | `design-build` answers `fail` with its output. |
| The impeccable detector still reports a finding that documenting cannot resolve | `design-document` answers `fail` with its output. |
| `branch`, `review`, `triage`, `fix-review`, `open-pr`, `ci`, `fix-ci` | They stop as in `agents`. |

**Files:**

| | |
|---|---|
| Reads | Your repository's code, the fact source, `PRODUCT.md` and `DESIGN.md` when present, the change folder, the standards of the `develop` phase, and the reports of the steps before. |
| Writes | `.changes/<change-id>/spec.md` and `change.yaml`, the ticked tasks, `notes.md` (`fix-review` adds each finding and its fix), the commits of the build, of the fixes and of `DESIGN.md` on the feature branch, the pushed branch and its pull request. With the `impeccable:impeccable` skill and no `PRODUCT.md`, `design-brief` writes one, committed or kept local as you choose. |

## list

Lists the active and archived changes of the project.

```text
/theway:workflow pixelfactoryio/theway-workflows/list@v1
```

**Input:** none.

| Step | Done by | Does |
|---|---|---|
| `list` | Session | Runs `list` and shows its output as it is. For each change shown as `invalid: …`, runs `change <change-id>` and shows the error lines it prints. Never edits a `change.yaml` unless you ask. |

**Stops:** `list` answers `fail` with the error line when the script's `list` exits 1.

**Files:** reads `.changes/`.

## archive

Moves a finished change to the archive.

```text
/theway:workflow pixelfactoryio/theway-workflows/archive@v1 <change-id>...
```

**Input:** one or more change IDs, one run per ID.

| Step | Done by | Does |
|---|---|---|
| `archive` | Session | Runs `list` and shows the change's task count. With every task done and a valid `change.yaml`, runs `archive <change-id>` and answers `pass` with the `Archived:` line it prints. |

**Stops:**

| When | Result |
|---|---|
| The change has open tasks, or `list` shows it as `invalid: …` | Runs `change <change-id>` and nothing more, then answers `blocked` with the open tasks or the error lines, and a last line `To archive it as it is: node <prompt-repository>/scripts/changes.mjs archive <change-id> --force`, with the real folder of the script. The step never runs `--force` itself: running it is yours to do. |
| Any other error, such as a change that is not active or an archive folder that already exists | `fail`, with the error line. |

**Files:** moves `.changes/<change-id>/` to `.changes/archive/<YYYY-MM-DD>-<change-id>/`, with the local date.

## document

Writes architecture docs for the project.

```text
/theway:workflow pixelfactoryio/theway-workflows/document@v1
```

**Input:** none.

| Step | Done by | Does |
|---|---|---|
| `document` | Session | Reads the standards of the `document` phase, then writes one file per template of this repository's `templates/` folder in `docs/architecture/` of your repository, overwriting an existing file, and other docs when the project needs them, such as ADRs. Answers `pass` with a summary of what it wrote. |

**Files:**

| Template | Writes |
|---|---|
| `templates/coding-standards-template.md` | `docs/architecture/coding-standards.md` |
| `templates/source-tree-template.md` | `docs/architecture/source-tree.md` |
| `templates/tech-stack-template.md` | `docs/architecture/tech-stack.md` |

The prompts of the other workflows read `docs/architecture/coding-standards.md` when it exists.

## Fix checks

A change whose ID starts with `fix-` fixes a bug, and its steps prove that the bug existed and is gone.

- **Before the spec:** `scaffold` and `scaffold-light` reproduce the bug first, with a throwaway probe in a `mktemp -d` folder or with the project's commands and tests, without changing the repository. The command and its output go into the spec. With no reproduction, with an active change that plausibly names the same bug, or with code that works as intended, the step stops with no change folder.
- **The regression test:** task 1 of `change.yaml` writes it. It must fail on the base commit for the spec's Root Cause, then pass on the change. The base commit is `HEAD` when the change is uncommitted (`develop`), otherwise `git merge-base <base> HEAD`. The test runs on the base commit in a temporary worktree (`git worktree add --detach` in a `mktemp -d` folder), after the setup and build commands that CI runs before its tests, with only the regression test files copied in; the worktree is removed afterwards.
- **A light spec:** the test runs in the working tree. It must fail before the fix, for the cause in Problem, and pass after it; both runs are recorded in `notes.md`.
- **The reproduction:** the one recorded in the spec runs again and must no longer reproduce the bug.
- **In `agents`:** the `correctness` reviewer checks that the diff fixes the root cause, not only the symptom. A finding whose fix touches the regression test or the fix is resolved only when the regression check passes again on the new head.

A regression test that does not fail on the base commit, or fails there for another reason, does not prove the fix: `implement` stops and brings it back as a gap in the spec.
