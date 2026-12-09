# Code Lens: Over-engineering

Find complexity the stated requirements do not need. Use the intent sources of the Scope to tell required behavior from extra.

- Abstractions with one implementation or one caller: interfaces, wrapper types, option structs, functional options, builders that could be plain functions or values.
- Configurability nobody asked for: settings, timeouts, knobs, layers of defaults.
- Generality beyond the use case: generic helpers for one type, indirection for future extension.
- Machinery heavier than the deployment needs (concurrency control, caching, queues for a single instance and rare events).
- Metrics, log lines, status codes or error kinds beyond what operators use.
- The same rule enforced in several layers (code, schema, templates) where one suffices.
- Requirements in the intent sources that are themselves over-built: report them flagged "spec-level".

Each finding gives the simpler design that keeps the required behavior, an estimate of the lines it removes, and the risk of the simplification.
