# Changes

From a one-line request, Claude makes its decisions while it writes the code, and you find them in the diff. A change puts them in writing first. With `engineering` or `engineering-light`, Claude writes a spec and an ordered list of tasks from your request: together they are a change, and you read Claude's decisions in it before any code exists. With `develop` or `agents`, Claude or agents do its tasks in order and tick them. In `agents`, two agents review the diff, one of them against the spec. See [Workflows](./workflows.md).

## Change IDs

A change ID is lowercase kebab-case and starts with `add-`, `update-`, `refactor-`, `remove-` or `fix-`.

```text
add-user-authentication
update-payment-api
fix-login-crash
```

| Rule | |
|---|---|
| `fix-` | A bug fix. Claude reproduces the bug before it writes the spec, and the change carries a regression test. See [Fix checks](./workflows.md#fix-checks). |
| Ending in `-N` or `-NN` | Refused for a standalone ID. That ending names a series member. |
| Check | [`validate-id`](./script.md#validate-id) |

## Series

A series is a set of dependent changes with one `<series-id>`. A member is `<series-id>-NN`, with two digits from `01`, in dependency order.

```text
add-user-auth-01
add-user-auth-02
add-user-auth-03
```

| Rule | |
|---|---|
| Series ID | Must not end in a one- or two-digit number. |
| Members | At most 99. Folders are never renamed or renumbered. |
| Next free IDs | [`next-id`](./script.md#next-id), which counts active and archived members. |
| Refused by `validate-id --series` | A topic suffix (`add-user-auth-login`), a letter suffix (`-a`), an unpadded number (`-1`), `-00`, a double ordinal (`-01-02`). |
| Run | `agents` runs the members in order, each pull request based on the previous member's branch while that one is open. See [Series](../README.md#series) and the [series example](./examples/series.md). |

## The change folder

The changes of a repository are in `.changes/` at its root. In a linked worktree, that is the main worktree's `.changes/`; outside a git repository, `.changes/` in the current directory. The first [`path`](./script.md#path) call creates the folder with a `.gitignore` that ignores everything in it, so changes stay out of git until you choose otherwise: see [Changes](../README.md#changes).

```text
.changes/
├── .gitignore         # *: everything in the folder is out of git
├── add-redis-cache/
│   ├── spec.md        # required: why, what, risks, Success Criteria
│   ├── change.yaml    # required: description and ordered tasks
│   ├── design.md      # optional: contracts, data models, diagrams
│   └── notes.md       # optional: what was learned while implementing
└── archive/
    └── 2025-10-15-update-auth-middleware/
```

A folder of `.changes/` whose name is not a change ID is skipped, with a warning from [`list`](./script.md#list).

## Tasks

`change.yaml`:

```yaml
version: theway.change/v1beta1
description: Limit requests per API key with a token bucket
tasks:
  - text: Add a token bucket per API key, kept in memory
    done: true
  - text: Answer 429 with a `Retry-After` header when the bucket is empty
  - text: Read the limit and the burst from the settings
```

| Key | Value |
|---|---|
| `version` | `theway.change/v1beta1` |
| `description` | Non-empty, one line |
| `tasks` | Non-empty list. Each task has `text` (required, non-empty) and `done` (`true` or `false`, default `false`). |

A task's number is its position, from 1. An unknown key, a YAML anchor or an alias is an error. [`change`](./script.md#change) checks the file and prints its errors.

A task is open until it is ticked. The implementer ticks each task once it is done, with [`task done`](./script.md#task-done), which sets `done: true` and changes nothing else in the file. No command clears `done`. `list` shows each change as `<done>/<total> tasks done`, or as `invalid: <error>` when its `change.yaml` fails the check.

## The archive

The `archive` workflow moves a finished change to `.changes/archive/<YYYY-MM-DD>-<change-id>/`, named with the local date of the archive.

| Rule | |
|---|---|
| Open tasks or an invalid `change.yaml` | The workflow stops as `blocked` with the open tasks or the errors, and the command that archives the change as it is, with `--force`. Only you run it. |
| The same change archived twice the same day | Refused: the archive folder already exists. |
| Archived series members | Still counted by `next-id`. |
