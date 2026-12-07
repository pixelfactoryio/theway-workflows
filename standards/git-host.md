# theway Git Host

The commands the workflows and their agents run for each git host operation, here for GitHub through the `gh` CLI. To use another host, change it in your own copy of this repository and use that copy by ref: keep the headings, which the command and its agents name, and change the commands under them.

## Default branch

`git symbolic-ref --short refs/remotes/origin/HEAD`, without its `origin/` prefix.

## Sync the default branch

`git fetch origin`, then `git switch <default>`, then `git pull --ff-only`.

## Push the feature branch

`git push -u origin <branch>`. Never force.

## Open the PR

`gh pr create --base <base> --head <branch> --title <title> --body <body>`. Take the PR's number and URL from its output.

## Wait for the checks

`gh pr checks <number> --watch`. Then list the checks with `gh pr checks <number> --json name,bucket,link`: a check failed when its `bucket` is `fail`, and its run ID is the number after `/actions/runs/` in its `link`. A failed check whose `link` has no run ID is quoted by its name and link as the error, is this PR's failure, and is not re-run.

## Read a failed check's log

`gh run view <id> --log-failed`, or the full `gh run view <id> --log` when that is empty.

## Re-run failed jobs

`gh run rerun <id> --failed`.

## PR state

`gh pr view <branch> --json state --jq .state` prints `OPEN`, `MERGED` or `CLOSED`. When the branch has no pull request, the command exits 1 with `no pull requests found for branch "<branch>"`, and the state is none. Any other failure (no `gh`, not authenticated, a network error, a remote not on GitHub) is an error, not the state none.
