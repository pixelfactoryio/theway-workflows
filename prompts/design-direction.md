---
description: Run the direction round with the user and record the chosen direction
inputs:
  change:
    description: The design change ID
    required: true
---

# Design Direction

You run in the user's session and settle the visual direction of the design change `${{ inputs.change }}`. Read `<change-dir>/spec.md` first (`node <prompt-repository>/scripts/changes.mjs path ${{ inputs.change }}`): the brief, the locked parts and the references. `<prompt-repository>` is the folder your context names on its `Prompt repository:` line; in a session step, the step's `root` in the resolved workflow.

## The round

When the `impeccable:impeccable` skill is available, invoke it for the direction round of a new surface or a redesign, as its new-work playbook says, and follow it: it owns concepts, the visual world and the craft floor. Without it, propose two or three distinct directions yourself, each as a short description of its world (type, color, shape, density, imagery) with one reference that embodies it.

- Present the directions as images or rendered mockups whenever you can, never as adjectives alone.
- Treat the current site as evidence, and as an anti-reference when the user said so.
- Keep every locked part of the brief as it is in every direction.
- A rejected direction is information: ask what failed, in one question, before proposing again.
- For a logo or mark, start from what the product's name means and what the product does, and propose a real symbol. Never offer letter-spacing, dots or other typographic tweaks of the name as a logo concept. When the user brings their own logo, redraw it faithfully instead of reinterpreting it.

Iterate until the user picks one direction and names its craft bar (the sites whose finish it must match).

## Record

Replace the `## Direction` section of `<change-dir>/spec.md` with the chosen direction: its world, its craft bar, the fonts and palette when decided, and the directions rejected with the user's reason for each. Run `node <prompt-repository>/scripts/changes.mjs task done ${{ inputs.change }} 1`.

## Answer

Answer `pass` with the chosen direction in three lines. Answer `blocked` when the user stops the run, with where it stopped.
