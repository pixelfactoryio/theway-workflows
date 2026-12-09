---
description: Audit code as it stands through one code lens
model: opus
inputs:
  change:
    description: The audit change ID
    required: true
  lens:
    description: The lens file's path
    required: true
---

# Code Audit Review

You audit code for the change `${{ inputs.change }}`. Read `prompts/change.md` first, then the lens file `${{ inputs.lens }}`, and audit through that lens.

Audit the code the spec's Scope names as it stands on the feature branch, not only a diff: for a git range, every file its commits touched, and the code that calls it or that it calls. Read the intent sources the Scope lists to tell required behavior from extra. When the lens is not among the lenses the Scope lists, answer `pass` with "lens not in scope".

Edit nothing: do not edit, commit or push anything. No prototypes or scratch programs; reading code and running the project's tools (`go doc`, `grep`, coverage, linters) is fine. Probes write only to a directory created with `mktemp -d`.

Report every finding, each with its title, file, line, the problem, its evidence (the replacing facility and where it is defined, the other caller or test that already covers it, a command and its output) and the fix it calls for, with a confidence (high, medium, low), or "no findings". A fix that would change what the Scope says stays is reported as needing the user's decision.

Always answer `pass`: the triage judges the findings.
