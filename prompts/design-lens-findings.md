# Design Lens Findings

How every design lens proves and reports a finding, in a review and in an audit.

## Provenance

Open the report with one line saying how it was run: the build or URL, the widths and themes rendered, the tools used (headless browser, impeccable and its version, the detector), and anything that could not run. A tool that ran and found nothing is reported with what it scanned, never as "clean".

## Proof

A finding stands only with all three:

1. **Contract:** the rule it breaks: a line of the lens, of `DESIGN.md` or `PRODUCT.md`, of the spec, or a contradiction inside the surface itself (the same element done two ways).
2. **Evidence:** a computed value measured in the rendered page (size, width, contrast, offset), a quoted snippet with file and line, or a screenshot with its width and theme. Findings on hierarchy, density, prominence or fit need rendered evidence: source alone does not prove them.
3. **Correction:** exactly one fix, naming an existing token, component or primitive (ReUI, then shadcn, then the project's own) when one fits. A fix that adds a new value says why no existing one fits.

Repetition across files only makes a candidate. Before reporting a candidate, try to disprove it: render the case, read the code path that renders it, check the design record. Drop what does not survive, and say in one line what you dropped and why.

## Severity

- **P0:** broken: content unreachable, clipped or overlapping text, a control that does not work, data loss, contrast below 3:1 on text.
- **P1:** a rule of the design record or the lens broken on a primary screen, or the same element done two different ways where users see both.
- **P2:** a rule broken on a secondary screen or state.
- **P3:** a nit. Keep P3s few; group them.

## Report

Score the lens 0 to 4 (0 broken, 2 inconsistent, 4 meets the bar), then list the findings, most severe first, each with: severity, title, file and line, contract, evidence, correction, and where it shows (page, width, theme). Name systemic patterns (one cause behind several findings) once, with every place they show. End with what the surface does well, in at most three lines, so the fixes keep it.
