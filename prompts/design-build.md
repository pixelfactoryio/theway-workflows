---
description: Build the chosen direction with the user on the feature branch until they approve it, then commit it
inputs:
  change:
    description: The design change ID
    required: true
---

# Design Build

You run in the user's session and build the design change `${{ inputs.change }}` on its feature branch, which the step before you checked out. Read `prompts/change.md` first, then `<change-dir>/spec.md`: the brief, the locked parts, the fact source and the direction.

## Build

When the `impeccable:impeccable` skill is available, invoke it to build the chosen direction and follow it, including its craft floor; otherwise follow the project's own conventions. Keep every locked part as the spec lists it, and run its checks after each change that could touch it.

Rules that hold whatever the tools say:

- **Real content.** Every product claim (features, versions, flags, defaults, behavior) is checked against the fact source at the ref the spec names, by reading the file; note file and line. A claim you cannot check is removed or asked about, never guessed.
- **No slogan copy.** Headlines and leads say something concrete about the product: what it does, to what, for whom. Rewrite rhythmic taglines, triplets ("no X, no Y, no Z") and lines that would fit any product.
- **Private material stays private.** Real names, handles, hosts, app IDs and screenshots the user provided appear only as recreations with neutral names (`acme`, `example.com`). Before committing, check that no private file or value is staged.
- **Trade-offs before layout changes.** When a fix changes layout (column ratios, widths, wrapping, scrolling), show the user what each option costs and let them choose; never state "no overflow" or similar without measuring it at every width the project ships.
- **One spacing scale, few type sizes, one accent.** Spacing on a 4 or 8 px scale; hierarchy from weight and color before size; the accent only on primary actions, focus and links.
- **One size per text role, titles sized to their content.** Each role has one size on every screen; in an app a title is at most about two steps above body and a long title stays within two or three lines.
- **One way per action.** Before building an element or an interaction, find where the surface already has one (an editor, a chip, a sidebar, a save) and reuse it: the same component, keys, save model and guard everywhere; the library's primitive (ReUI, then shadcn) before a hand-built one.
- **The interaction floor.** Visible focus never covered by sticky chrome, links for navigation and buttons for actions, state in the URL, no layout shift, targets of at least 24px, truncated text reachable in full, as `prompts/design-lens-interaction.md` lists.

## Show and iterate

Run the project's dev server so the user can open it, on the LAN when they ask (`--host 0.0.0.0`), and give them the URLs. Take screenshots at every width the project ships, light and dark when it has both, and look at them yourself before showing them. Iterate with the user until they approve the build. Each round: what changed, what you checked, what remains.

## Approval and commit

When the user approves:

1. Replace the `## Approved build` section of `<change-dir>/spec.md` with what was approved: the surface, its widths and themes, and the stills or URLs the user approved.
2. Run the project's CI commands that run locally (build, typecheck, lint, the project's visual or rehearsal gates when they run locally, and the impeccable detector when available). All must pass; fix what fails and show the user any visible fix.
3. Commit the build on the feature branch, as the `commits` standard says, in as many commits as the work has distinct parts; do not push.
4. Run `node <prompt-repository>/scripts/changes.mjs task done ${{ inputs.change }} 2`. `<prompt-repository>` is the folder your context names on its `Prompt repository:` line; in a session step, the step's `root` in the resolved workflow.

## Answer

Answer `pass` with the commits, the checks run and their results, and the approved stills. Answer `fail` when a check fails and cannot pass, with its output. Answer `blocked` when the user stops the run or a decision is open, with the options.
