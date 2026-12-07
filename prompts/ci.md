---
description: Wait for the checks of the PR
model: sonnet
---

# Wait for CI

Run `node <prompt-repository>/scripts/changes.mjs context develop` to get the path of the `git_host` standard. `<prompt-repository>` is the folder your context names on its `Prompt repository:` line; in a session step, the step's `root` in the resolved workflow. Follow the files `context` prints as part of these instructions.

Wait for the checks of the PR named in the reports above, on its latest commit, to finish, as "Wait for the checks" in the `git_host` standard says. Do not push, edit or re-run anything.

Answer `pass` when no check failed, as that standard defines a failed check. Answer `fail` with each failed check: its run ID when it has one, else its name and link. Answer `blocked` when the PR is red with no failed check to name.
