# Standards

A rule such as "write the failing test first" has to be repeated in every request unless it is written where Claude reads it. A standard is a set of such rules. The prompts of these workflows tell Claude and the agents to read the standards of their phase, and to follow them as part of their instructions.

## Files

The standards are the `*.md` files directly in this repository's `standards/` folder. Subfolders and other files are ignored. The prompts read them from the commit the workflows are locked to, in the cache of your theway home (`<home>/cache/pixelfactoryio/theway-workflows/<commit>/standards/`), never from the theway home itself.

| File | Holds |
|---|---|
| `commits.md` | The branch name, the commit type, the commit messages, the pull request's title and body. |
| `git-host.md` | The `git` and `gh` command of each git host operation. |
| `develop.md` | How a change is implemented and verified, with the regression check of a `fix-` change. |
| `interaction.md` | How Claude explores the code and what it reports. |
| `core-principles.md`, `quality.md`, `sre.md`, `web-development.md` | Engineering principles, quality, operations and web development rules. |

There is no switch: a standard that is in the folder applies. TAMM, the reviewers' lenses and the spec templates are prompts, in `prompts/`, not standards.

## The named standards

`commits.md`, `git-host.md` and `develop.md` are given to the prompts by name: [`context`](./script.md#context) prints them under the keys `commits`, `git_host` and `develop`, never in its `standards` list, for every phase. They must exist: without one, `context` exits 1.

```text
changes: standards/git-host.md not found in <repository>
```

| File | Holds |
|---|---|
| `commits.md` | The feature branch is named `<change-id>`. The commit type comes from the change ID's verb: `add-` gives `feat`, `fix-` gives `fix`, `refactor-` gives `refactor`; for `update-` and `remove-`, one type is chosen for the whole change. Commits that change only tests are `test`, only docs `docs`. Messages are Conventional Commits, and describe only what the change does. |
| `git-host.md` | One second-level heading per git host operation, with its command, for GitHub through `gh`. |
| `develop.md` | The spec as the contract, staying inside the change, when to stop and bring a gap back, how to verify, and the regression check. |

The headings of `git-host.md` are `Default branch`, `Sync the default branch`, `Push the feature branch`, `Open the PR`, `Wait for the checks`, `Read a failed check's log`, `Re-run failed jobs` and `PR state`. A prompt names an operation by its heading, never by a command, so another git host needs only new commands under the same headings.

## applies_to

Every other standard applies to the phases its `applies_to` header lists, and to all three without one.

| Phase | Read by |
|---|---|
| `engineering` | The steps of `engineering` and `engineering-light` |
| `develop` | The steps of `develop` and `agents`, and the steps of `code-audit`, `site-audit` and `site-design` that read `prompts/change.md` or run `context develop` |
| `document` | The step of `document` |

```markdown
---
applies_to: [engineering, develop]
---

# Test first

Write the failing test before the code that makes it pass.
```

| Header | Applies to |
|---|---|
| A flow list or a block list of phases | Those phases |
| None, or no `applies_to` key | All three phases. The standards of this repository have none. |
| Any other value, such as an empty list or an unknown phase | No phase. `context` prints a warning. |

```text
changes: warning: <path>: applies_to must list engineering, develop and/or document; skipped
```

`context <phase>` lists the paths of the standards that apply to that phase, sorted by name.

## Changing a standard

To change, add or remove a standard, change the `standards/` folder in your own copy of this repository, and run the workflows of that copy by their name there, such as `you/theway-workflows/engineering@main`. See [Standards](../README.md#standards).

A new `git-host.md` keeps the eight headings and changes the commands under them. The workflows read the standards of the commit they are locked to: after a change to your copy, move the lock to the new commit, as [Versions](../README.md#versions) shows for `v1`.
