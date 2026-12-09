# Design Lens: Copy

Check every visible text of the surface: headings, leads, body, buttons, captions, alt and aria labels, the page title and meta description, and the data shown in illustrations and examples. In a review, check the diff; in an audit, the whole surface. Report as `prompts/design-lens-findings.md` says.

## Facts

Every product claim (what it does, how, versions, flags, defaults, limits, states, file formats, examples presented as real) is checked against the fact source the spec names, at its ref, by reading the files. Each finding quotes the page's text and the source's file and line that contradicts it, or says that no source supports it. An example presented as having "the same shape as a real one" must validate against the product's schema or fixtures when the product ships them: run the product's own validator or contract test when it has one.

## Slogan slop

A line is slop when it would fit any product, or carries rhythm instead of information. Report, with a concrete rewrite that states what the product does, to what, for whom:

- taglines in triplets or "no X, no Y, no Z" form;
- "X, Y-ed" two-beat titles that do not say what happens ("CI builds, a label asks");
- lines like "built on what you already run", "everything runs in tools you already operate", "the future of …", "seamless", "effortless", "powerful";
- headings that repeat what the section's lead already says.

## Consistency and privacy

- The same thing has one name everywhere (product, features, states), and an action keeps its verb from button to confirmation and toast.
- One heading case across the surface (sentence case in an app, unless the design record says otherwise); `…` on loading states and on menu items that ask for more input; no "just", "simple", "easy"; link text names its destination.
- Illustrative names, numbers and dates agree across the page (the same pull request number, branch or author in the example file, the illustration and the copy).
- No real person's name, handle, host, app ID or private screenshot from the user's material appears; recreations use neutral names.
