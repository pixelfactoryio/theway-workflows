# The changes script

The workflows run `scripts/changes.mjs` to find, check, tick and archive changes, so that no prompt edits a `change.yaml` or names a folder by hand. You rarely run it yourself: to read why a change is invalid, or to archive one with open tasks.

```text
node <home>/cache/pixelfactoryio/theway-workflows/<commit>/scripts/changes.mjs <command>
```

`<home>` is your theway home and `<commit>` the commit the workflows are locked to. The script needs Node 22 or later and `git`, which it runs to find the root of your repository: the main worktree's root, in a linked worktree too, or the current directory outside a git repository. The changes are in `.changes/` at that root: see [Changes](./changes.md).

## Errors and warnings

| Line on stderr | Exit code |
|---|---|
| `changes: <message>`, sometimes followed by detail lines | 1 |
| `changes: warning: <message>` | Unchanged |
| `changes: usage: <synopsis>`, for a wrong call | 1 |

A command that takes a `<change-id>` refuses an invalid one:

```text
changes: invalid change id '..': must be lowercase letters and digits in words separated by single hyphens
changes: invalid change id '<id>': must be at most 200 characters
```

## list

```text
list
```

Prints the active and archived changes.

```text
Changes of /home/you/code/my-api

Active changes

  add-rate-limiting    3 files   1/3 tasks done
  add-user-auth-01     1 files   invalid: version: must be theway.change/v1beta1

Archived changes (1)

  2026-11-02-add-redis-cache

Summary: 2 active change(s), 1 archived.
```

`files` counts the files of the change folder. An invalid change shows its first error. With none, the sections read `No active changes.` and `No archived changes.` A folder whose name is not a change ID is skipped:

```text
changes: warning: .changes/<name> is not a valid change id; skipped
```

## archive

```text
archive <change-id> [--force]
```

Moves `.changes/<change-id>` to `.changes/archive/<YYYY-MM-DD>-<change-id>`, with the local date, and prints the new folder.

```text
Archived: /home/you/code/my-api/.changes/archive/2026-12-08-add-rate-limiting
```

| Option | Effect |
|---|---|
| `--force` | Archives a change with open tasks or an invalid `change.yaml`, and prints a warning |

Exit 1, nothing moved:

```text
changes: <path> not found
changes: <path> already exists — not archiving.
changes: add-rate-limiting has open tasks — not archiving.
3. Read the limit and the burst from the settings
Tick them with task done, or re-run with --force.
changes: add-user-auth-01 has an invalid change.yaml — not archiving.
.changes/add-user-auth-01/change.yaml: version: must be theway.change/v1beta1
Fix it, or re-run with --force.
changes: cannot move: <reason>
```

With `--force`:

```text
changes: warning: archiving with open tasks (--force):
3. Read the limit and the burst from the settings
changes: warning: archiving with an invalid change.yaml (--force)
```

## change

```text
change <change-id>
```

Checks `.changes/<change-id>/change.yaml` and prints the change as JSON.

```json
{
  "id": "add-rate-limiting",
  "dir": "/home/you/code/my-api/.changes/add-rate-limiting",
  "description": "Limit requests per API key with a token bucket",
  "tasks": [
    {
      "n": 1,
      "text": "Add a token bucket per API key, kept in memory",
      "done": true
    },
    {
      "n": 2,
      "text": "Answer 429 with a `Retry-After` header when the bucket is empty",
      "done": false
    },
    {
      "n": 3,
      "text": "Read the limit and the burst from the settings",
      "done": false
    }
  ]
}
```

Exit 1, nothing on stdout, one line per error:

```text
changes: .changes/<change-id>/change.yaml: <where>: <message>
```

| Where | Rule | Message |
|---|---|---|
| The file | Exists, holds a YAML map | `not found` · `invalid YAML: <reason>` · `must be a map` |
| Any node | No anchor `&name` and no alias `*name` | `anchors and aliases are not allowed` |
| `version` | Required, `theway.change/v1beta1` | `must be theway.change/v1beta1` |
| `description` | Required, non-empty, one line | `must be a non-empty string on one line` |
| `tasks` | Required, at least one item | `must be a list with at least one task` |
| `tasks[i]` | A map | `must be a map` |
| `tasks[i].text` | Required, non-empty string | `must be a non-empty string` |
| `tasks[i].done` | Optional, `true` or `false`, default `false` | `must be true or false` |
| Any other key | At the root or in a task | `unknown key` |
| A missing required key | | `is required` |

`tasks[i]` counts from 0. Task numbers on the command line count from 1.

## task done

```text
task done <change-id> <n>...
```

Sets `done: true` on each task numbered `<n>`, from 1, and prints the count. Only the `done` keys change. No command clears `done`.

```text
2/3 tasks done
```

Exit 1, nothing written, on an invalid `change.yaml`, with the lines of [`change`](#change), or on a bad number:

```text
changes: .changes/<change-id>/change.yaml: task 01: not a task number
changes: .changes/<change-id>/change.yaml: task 9: no such task (1 to 3)
changes: .changes/<change-id>/change.yaml: changed on disk while ticking; run the command again
changes: .changes/<change-id>/change.yaml: cannot write: <reason>
```

## path

```text
path <change-id>
```

Prints the folder of the change, `<root>/.changes/<change-id>`, whether it exists or not. When `.changes/` does not exist, it creates it with a `.gitignore` holding `*`. It never writes that `.gitignore` again, so a deleted one stays deleted.

```text
/home/you/code/my-api/.changes/add-rate-limiting
```

## context

```text
context <engineering|develop|document> [<change-id>]
```

Prints what a step loads for its phase, as one YAML document.

| Key | Value |
|---|---|
| `root` | The root of your repository |
| `changes` | `<root>/.changes` |
| `repository` | The folder of the script's repository, at the locked commit |
| `change_dir` | With `<change-id>` only: `<root>/.changes/<change-id>` |
| `commits`, `git_host`, `develop` | The paths of `commits.md`, `git-host.md` and `develop.md` |
| `standards` | The paths of the other standards that apply to the phase, sorted by name, `[]` when none |

```text
root: /home/you/code/my-api
changes: /home/you/code/my-api/.changes
repository: /home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>
change_dir: /home/you/code/my-api/.changes/add-rate-limiting
commits: /home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/standards/commits.md
git_host: /home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/standards/git-host.md
develop: /home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/standards/develop.md
standards:
  - /home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/standards/core-principles.md
  - /home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/standards/interaction.md
  - /home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/standards/quality.md
  - /home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/standards/sre.md
  - /home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/standards/web-development.md
```

A standard whose `applies_to` is invalid is skipped with a warning. Exit 1, nothing on stdout:

```text
changes: invalid phase 'deploy': must be engineering, develop or document
changes: standards/git-host.md not found in <repository>
```

See [Standards](./standards.md).

## next-id

```text
next-id <series-id> [--count <n>]
```

Prints the next `<n>` free member IDs of a [series](./changes.md#series), one per line.

```text
add-user-auth-04
add-user-auth-05
```

| Argument | Value |
|---|---|
| `<series-id>` | A trailing `-NN` is dropped first, so `add-user-auth-07` reads as `add-user-auth`. The rest must be a valid change ID that does not end in a one- or two-digit number. |
| `--count <n>` | A positive integer, default 1 |

Numbering continues after the highest `NN` among `.changes/<series-id>-NN` and `.changes/archive/<YYYY-MM-DD>-<series-id>-NN`. A series with no member starts at `01`.

Exit 1:

```text
changes: invalid change id 'add-thing-01': ends in a number (-01); a series id cannot end in a number
changes: series add-user-auth would go past -99
changes: --count: must be a positive integer
```

## validate-id

```text
validate-id <id> [--series]
```

Checks a [change ID](./changes.md#change-ids). Exit 0 when it is valid, with no output. Otherwise exit 1 with `changes: invalid change id '<id>': <reason>`.

- An ID is lowercase kebab-case and starts with `add-`, `update-`, `refactor-`, `remove-` or `fix-`.
- Without `--series`, it must not end in a one- or two-digit number.
- With `--series`, it must end in a two-digit ordinal from `01`, as in `add-user-auth-01`.

| Input | `<reason>` |
|---|---|
| `Add-x` | `uppercase letters are not allowed; use lowercase kebab-case` |
| `add_x` | `underscores are not allowed; use kebab-case (-)` |
| `new-x` | `must start with a verb prefix: add-, update-, refactor-, remove- or fix-` |
| `add--x` | `must be kebab-case: lowercase [a-z0-9] segments joined by single hyphens` |
| `add-x-01` | `ends in an ordinal (-01) but is not a series member; drop it or pass --series` |
| `add-x-1` | `ends in a number (-1); ordinals are only for series members (--series), as -NN` |
| `add-x-a --series` | `letter suffix (-a) is not allowed; series members end in a two-digit ordinal (-NN, e.g. -01)` |
| `add-x-1 --series` | `series member must end in a zero-padded two-digit ordinal (-NN, e.g. -01)` |
| `add-x-00 --series` | `series ordinal must start at 01, not 00` |
| `add-x-01-02 --series` | `double ordinal (-01-02); a series member carries exactly one -NN` |
