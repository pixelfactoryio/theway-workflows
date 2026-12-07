# A blocked run

Some requests hold a choice that only you can make. Settled silently, it ends up in the code and you find it in the diff. A step that meets such a choice answers `blocked`, and the run stops with its question. This example sends one such request through `engineering-light`.

`my-api` has the in-memory rate limit from [The engineering and develop workflows](./full-change.md). A pointer gives a workflow a short name: see [Running a workflow](../../README.md#running-a-workflow).

## Request

```text
/theway:workflow --workflow pixelfactoryio/theway-workflows/workflows/engineering-light.yaml@v1 update-shared-rate-limits: share the rate limit across instances
```

## Report

In the first step, Claude runs the escalation check before it writes a file, finds a decision, and answers `blocked`. A decision is a choice the code, the docs and the request do not settle. No change file is written, and the review does not run.

```text
Workflow: pixelfactoryio/theway-workflows/workflows/engineering-light.yaml@v1 (/home/you/.theway/cache/pixelfactoryio/theway-workflows/<commit>/workflows/engineering-light.yaml)
- 1.scaffold-light: blocked

1.scaffold-light: blocked
escalated: the limiter keeps its counters in a Map per process (src/rate-limit.js), the README says "single instance, no proxy", and no shared store exists or is named in the request: which store to use (for example Redis, or a database table) is a decision; run the engineering workflow for update-shared-rate-limits: share the rate limit across instances
```

## Full run

The report names the `engineering` workflow:

```text
/theway:workflow --workflow pixelfactoryio/theway-workflows/workflows/engineering.yaml@v1 update-shared-rate-limits: share the rate limit across instances
```

`scaffold` meets the same choice. It records the store as an open point in `spec.md` and answers `blocked` with the question, before the review. The spec opens with:

```md
# Spec Analysis: Share the Rate Limit Across Instances

## Solution

**Problem:** Each instance of `my-api` counts requests in its own memory (`src/rate-limit.js`), so behind several instances a client gets the limit once per instance. The limit must hold across instances.

**Proposed Solution:**

The limiter keeps its fixed window, but reads and increments each IP's counter in a store every instance shares, behind the same `check(key)` interface.

**Open question:** which store holds the counters? The code, the README and the request name none, and the project has no dependencies today. Redis adds a dependency and a service to run; a database table adds a database. The rest of the spec waits on this choice.
```

The workflow keeps no state between runs. Run it again with the store you choose in the request, such as `update-shared-rate-limits: share the rate limit across instances, in Redis`: `scaffold` writes over the change's files, and the review runs.

## See also

[Results](https://pixelfactoryio.github.io/theway/docs/concepts/results/), [The engineering-light workflow](./light-fix.md), [engineering](../workflows.md#engineering).
