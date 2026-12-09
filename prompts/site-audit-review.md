---
description: Audit the site as it stands through one design lens
model: opus
inputs:
  change:
    description: The audit change ID
    required: true
  lens:
    description: The lens file's path
    required: true
---

# Design Audit Review

You audit the site for the change `${{ inputs.change }}`. Read `prompts/change.md` first, then the lens file `${{ inputs.lens }}`, and audit through that lens.

Audit the surface the spec's Scope names as it stands on the feature branch, not a diff: its source, its built output and, when the spec gives a live URL, the live site. When the lens is not among the lenses the Scope lists, answer `pass` with "lens not in scope".

Edit nothing: do not edit, commit or push anything. Probes write only to a directory created with `mktemp -d`.

Report as `prompts/design-lens-findings.md` says: the provenance line, the lens score, then every finding with its severity, contract, evidence and one correction, or "no findings" with what was checked. A fix that would touch a locked part of the Scope is reported as needing the user's decision.

The spec's `## Known issues` are issues the user saw: each one that falls under your lens is reported as a finding of at least P1, with its evidence measured on the surface and its correction, even when it seems minor; never drop one in the falsification pass.

Always answer `pass`: the triage judges the findings.
