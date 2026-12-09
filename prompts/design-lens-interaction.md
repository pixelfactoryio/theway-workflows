# Design Lens: Interaction

Check how the surface behaves under the hand and the keyboard, and that the same action works the same way everywhere. In a review, check the diff and every screen it touches; in an audit, the whole surface. Report as `prompts/design-lens-findings.md` says.

Drive the built surface in a headless browser: tab through every page, open every menu, dialog, sheet and panel, edit and cancel, collapse and expand, resize the window.

## One way per action

- **Inventory first.** List every place that does the same kind of action: every place that edits text or Markdown (documents, descriptions, notes, task text, prompts, YAML), every place that renames, adds, deletes, filters or selects. Give the list in the report, with file and line for each.
- **Same action, same pattern.** Within one kind, every place uses the same component, the same surface (inline, panel, sheet or dialog), the same save model (autosave, or explicit save), the same keys (Enter or ⌘/Ctrl+Enter saves, Esc cancels or leaves) and the same unsaved-changes guard (warn on leave only when something changed). Each place that differs is a P1 finding; the correction names the one pattern to keep, the one the most-used place already has unless the design record says otherwise.
- **Destructive actions** have a confirm step or an Undo, and the verb stays the same from the button to its confirmation and toast.

## Keyboard and focus

- Every interactive element is reachable by Tab, in reading order, and shows a visible focus ring (3:1 against its background); no `outline-none` without a replacement.
- No sticky bar, header, sidebar or panel covers the focused element.
- Dialogs and sheets trap focus, close on Esc and return focus to the element that opened them.
- Navigation is a link (`<a>`, so ⌘-click opens a tab); an action is a `<button>`; no clickable `div`. Icon-only buttons have an accessible name.

## State and stability

- Tabs, filters, the selected item and open panels are in the URL; Back and Forward restore them and the scroll position.
- No layout shift: loading states have the final layout's size, hover and pressed states keep the element's bounds, counts and times use tabular figures, and no stored preference flashes after load.
- **Navigation chrome:** collapsing or expanding the sidebar or a panel leaves no empty band between it and the content, does not reflow content frame by frame, keeps each item's accessible name and the active state, and is remembered across reloads. A sidebar or panel the user can resize is resized by dragging its edge, with no grip shown at rest (a line on hover and while dragged, a resize cursor), a click on that edge collapses or expands it, the separator also resizes with the arrow keys, and its width is remembered within a minimum and maximum. Measure each at every width.

## Reach and fit

- Click targets are at least 24 by 24px, also in dense rows; no part of a row or label looks clickable without being so.
- Text cut with an ellipsis is never the only way to read it: the full text is reachable by hover and by keyboard (title, tooltip, or the item's page). Flex children holding text have `min-w-0`; IDs, paths and URLs wrap anywhere rather than overflow.
- Menus, popovers and tooltips are never cut off by a scrolling or `overflow` ancestor.
- Every list and page is tried empty, with one item, with long text (200 characters) and with many items, and stays usable in each.
