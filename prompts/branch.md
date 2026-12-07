---
description: Sync the default branch and create or check out the change's feature branch
inputs:
  change:
    description: The change ID
    required: true
---

# Branch

You prepare the feature branch of the change `${{ inputs.change }}`. Read `prompts/change.md` first.

Before any branch, check the repository in this order:

1. **No commit.** When `git rev-parse --verify HEAD` fails, answer `blocked`: `the repository has no commit: run git init and commit once`.
2. **No remote.** When `git remote` prints nothing, the base is the current branch (`git branch --show-current`), with no sync. When that prints nothing (detached HEAD), answer `blocked`: `HEAD is detached: check out a branch`.

Otherwise find the base:

- When the change ID ends in `-NN` with `NN` above `01`, the previous member is the same ID with `NN` minus one, zero-padded to two digits. When "PR state" in the `git_host` standard gives `OPEN` for the previous member's branch (named as the `commits` standard says), the base is that branch: sync it as "Sync the default branch" in the `git_host` standard says, with `<previous-branch>` in place of `<default>` (`git switch` creates the local branch from `origin/<previous-branch>` when it is missing, and `git pull --ff-only` brings it up to date). The default branch is not synced in this case.
- In every other case (a standalone ID, member `01`, a previous member with no pull request, or one that is `MERGED` or `CLOSED`), the base is the default branch: find it and sync it, as "Default branch" and "Sync the default branch" in the `git_host` standard say.

Then create the change's feature branch from the base, or check it out when it already exists, named as the `commits` standard says.

Answer `pass` with the feature branch and its base. Answer `fail` with the error, quoted, when a git command fails, or when the command of "PR state" fails in any other way than its no-pull-request line.
