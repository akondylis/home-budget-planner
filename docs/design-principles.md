# Design & Usability Principles

Every feature has to make the app **clearer, better organised and easier to use**, not only more capable. The app is
used by the parents of one household, usually in short sessions: logging a few expenses in the evening, checking
what is left this month, or paying the bills that are due. Neither is an accountant. Design for the fastest correct
answer to *"how are we doing this month, and what is coming?"*

These principles are binding: every feature plan includes a **UX** section (see [Plan template](ux-review.md#plan-template)), and
every feature doc touched by a change describes its flow from the user's side. Styling mechanics (tokens, contrast,
icons, money display) live in `.claude/rules/frontend.md`; this doc covers *what* the user should experience.
How keys, focus and feedback must behave → [interaction-patterns.md](interaction-patterns.md).

## 0. Best practice first, the user's job always

This applies to **every** UI/UX decision and **every** visual: screens, dialogs, PDFs and printouts, charts, icons,
and the diagrams in `docs/diagrams/`.

- **Follow established UI/UX best practice.** That means platform conventions, Nielsen's heuristics, WCAG AA and
  the `dataviz` skill for charts. When a design breaks a well-known convention, the plan says why.
- **Start from the user's job, not from the data model.** Name the task the parent is doing ("pay this month's
  bills", "see if we can afford X"). Then design the shortest clear path to finish it. Fields, tables and options
  serve that task; they are never the starting point.
- **Clarity beats density.** Each screen or visual answers one question at a glance. Leave whitespace and keep
  a calm layout. Show less, and reveal detail on demand (hover card, expand, drill-down), rather than showing everything.
- **Reduce effort.** Ask on every change: does this save the user a click, a decision, some typing or a lookup? If
  it adds effort, it must add clear value.
- **Current, clear UX.** Use today's best practice and current desktop-app UX patterns, not dated ones: progressive
  disclosure (fold rare options and long sections), forms that read as a sentence, live inline feedback while
  typing, search first, long lists grouped and foldable, and help placed where the question comes up (e.g. "which
  rule catches this text?" right on the Rules page). Never a flat wall of rows. Dialogs fit their content at the
  default window size and never scroll sideways.
- **Diagrams follow the same rules.** One idea per diagram, a clear reading direction, readable labels, no
  crossing lines where they can be avoided, and colours from theme tokens with sufficient contrast.

## 1. Clarity

- **One primary action** per screen or dialog. It is the only solid button (`Button variant="primary"`); everything
  else is secondary or ghost.
- **Labels say what happens**: "Add expense", "Mark as paid", "Pay off loan", not "OK", "Submit", "Go".
- **Say the consequence before an irreversible step** (`ConfirmDialog` with the item's name, the amount and what will
  be lost, e.g. "Delete account Eurobank Visa and its 214 transactions?").
- **Empty states explain the next step** ("No accounts yet — add your first bank account"), never a bare "No data".
- **Disabled controls explain why** (tooltip or hint: "Add an account first", "This month is closed").
- One term per concept across screens and both languages (e.g. Κίνηση / Transaction, Συνδρομή / Subscription,
  Δόση / Instalment).

## 2. Visual hierarchy

- Reading order on every page: **title → context line → primary content → secondary actions**.
  The context line (`MetaLine`: month · account · member) tells the user which slice of money they are looking at.
- Headline numbers first: a page with money answers its question in a `SummaryCard` (the answer largest, two or three
  supporting figures) before any list or chart. Layout and sizes → [design-direction.md](design-direction.md).
- Lists: payee/name first and strongest; category, account and date muted on one line; amounts right-aligned with
  `tabular-nums`.
- Status (paid, due, overdue) uses `StatusBadge` — tone **plus** icon and text, **never colour alone**. Income and
  expense carry a sign or label, not only green/red.
- Anything planned but not yet booked uses the one draft look: `DraftBadge` / `DRAFT_TONE` or `<Money tone="planned">`.
- Secondary information (hints, source notes, IBANs) is visually quieter than the content it supports.

## 3. Flow & speed

- **Smart defaults from what the app already knows**: today's date, the last account used, the usual category for
  this payee, the member who is logged in. The user should confirm, not retype.
- **Fewest clicks on the everyday path** (add expense → see what is left). Every extra dialog on that path needs a
  reason.
- Amount fields accept both `12,50` and `12.50`; the currency symbol is never typed.
- Keyboard: Enter triggers the primary action, Esc closes, focus lands on the first field (the amount, when adding a
  transaction).
- After a create, **show the created item** in its list.

## 4. Feedback

- **Preview before import or bulk change** (bank statement import, recurring rule that will create 12 rows).
- **Inline validation next to the field**; the field hint turns into the error text in the same place. Toasts are for
  outcomes, not for field errors.
- `Banner` above the content it refers to, by meaning: `warning` = something needs action (over budget in a
  category, a bill due tomorrow, an account not reconciled for 60 days), `success` = all set, `info` = system notice,
  `danger` = an action failed (load, save, import, delete). Use `title` + `actions` for a confirm box or a
  follow-up step; never style a notice by hand (no raw `text-red-*` error lines).
- Errors in plain language: main throws a code, the renderer maps it to `error.*` — never show a raw code or stack.

## 5. Consistency

- Build with the shared kit in `components/ui`: `Modal`, `Field`, `Input`, `Segmented`, `Banner`, `Button`,
  `IconButton`, `Badge`, `StatusBadge`, `Money`, `SummaryCard`, `Toolbar`, `List` (`ListCard`, `ListRow`, `RowTitle`, `MetaLine`),
  `PageHeader`, `FilterPopover`, `ConfirmDialog`, `CollapsibleCard`. Extend the kit instead of creating one-off variants.
- Same action, same place: row actions in a ⋮ menu, the primary row action as an icon.
- One control height: buttons, inputs and selects are 36px (`btn-sm` 32px in toolbars). An icon button beside a field
  uses `IconButton size="field"`; inline text actions use `.btn-link`. Data tables use `TableScroller` (fixed layout)
  with `TruncCell` so rows stay one line (48px).
- Long tables pin their header: `TableScroller stickyHead` + `table-head-sticky` (toolbar stays put), or only
  `table-head-sticky` when the screen already scrolls. No `100vh` / `h-screen` content sizes: app zoom breaks them.
- Charts follow the `dataviz` skill: one axis, legend for ≥ 2 series, a table view, colours from tokens.

## 6. Accessibility & languages

- WCAG AA contrast in **light and dark** themes.
- Icon-only controls carry a translated `title` and `aria-label`; inputs have a `<label>`; errors are linked with
  `aria-describedby` / `aria-invalid`.
- Greek text is usually longer than English: check both languages at the default window size; key information
  (names, amounts, status) must never be truncated — truncate metadata first and show the full text on hover.

## Plans and reviews

Plan template, review role, review checklist and the two acceptance verdicts → [ux-review.md](ux-review.md).
