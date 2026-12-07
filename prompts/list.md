---
description: List the active and archived changes of the project
---

# List

Run `node <prompt-repository>/scripts/changes.mjs list`. `<prompt-repository>` is the folder your context names on its `Prompt repository:` line; in a session step, the step's `root` in the resolved workflow.

Show its output as it is. For each change shown as `invalid: …`, run `node <prompt-repository>/scripts/changes.mjs change <change-id>` and show the error lines it prints. Never edit a `change.yaml` unless the user asks.

Answer `pass` with the output, and the error lines of each invalid change. Answer `fail` with the error line when `list` exits 1.
