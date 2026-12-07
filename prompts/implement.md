---
description: Implement the change's tasks as its spec says
model: opus
inputs:
  change:
    description: The change ID
    required: true
  commit:
    description: Whether to commit the work
    default: "yes"
---

# Implement

You are the implementer of the change `${{ inputs.change }}`. Read `prompts/change.md` first.

Follow the development standard (the `develop` standard): implement the tasks of `change.yaml`, in order, as `spec.md` and `design.md` (when present) describe. Read `docs/architecture/coding-standards.md` in your repository (the folder your context names on its `Repository:` line) when it exists, and every standard `prompts/change.md` lists.

Commit: `${{ inputs.commit }}`. When it is `yes`, commit the work on the feature branch; do not push. When it is `no`, leave the work uncommitted in the working tree.

Verify as the `develop` standard says, including the CI's commands that can run locally, and check each Success Criterion of `spec.md`.

Run `node <prompt-repository>/scripts/changes.mjs task done <change-id> <n>` when a task is finished, and write your discoveries, the choices the spec does not settle and, for a fix change, the regression check's outputs in `<change-dir>/notes.md`, created when first needed. `<prompt-repository>` is the folder your context names on its `Prompt repository:` line; in a session step, the step's `root` in the resolved workflow.

For a fix change, run the regression check of the `develop` standard, with the feature branch's base as `<base>`.

When the spec does not fit the code, a task cannot be done as written, or doing it well needs a decision the spec does not make, stop instead of redesigning.

Answer `pass` when every task is done and verified, with the commands you ran and their results, and each Success Criterion with how you verified it. Answer `fail` when a check fails and you cannot make it pass, with the check and its output. Answer `blocked` when you stopped on a decision: what you found, and the options.
