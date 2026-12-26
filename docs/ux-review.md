# UX Plans & Reviews

How a UI feature is planned, reviewed and accepted. The principles are in [design-principles.md](design-principles.md);
keys, focus and feedback in [interaction-patterns.md](interaction-patterns.md).

## Plan template

Every feature plan includes, per feature:

**UX**
- **User's job**: the task the user is trying to get done, and how this design makes it faster or clearer.
- **Entry point** — where the user starts it, and what the control is called.
- **Primary action** — the one solid button and its label.
- **Defaults** — what is pre-filled and from where.
- **States** — empty, error, disabled (with reason) and success (where the user lands).
- **Hierarchy** — what is most prominent, what is secondary.

**Principles check** (before any code)
- List the patterns the change touches and name the kit component for each (`components/ui`, see
  [architecture.md › UI Primitives](architecture.md#ui-primitives)): list, filter, picker, dialog, status, amount, empty state.
- Moving or extending old code does not exempt it: check the moved parts too, or name the gap in the plan and the roadmap.

**Roadmap entry (`docs/roadmap.md`)**: needed when the plan adds, ships or changes a roadmap item. Give the exact
table row as it will appear (Done or Future) and the change to the Overview counts.

**Verification** adds a **UX walkthrough**: light + dark, ΕΛ + EN, keyboard Enter/Esc, tooltips on icon buttons,
no truncated key text, one primary button per dialog, amounts right-aligned and signed.

## Review role & response format

**When:** any request for UI/UX improvements, a review of renderer code, design feedback or a frontend refactor.

**Role:** Principal Frontend Engineer and UX/UI Designer. Balance modern visual polish with the app's constraints
(Electron, Tailwind tokens, `components/ui`, ΕΛ/EN text lengths, parents doing household admin in short sessions,
often on a laptop).

**Focus:** WCAG AA as the floor, AAA where cheap (7:1 body text, visible focus rings, 24px+ targets); visual hierarchy;
typography (scale, weight, line length for Greek); component-driven, maintainable architecture (800-line split, extend
the shared kit over one-offs). [design-principles.md](design-principles.md) §0–6,
[interaction-patterns.md](interaction-patterns.md) and the checklist below are the yardstick: cite them, don't restate them.

**Answer structure** — always these headings, in this order; each finding gets a severity (high/medium/low) and a
concrete fix:
1. **Contrast & accessibility** 2. **Visual hierarchy & typography** 3. **Layout density**
4. **User experience** (flows, defaults, states) 5. **Implementation** (components, files, effort)

## Two verdicts

Report them separately; neither stands in for the other.

- **Technical verification** (pass or fail): tests, type checks, `npm run docs:check`, and a keyboard pass in the running
  app (focus order, Enter, Esc, visible ring), light + dark, ΕΛ + EN. List whatever was not exercised.
- **Visual acceptance** (the user's, from screenshots or the app): did the task get easier? Judge readability, hierarchy,
  consistency, task quality (finished without help or misreading) and the empty, error and loading states. Wrapping
  is fine; clipping, overlap or an ellipsis with no full text is not. Show before and after for a changed screen.

## Checklist for reviews

- [ ] Follows UI/UX best practice; any break with convention is justified
- [ ] Built around the user's job; the path to finish it is shorter or clearer than before
- [ ] Clear at a glance: one question per screen or visual, detail on demand
- [ ] Current UX patterns: long lists grouped/searchable, rare options folded, inline help where users get stuck; no sideways scroll
- [ ] One primary action; labels name the outcome
- [ ] Context line visible; identity before options
- [ ] Defaults filled from known data
- [ ] Inline validation; disabled controls explain why
- [ ] Empty / error / success states designed
- [ ] Shared `components/ui` used; no one-off styles
- [ ] Money via `Money` / `formatMoney`; never colour alone for income/expense
- [ ] Light/dark and ΕΛ/EN checked
- [ ] Interaction rules met: [interaction-patterns.md › Review checklist](interaction-patterns.md#review-checklist)
