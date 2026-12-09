---
description: Settle the scope of a site audit with the user and write the change's spec
inputs:
  change:
    description: The audit change ID
    required: true
---

# Design Audit Brief

You run in the user's session and settle the scope of the site audit `${{ inputs.change }}`. The user's messages before this workflow started are the request: read them first.

Run `node <prompt-repository>/scripts/changes.mjs validate-id ${{ inputs.change }}` and stop with `blocked` on the reason it prints when it fails. `<prompt-repository>` is the folder your context names on its `Prompt repository:` line; in a session step, the step's `root` in the resolved workflow. Run `node <prompt-repository>/scripts/changes.mjs path ${{ inputs.change }}`: the folder it prints is `<change-dir>`.

Settle with the user, asking only what the request and the repository do not already answer:

1. **The surface:** which pages, and the URL of the live site when it is deployed.
2. **The lenses:** all six by default (finish, polish, interaction, copy, SEO and meta, system); the user may drop some.
3. **The fact source:** the product's repository or docs, with the ref to read, that every product claim is checked against.
4. **What stays:** locked parts (content, illustrations, animations) and the checks that guard them; the audit fixes nothing in them without the user's yes.
5. **The design record:** `DESIGN.md`, `PRODUCT.md` and any brief the project has.
6. **Known issues:** what the user already saw and wants fixed, each in their words with the page, width and theme where it shows; settle what "fixed" means for each when the request leaves it open.
7. **The widths and themes** the surface is checked at.

Write `<change-dir>/spec.md` with the title `# Design audit: <surface>`, the line `**Mode:** light` under it, and the sections `## Problem` (what the audit is for, in one or two sentences), `## Scope` (the surface, the widths and themes, the lenses, the fact source, the locked parts), `## Known issues` (a numbered list, or "none"), `## Change` (write `The known issues, the fixes the triage confirms, and nothing else. Nothing else changes.`) and `## Success Criteria`, a checkbox list with at least:

- [ ] Every known issue is fixed, as its entry says, and shown fixed at the widths and themes where it showed.
- [ ] Every finding the triage confirms is fixed, and no fix touches a locked part.
- [ ] No P0 or P1 finding remains when the lenses' checks are run again on the fixed surface.
- [ ] The project's CI checks that run locally pass, and the CI of the PR passes.
- [ ] Every product claim on the surface matches the fact source, with file and line.

Write `<change-dir>/change.yaml` (`version: theway.change/v1beta1`) with one sentence of `description` and one task: fix the findings the triage confirms. Run `node <prompt-repository>/scripts/changes.mjs change ${{ inputs.change }}` and fix the file until it exits 0.

Answer `pass` with `<change-dir>` the scope in four lines and the known issues. Answer `blocked` when the user stops the run or a point cannot be settled, with the open question.
