# Design Lens: Finish

Check whether the surface meets the direction and craft bar the spec records (`## Direction`, or the project's `DESIGN.md` and `PRODUCT.md` for an audit). In a review, check the diff; in an audit, the whole surface. Report as `prompts/design-lens-findings.md` says.

When the `impeccable:impeccable` skill is available, run its `critique` command (scored against the ten heuristics, out of 40) and its `audit` command (out of 20) read-only on the surface, use its `shot` command for the screenshots when it has one, and use their findings and scores; say whether it ran full or degraded. Run the design review before reading the detector's output, so the detector does not anchor it. Otherwise, judge it yourself:

- **First viewport:** the one action the brief names is the most obvious thing; one primary action, the rest demoted.
- **The direction holds:** fonts, palette, shapes and density match the recorded direction everywhere, with no leftover of the previous look.
- **Craft against the bar:** alignment to shared edges, consistent radii (nested radius = outer minus padding), 1px subtle borders, soft layered shadows, icons of one size and stroke aligned with their text.
- **Every width and theme the project ships:** render the surface (a headless browser at each width, light and dark when it has both) and look at the screenshots; report what breaks: clipping, overflow, cramped columns, orphaned lines, contrast.
- **Every state:** each page and list empty, with one item, with the longest real content and with many items; loading and error states where the surface has them.
- **Locked parts are intact:** their checks pass.

Each finding names the width and theme where it shows and the screenshot or measurement that proves it.
