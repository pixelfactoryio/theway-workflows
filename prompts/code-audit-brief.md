---
description: Settle the scope of a code audit with the user and write the change's spec
inputs:
  change:
    description: The audit change ID
    required: true
---

# Code Audit Brief

You run in the user's session and settle the scope of the code audit `${{ inputs.change }}`. The user's messages before this workflow started are the request: read them first.

Run `node <prompt-repository>/scripts/changes.mjs validate-id ${{ inputs.change }}` and stop with `blocked` on the reason it prints when it fails. `<prompt-repository>` is the folder your context names on its `Prompt repository:` line; in a session step, the step's `root` in the resolved workflow. Run `node <prompt-repository>/scripts/changes.mjs path ${{ inputs.change }}`: the folder it prints is `<change-dir>`.

Settle with the user, asking only what the request and the repository do not already answer:

1. **The code:** a git range (`<from>..<to>`, the commits and the files they touched) or a list of paths. The lenses audit that code as it stands on the feature branch, plus the surrounding code it calls or is called by.
2. **The lenses:** all four by default (hand-rolled logic, AI slop, over-engineering, unnecessary tests); the user may drop some.
3. **The intent:** the specs, notes or docs that say what the code must do, so the lenses tell required behavior from extra (for a theway series, its archived `spec.md` and `notes.md`).
4. **What stays:** public contracts (APIs, file formats, schemas, CLI flags) and anything else the audit must not change without the user's yes.

Write `<change-dir>/spec.md` with the title `# Code audit: <scope>`, the line `**Mode:** light` under it, and the sections `## Problem` (what the audit is for, in one or two sentences), `## Scope` (the code, the lenses, the intent sources, what stays), `## Change` (write `The fixes the triage confirms, and nothing else. Behavior does not change unless a finding is a bug.`) and `## Success Criteria`, a checkbox list with at least:

- [ ] Every finding the triage confirms is fixed, and no fix changes what Scope says stays.
- [ ] Behavior is unchanged: the existing tests that are not removed by a confirmed finding pass unmodified.
- [ ] The project's CI checks that run locally pass, and the CI of the PR passes.

Write `<change-dir>/change.yaml` (`version: theway.change/v1beta1`) with one sentence of `description` and one task: fix the findings the triage confirms. Run `node <prompt-repository>/scripts/changes.mjs change ${{ inputs.change }}` and fix the file until it exits 0.

Answer `pass` with `<change-dir>` and the scope in four lines. Answer `blocked` when the user stops the run or a point cannot be settled, with the open question.
