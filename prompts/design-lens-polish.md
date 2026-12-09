# Design Lens: Polish

Check the surface against eight rules that separate a finished product from generic generated UI. In a review, check the diff; in an audit, the whole surface. Each rule that fails is a finding with a concrete fix (the value to change, the element to remove). Report as `prompts/design-lens-findings.md` says.

1. **One focal point.** The page's single purpose is the most obvious thing on it: one primary button; badges, stat bars and duplicate calls to action do not compete with it.
2. **Spacing on a scale.** Every padding, margin and gap is a multiple of 4 or 8 px (a 2px hairline step inside controls may be the documented exception). Related items sit closer than the groups they form. Report each off-scale value with its file and line.
3. **Hierarchy through weight and color.** Titles are heavier and darker rather than ever bigger; secondary text is a softer gray; one or two families; few sizes per component (near-identical sizes such as 12, 12.5 and 13.5px in one panel are a finding); headings slightly tightened; body measure about 60 to 75 characters (measure it at the widest width).
   - **One size per role.** Each text role (page title, document title, section heading, body, label, data, mono) has one computed size and line height on every screen; measure them and report each role that differs between screens.
   - **A fixed scale.** Steps from the design record's scale, a ratio of about 1.125 to 1.2 in a dense app; no size off the scale.
   - **Titles sized to their content.** In an app, a page or document title is at most about two steps above body text. A title that can be long (a sentence from user content) is set with balanced wrapping and stays within two or three lines at every width, with the full text reachable; measure the longest real title the data has.
   - **Numbers** in tables, counts and times use tabular figures; headings wrap balanced.
4. **Restrained color.** Neutrals tinted toward the brand; one accent, used on primary actions, focus and links (status colors in illustrations are fine); no decorative gradients.
5. **Real content.** No placeholder names, lorem ipsum or suspiciously round numbers; illustrative data is specific and consistent across the page.
6. **Consistent details.** One radius system, 1px subtle borders, soft layered shadows, one icon size and stroke, shared edges.
7. **No generated-UI tells.** Small all-caps or tracked labels above headings, meta strings joined by `·`, monospace used as a technical costume for non-code text, a colored bar on one side of a rounded box, cards nested in cards, `→` appended to links, numbering on things that are not a sequence, one radius and soft shadow on every block, borders and dividers that encode nothing. Each is a finding unless the design record calls for it.
8. **Motion tied to the action.** Short (about 150 to 250ms) ease-out transitions from the element acted on; nothing animates for its own sake; `prefers-reduced-motion` is respected.

Measure rather than guess: read the CSS values, and measure widths, line lengths and overflow in a headless browser at each width the project ships.
