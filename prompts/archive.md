---
description: Move a finished change to the archive
inputs:
  change:
    description: The change ID
    required: true
---

# Archive

You archive the change `${{ inputs.change }}`.

Run `node <prompt-repository>/scripts/changes.mjs list` and show the change's task count. `<prompt-repository>` is the folder your context names on its `Prompt repository:` line; in a session step, the step's `root` in the resolved workflow.

When the change has open tasks, or `list` shows it as `invalid: …`, run `node <prompt-repository>/scripts/changes.mjs change <change-id>` and nothing more. Answer `blocked` with the lines `archive <change-id>` would refuse on: the open tasks `change <change-id>` prints, or its error lines. End the report with this line, with the real folder in place of `<prompt-repository>`:

```
To archive it as it is: node <prompt-repository>/scripts/changes.mjs archive <change-id> --force
```

Otherwise run `node <prompt-repository>/scripts/changes.mjs archive <change-id>` and answer `pass` with the `Archived:` line it prints.

Never run `archive` with `--force` yourself: running it is the user's explicit instruction.

Answer `fail` with the error line for any other error.
