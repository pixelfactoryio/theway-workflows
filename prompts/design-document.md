---
description: Write DESIGN.md from the shipped build and commit it
model: opus
inputs:
  change:
    description: The design change ID
    required: true
---

# Design Document

You document the design system of the change `${{ inputs.change }}`. Read `prompts/change.md` first, then `<change-dir>/spec.md`.

Describe what the feature branch ships, derived from the code, not from intentions: colors and their roles (light and dark), type families and every type role with its size, weight and spacing, spacing steps, radii, shadows, components, layout patterns, motion and the illustrations' tokens. When the `impeccable:impeccable` skill is available, follow its `document` command; when the project already has `DESIGN.md`, update it to match the branch rather than rewriting what still holds.

Every value you write must exist in the code: check each one with a search, and every value the code uses for type, radius or color must be described. When the impeccable detector is available, run it on the page's style and markup files: it must print no finding about values missing from `DESIGN.md`.

Commit `DESIGN.md` (and its sidecar when impeccable writes one) on the feature branch as a `docs` commit, as the `commits` standard says; do not push. Run `node <prompt-repository>/scripts/changes.mjs task done ${{ inputs.change }} 4`, and tick task 3 too (`node <prompt-repository>/scripts/changes.mjs task done ${{ inputs.change }} 3`): the triage before you passed. `<prompt-repository>` is the folder your context names on its `Prompt repository:` line; in a session step, the step's `root` in the resolved workflow.

Answer `pass` with the commit and the detector's output. Answer `fail` when the detector still reports a finding you cannot resolve by documenting, with its output.
