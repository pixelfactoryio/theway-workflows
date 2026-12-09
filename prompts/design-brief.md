---
description: Settle the design brief with the user and write the change's spec
inputs:
  change:
    description: The design change ID
    required: true
---

# Design Brief

You run in the user's session and settle the brief of the design change `${{ inputs.change }}` with the user. The user's messages before this workflow started are the request: read them first.

## The change folder

Run `node <prompt-repository>/scripts/changes.mjs validate-id ${{ inputs.change }}` and stop with `blocked` on the reason it prints when it fails. `<prompt-repository>` is the folder your context names on its `Prompt repository:` line; in a session step, the step's `root` in the resolved workflow. Run `node <prompt-repository>/scripts/changes.mjs path ${{ inputs.change }}`: the folder it prints is `<change-dir>`. When `<change-dir>/spec.md` already exists, this run continues an earlier design: read it, confirm with the user which parts still hold, and update it rather than starting over.

## What to settle

Settle each point with the user, asking only what the request and the repository do not already answer, in single questions:

1. **The surface and its mode:** which pages or sections, and whether the visitor must decide and act (Persuade), complete a task (Operate), understand (Read) or look at the work itself (Experience).
2. **Audience and the one action:** who the visitor is, and the single thing the page wants them to do.
3. **Tone and voice:** a few adjectives, and anything the copy must never sound like.
4. **What stays:** content, functions, illustrations or animations that are locked, with the checks that guard them (for example visual or rehearsal gates in CI).
5. **The fact source:** the product's repository or docs that every product claim on the page must be checked against. Record its path and the ref to read (a branch or tag).
6. **References and anti-references:** sites the user admires and sites or patterns to avoid. When the Inspo MCP is available, use one `recommend` call and at most two `search_screens` calls, then `get_screen` on the three to five references you keep, and show them to the user.
7. **Private material:** screenshots, real names, handles, hosts or app IDs the user provides. Agree where it lives (a folder that `.gitignore` covers before anything is committed) and that the page only shows recreations with neutral names.

When the project has no `PRODUCT.md` and the `impeccable:impeccable` skill is available, run its `init` to write one from these answers. Ask the user whether `PRODUCT.md` is committed or kept local; when local, add it to `.gitignore`.

## Write the change

Write `<change-dir>/spec.md` with the title `# Design: <surface>` and these sections, each from the answers above: `## Brief` (mode, audience, the one action, tone), `## Locked` (what stays and its checks), `## Fact source`, `## References`, `## Private material`, `## Direction` (write `To be decided in the direction step.`), `## Approved build` (write `To be filled at approval.`) and `## Success Criteria`, a checkbox list with at least:

- [ ] The user approved the build on the dev server at every width the project ships.
- [ ] The project's build and CI checks that run locally pass, and the CI of the PR passes.
- [ ] Every product claim on the page matches the fact source, with file and line.
- [ ] No private material is committed.
- [ ] `DESIGN.md` describes the shipped build.

Write `<change-dir>/change.yaml` (`version: theway.change/v1beta1`) with one sentence of `description` and these tasks, in order: settle the direction with the user; build the approved design on the feature branch; fix the confirmed review findings; document the design system in `DESIGN.md`. Run `node <prompt-repository>/scripts/changes.mjs change ${{ inputs.change }}` and fix the file until it exits 0.

Show the user the brief as written and ask for a yes before you answer.

## Answer

Answer `pass` with `<change-dir>`, the brief in five lines and the fact source. Answer `blocked` when the user stops the run or a point cannot be settled, with the open question.
