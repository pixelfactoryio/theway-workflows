# A series

A feature that takes several dependent changes is hard to review as one pull request, and each change must start from the one before it. This example writes user authentication for `my-api` as a [series](../changes.md#series) of three changes with `engineering`, then runs them in order through `agents`, one pull request each, each based on the previous one while it is open.

`my-api` is in `/home/you/code/my-api`, on GitHub. A pointer gives a workflow a short name: see [Running a workflow](../../README.md#running-a-workflow).

## Request

```text
/theway:workflow --workflow pixelfactoryio/theway-workflows/workflows/engineering.yaml@v1 add-user-auth as a series: password storage, the login endpoint, docs
```

## Member IDs

The request asks for a series, so `scaffold` takes the member IDs from the script:

```text
$ node /home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/scripts/changes.mjs next-id add-user-auth --count 3
add-user-auth-01
add-user-auth-02
add-user-auth-03
```

Claude assigns the IDs in dependency order and writes one change per member, in `.changes/add-user-auth-01/` to `.changes/add-user-auth-03/`.

| Member | Change |
|---|---|
| `add-user-auth-01` | Password storage: a `users` record with an scrypt hash from `node:crypto`, no new dependency |
| `add-user-auth-02` | `POST /login`, checking the password against the stored hash |
| `add-user-auth-03` | README: how to create a user and log in |

## Review

The two reviewers read the three members together.

```text
Workflow: pixelfactoryio/theway-workflows/workflows/engineering.yaml@v1 (/home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/workflows/engineering.yaml)
- 1.scaffold: pass
- 2.spec-review[prompts/grounding.md]: pass
- 2.spec-review[prompts/implementability.md]: pass
- 3.spec-triage: fail
- 3.fix-spec: pass
- 3.spec-triage (round 2): pass

3.spec-triage: fail
0 confirmed: add-user-auth-02 names a verifyPassword helper that -01 does not export. fixable.
1 confirmed, settled: add-user-auth-02 does not say what POST /login returns on success. -02 returns 200 with a JSON body: every my-api route answers through send(status, body) with JSON (send(200, { ok: true }) in src/app.js), and -02's Out of Scope excludes sessions and tokens. fixable.
2 confirmed: -03 has a task to review the README wording, which is not repository work. fixable.

3.spec-triage (round 2): pass
0 resolved: -01 task 2 now exports verifyPassword(password, hash).
1 resolved: -02's spec.md says POST /login returns 200 with a JSON body.
2 resolved: the -03 task to review the README wording is removed.
```

## Agents run

A series runs through `agents`, which opens a pull request per change.

```text
/theway:workflow --workflow pixelfactoryio/theway-workflows/workflows/agents.yaml@v1 add-user-auth-01 add-user-auth-02 add-user-auth-03
```

The workflow runs once per change, in order, and asks nothing between two runs. The `branch` step of each run picks the base: while the previous member's pull request is open (`PR state` in `git-host.md` prints `OPEN`), the next branch starts from the previous member's branch, and its pull request is based on it, so it shows only its own commits.

| Change | Base | Pull request |
|---|---|---|
| `add-user-auth-01` | `main` | #13, into `main` |
| `add-user-auth-02` | `add-user-auth-01` | #14, into `add-user-auth-01` |
| `add-user-auth-03` | `add-user-auth-02` | #15, into `add-user-auth-02` |

The report of the second run:

```text
Workflow: pixelfactoryio/theway-workflows/workflows/agents.yaml@v1 (/home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/workflows/agents.yaml)
- 1.branch: pass
- 2.implement: pass
- 3.review[prompts/conformance.md]: pass
- 3.review[prompts/correctness.md]: pass
- 4.triage: pass
- 5.open-pr: pass
- 6.ci: pass

6.ci: pass
PR #14: no check failed.
```

A change that is blocked or fails stops the ones after it. When a previous member's pull request is already merged or closed, the next change starts from the default branch.

## Merging

The workflows never merge. Merge the pull requests in order: #13, then #14, then #15. Before you merge one with its branch deleted, point the next pull request at `main`. See [Series](../../README.md#series).

## List

The members stay active until the `archive` workflow moves them.

```text
$ node /home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/scripts/changes.mjs list
Changes of /home/you/code/my-api

Active changes

  add-user-auth-01     2 files   3/3 tasks done
  add-user-auth-02     2 files   3/3 tasks done
  add-user-auth-03     2 files   3/3 tasks done

Archived changes (0)

  No archived changes.

Summary: 3 active change(s), 0 archived.
```

## See also

[Series](../changes.md#series), [agents](../workflows.md#agents), [archive](../workflows.md#archive).
