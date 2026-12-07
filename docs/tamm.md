# TAMM

A spec that says only what to build leaves out what could stop the work: a dependency that is late, an approval nobody has, a technology the team does not know, a system that cannot take the load. TAMM (Time, Autonomy, Mastery, Machine) is the framework the `engineering` workflows use to look for those risks before any code is written. Claude looks in four dimensions, rates each risk Low, Medium or High, and writes the Medium and High ones in the spec with their countermeasures. The framework is `prompts/tamm-framework.md`, which `scaffold` and `scaffold-light` read first.

## The four dimensions

| Dimension | Risks | Countermeasures |
|---|---|---|
| Time | Timeline pressure, compressed schedules, external deadlines, dependencies and blocking, critical path bottlenecks, resource contention, competing priorities | Timeline buffering, parallel work, resource reallocation |
| Autonomy | Decision constraints, approval bottlenecks, organizational dependencies, policy constraints, communication barriers, stakeholder alignment | Pre-approval, delegation, streamlined processes |
| Mastery | Skill gaps, unfamiliar technology, domain expertise, learning curves, complex systems, knowledge transfer, documentation gaps, key-person dependencies | Training, pair programming, expert consultation |
| Machine | Performance, scalability and latency limits, infrastructure limits, legacy systems, security constraints, integration and API limits, protocol mismatches, technical debt, architecture limits | Infrastructure upgrades, optimization, refactoring |

A risk can span several dimensions: learning while delivering is Time and Mastery, an architecture decision that needs an approval is Autonomy and Machine.

## Risk levels

| Level | Meaning |
|---|---|
| Low | Clear countermeasures, team experience, no expected blockers |
| Medium | Some uncertainty, limited experience, potential but manageable blockers |
| High | Unclear countermeasures, no experience, likely blockers or critical dependencies |

## The hardpoints table

A full spec lists its Medium and High risks, never the Low ones, in the section "Hardpoints (TAMM Analysis)". A `fix-` spec has the same section.

```markdown
| Category | Risk | Impact | Countermeasures |
|----------|------|--------|-----------------|
| Machine (M) | Med | In-memory state breaks if the service is scaled out | 1. The README states the single-instance assumption<br>2. The Out of Scope list records shared state |
```

| Column | Holds |
|---|---|
| Category | `Time (T)`, `Autonomy (A)`, `Mastery (M)` or `Machine (M)` |
| Risk | `Med` or `High` |
| Impact | How the risk affects the work |
| Countermeasures | Numbered, specific to this change |

A risk the implementer finds that the spec did not foresee goes into the table, as the `develop` standard says.

A light spec has no table. A risk at Medium or High escalates a light change: `engineering-light` stops as `blocked` and names the `engineering` workflow, and the implementer of a light change brings such a risk back as a blocker. See [engineering-light](./workflows.md#engineering-light).
