---
description: Write architecture docs for the project in docs/architecture/
---

# Document

## Expected Output

Create project-specific architecture docs in `docs/architecture/` in your repository (the folder your context names on its `Repository:` line):

```
docs/architecture/
├── coding-standards.md     # Project coding conventions
├── source-tree.md          # Repository structure
└── tech-stack.md           # Technology choices
```

## Workflow

> Follow `standards/interaction.md` (exploration and reporting) and the text `theway authority` prints.

### Step 1: Generate Documents from Templates

Run `node <prompt-repository>/scripts/changes.mjs context document` and read every file its `standards` lists: these are the standards. `<prompt-repository>` is the folder your context names on its `Prompt repository:` line; in a session step, the step's `root` in the resolved workflow.

Then, for each template below, read the template file, follow its frontmatter instructions (required_context, agent_role, workflow_steps, quality_standards, best_practices), and create/update the output file in `docs/architecture/` in your repository (overwrite if it already exists).

| Template | Output |
|----------|--------|
| `templates/coding-standards-template.md` | `coding-standards.md` |
| `templates/source-tree-template.md` | `source-tree.md` |
| `templates/tech-stack-template.md` | `tech-stack.md` |

### Step 2: Additional Documentation

Create other documentation as needed:

- System architecture overviews
- Backend design and API contracts
- Frontend architecture and patterns
- Infrastructure and deployment docs
- Technical decision records (ADRs)

## Answer

Answer `pass` with a summary of what was written.
