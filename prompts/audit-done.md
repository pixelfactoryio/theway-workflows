---
description: Tick the task of an audit change once the triage has passed
model: sonnet
inputs:
  change:
    description: The audit change ID
    required: true
---

# Audit Done

The triage of the audit `${{ inputs.change }}` has passed. Run `node <prompt-repository>/scripts/changes.mjs task done ${{ inputs.change }} 1`. `<prompt-repository>` is the folder your context names on its `Prompt repository:` line; in a session step, the step's `root` in the resolved workflow.

Edit, commit and push nothing.

Answer `pass` with the line the command prints. Answer `fail` with the error lines when the command exits 1.
