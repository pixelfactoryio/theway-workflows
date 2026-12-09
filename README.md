# theway-workflows

Asked for a change in one line, Claude Code makes its decisions while it writes the code, and you find them in the diff: there is no written spec to check them against, no fixed order of steps and no review. With these workflows, Claude writes the spec and its tasks first and agents review them, then the tasks are done and the result is reviewed against that spec. Run with [theway](https://github.com/pixelfactoryio/theway), they are your development process, for Claude Code to follow.

## Requirements

- [theway](https://github.com/pixelfactoryio/theway) 0.32.0 or later.
- Node 22 or later: the workflows run a script with `node`.
- `git`: the script uses it to find the root of your repository.
- The `gh` CLI, signed in, for the `agents`, `code-audit`, `site-audit` and `site-design` workflows: each opens a pull request and waits for its checks.
- For `site-design` and `site-audit`: a headless browser the agents can run, to render the pages at each width, and `curl`. Used when present and skipped otherwise: the `impeccable:impeccable` skill and the `impeccable` detector, the Inspo MCP and Lighthouse. The design prompts prefer ReUI, then shadcn, then the project's own components, to a hand-built element.

## Permission rule

The workflows run `node <home>/cache/pixelfactoryio/theway-workflows/<commit>/scripts/changes.mjs`, where `<home>` is your theway home (`~/.theway` by default) and `<commit>` is the commit the workflows are locked to. Without a rule that allows it, Claude Code asks you at each call. Add this rule to `permissions.allow` in your Claude Code settings, with `<home>` written as a full path, since `~` in a Bash rule is not documented:

```json
{
  "permissions": {
    "allow": ["Bash(node /Users/you/.theway/cache/pixelfactoryio/theway-workflows/*)"]
  }
}
```

## Workflows

| Workflow | What it does | Input |
|---|---|---|
| `engineering` | Claude investigates the request and writes the spec and its ordered tasks. Two agents review them, one against the code and the docs, one for whether the tasks can be done without guessing. An agent checks which findings are real, and an agent fixes those, once. | The request |
| `engineering-light` | The same for a small change with nothing to decide: a short spec, 1 to 3 tasks and one reviewer. A request that holds a decision stops the run as `blocked`, with the advice to run `engineering`. | The request |
| `develop` | Claude does the tasks of a change in your session, on the working tree, and commits nothing. | One or more change IDs |
| `agents` | Claude creates the feature branch. Agents do the tasks and commit, two agents review the diff, an agent checks which findings are real and an agent fixes those, once. An agent opens the pull request, and an agent fixes failed checks, up to twice. | One or more change IDs |
| `code-audit` | Claude settles the audit's scope with you and writes its change, then creates the feature branch. Four agents audit the code as it stands, one per lens: hand-rolled logic, AI slop, over-engineering and unnecessary tests. An agent checks which findings are real and an agent fixes those, once. An agent opens the pull request, and an agent fixes failed checks, up to twice. | One change ID |
| `site-audit` | The same for a site, with six lenses: finish, polish, interaction, copy, SEO and meta, and system. The issues you already saw are fixed too. | One change ID |
| `site-design` | Claude settles the brief and the visual direction with you, creates the feature branch and builds the design with you until you approve it. Six agents review the diff, one per lens, an agent checks which findings are real and an agent fixes those, once. An agent writes `DESIGN.md` from the build, an agent opens the pull request, and an agent fixes failed checks, up to twice. | One change ID |
| `list` | Lists the active and archived changes of the project. | None |
| `archive` | Moves a finished change to the archive. A change with open tasks stays where it is. | One or more change IDs |
| `document` | Writes architecture docs for the project in `docs/architecture/`. | None |

## Documentation

- [Workflows](docs/workflows.md): each workflow's input, its steps and who does them, when it stops, the files it reads and writes, and the checks of a `fix-` change.
- [Changes](docs/changes.md): change IDs, series, the change folder, the tasks and their states, the archive.
- [Standards](docs/standards.md): the standards the prompts follow, the three they name, `applies_to` and its phases, how to change a standard.
- [TAMM](docs/tamm.md): the four risk dimensions, the risk levels and the hardpoints table of a spec.
- [The changes script](docs/script.md): the commands of `scripts/changes.mjs`, their output and their errors.
- [The engineering and develop workflows](docs/examples/full-change.md): one request to a small API, from the spec to the run report.
- [The engineering-light workflow](docs/examples/light-fix.md): a small fix, with its regression test run before the fix.
- [A series](docs/examples/series.md): three dependent changes through `agents`, with stacked pull requests.
- [A blocked run](docs/examples/blocked-run.md): a request that holds a decision, and the run that stops on it.

## Running a workflow

Run a workflow by its name in this repository and the version to use, here `engineering` at `v1`:

```text
/theway:workflow pixelfactoryio/theway-workflows/engineering@v1 <request>
```

The first run records the commit `v1` names at that time, and every later run uses that commit, even after `v1` moves.

To run it under a short name, write a workflow of yours that points to it, such as `<home>/workflows/engineering.yaml`:

```yaml
version: theway.workflow/v1beta1
description: Investigate a request and write its spec and tasks, then review them
uses: pixelfactoryio/theway-workflows/engineering@v1
```

Then run `/theway:workflow engineering <request>`. If your theway home still holds the workflows theway 0.30 installed under the names `engineering`, `engineering-light`, `develop` and `agents`, a workflow of yours with the same name replaces that file.

## Series

The changes of a series have IDs ending in `-01`, `-02` and so on. Several change IDs given to `agents` run in order:

```text
/theway:workflow pixelfactoryio/theway-workflows/agents@v1 add-cache-01 add-cache-02
```

While the previous change's pull request is open, the next change's branch starts from the previous change's branch, and its pull request is based on it, so it shows only its own commits. Once that pull request is merged or closed, the next change starts from the default branch. A change that is blocked or fails stops the ones after it.

Merge the pull requests in order. Before you merge one with its branch deleted, point the next pull request at the default branch.

## Standards

The workflows follow the standards in this repository's `standards/` folder: `commits.md` names the branch, the commits and the pull request, `git-host.md` gives the `git` and `gh` commands, `develop.md` says how a change is implemented and verified, and `interaction.md`, `core-principles.md`, `quality.md`, `sre.md` and `web-development.md` hold the other rules. The prompts of these workflows read them from the commit the workflows are locked to, never from the theway home. With theway 0.30, `/theway:workflow` also follows `<home>/standards/interaction.md` for the steps it runs in the session. `/theway:workflow` puts the authority text that `theway authority` prints at the start of every agent step.

To change one of this repository's standards, change it in your own copy of this repository and run the workflows of your copy by their name there, such as `you/theway-workflows/engineering@main`.

## Changes

A change is a folder, `.changes/<change-id>/`, at the root of your repository. It holds the spec that says what to build and why (`spec.md`), the ordered tasks (`change.yaml`), the contracts and data when the spec needs them written out (`design.md`), and what Claude learns while it does the tasks (`notes.md`). `archive` moves a finished change to `.changes/archive/<date>-<change-id>/`.

The folder is out of git: the first change writes `.changes/.gitignore`, which ignores everything in the folder. Your repository's own `.gitignore` is not edited.

To keep changes in git, delete `.changes/.gitignore` and commit the folder yourself. The workflows never stage or commit a file of `.changes/`. This is one choice for the whole repository.

While the folder is ignored, `git clean -fdx` deletes it, `git stash -a` puts it in the stash until `git stash pop`, and Claude Code's Grep and `@` file picker skip its files. The workflows read them by path.

In a linked worktree, the workflows use the main worktree's `.changes/`. Outside a git repository, they use `.changes/` in the current directory.

Changes written with the workflows theway 0.30 installed are in `<home>/projects/<key>/changes/`, where `theway project` prints `<home>/projects/<key>` as `dir`. To move them, run from the root of your repository, with `<dir>` that folder:

```sh
mkdir .changes
printf '*\n' > .changes/.gitignore
mv <dir>/changes/* .changes/
```

## Versions

The `v1` tag points to the latest 1.x release. To move to it:

```text
theway lock --update pixelfactoryio/theway-workflows@v1
```

It prints the files added, changed and removed. Read them before your next run: the new prompts run with your Claude Code permissions.

## License

MIT. See [LICENSE](LICENSE).
