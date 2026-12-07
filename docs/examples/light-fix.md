# The engineering-light workflow

A small bug with a known cause does not need a full spec, a risk table and two reviewers, but it still needs its cause written down and a test that proves the fix. With `engineering-light`, Claude writes a short spec and 1 to 3 tasks for a small change with nothing to decide, and one reviewer checks them. Then `develop` does the tasks, the regression test first.

`my-api` has the rate limit from [The engineering and develop workflows](./full-change.md). A pointer gives a workflow a short name: see [Running a workflow](../../README.md#running-a-workflow).

## Request

```text
/theway:workflow --workflow pixelfactoryio/theway-workflows/workflows/engineering-light.yaml@v1 fix-health-query-limited: GET /health?probe=1 counts against the rate limit
```

The form `<change-id>: <request>` names the change ID.

## Spec

Claude reproduces the bug before it writes a file. The cause is known, the change is local and no contract changes, so Claude does not escalate.

`.changes/fix-health-query-limited/spec.md`:

````md
# Spec Analysis: Exempt /health with a query string from the rate limit
**Mode:** light

## Problem

`GET /health?probe=1` counts against the rate limit and gets `429` once the IP's quota is used. The bypass matches `req.url === "/health"` exactly (`src/app.js:15`), and so does the route (`src/app.js:21`), so any query string makes the request a normal, limited one.

## Evidence

- Is a query string ever stripped? Read `src/app.js`: no, `req.url` is compared as-is.
- Is the exemption meant to cover probes? Read `README.md`: "except `/health`", with no mention of the query.

**Command:**
```bash
node -e 'import("./src/app.js").then((m) => m.createApp().listen(3000))' &
for i in $(seq 1 61); do curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/health?probe=1"; done | sort | uniq -c
```

**Observed output:**
```text
  60 404
   1 429
```

**Expected result:** `61 200`: every probe is answered by `/health` and none is limited.

## Change

- `src/app.js`: take the path before `?` once (`req.url.split("?")[0]`), and use it for the `/health` bypass and the `/health` route.
- `test/app.test.js`: one HTTP test, "HTTP: /health with a query string is exempt".

Nothing else changes.

## Success Criteria

- [ ] The regression test `HTTP: /health with a query string is exempt` fails before the fix and passes with it
- [ ] The reproduction no longer reproduces: `for i in $(seq 1 61); do curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/health?probe=1"; done | sort | uniq -c` now shows `61 200`
- [ ] `npm test` passes
````

In a `fix-` change, task 1 of `change.yaml` is the regression test.

```yaml
version: theway.change/v1beta1
description: Exempt /health with a query string from the rate limit
tasks:
  - text: >-
      In `test/app.test.js`, add "HTTP: /health with a query string is exempt": with
      `createApp({ rateLimit: { limit: 2 } })`, three `GET /health?probe=1` all return `200`
  - text: >-
      In `src/app.js`, compute the path before `?` once and use it for the `/health` bypass
      and route; run `npm test`
```

## Engineering report

```text
Workflow: pixelfactoryio/theway-workflows/workflows/engineering-light.yaml@v1 (/home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/workflows/engineering-light.yaml)
- 1.scaffold-light: pass
- 2.spec-review: pass
- 3.spec-triage: pass

3.spec-triage: pass
0 out_of_scope: /users?x=1 is also unmatched by the route; the request and the Problem are about /health only.
```

## Run

```text
/theway:workflow --workflow pixelfactoryio/theway-workflows/workflows/develop.yaml@v1 fix-health-query-limited
```

With a light spec, Claude runs the regression test before it writes the fix.

```text
$ node --test --test-name-pattern="query string" test/
✖ HTTP: /health with a query string is exempt
  AssertionError: Expected values to be strictly deep-equal:
  + actual - expected
  + [404, 404, 429]
  - [200, 200, 200]
ℹ tests 1
ℹ pass 0
ℹ fail 1
```

`notes.md`:

```md
- Regression test before the fix: `node --test --test-name-pattern="query string" test/` failed with actual `[404, 404, 429]`, expected `[200, 200, 200]`.
- After the fix: the same command passes (1 pass, 0 fail).
```

## Run report

```text
Workflow: pixelfactoryio/theway-workflows/workflows/develop.yaml@v1 (/home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/workflows/develop.yaml)
- 1.implement: pass

1.implement: pass
npm test: 11 tests, 11 pass, 0 fail.
Success Criteria:
- Regression test fails before the fix and passes with it: both runs recorded in notes.md.
- The reproduction no longer reproduces: the curl loop prints 61 200.
- npm test passes: yes.
```

## See also

[A blocked run](./blocked-run.md), [engineering-light](../workflows.md#engineering-light), [Fix checks](../workflows.md#fix-checks).
