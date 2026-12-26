# Interaction Patterns

How keys, focus and feedback must behave, so no feature ships with a dead end.
[design-principles.md](design-principles.md) says *what* the user should experience; this doc says *how the controls
act*. Check the relevant items in every plan's UX walkthrough and every review ([ux-review.md](ux-review.md)).

Grouping, layout, sizes and words: [design-direction.md](design-direction.md).

## 1. Search-then-pick lists

A box with a list of results below it (category, payee, bank, filter): `SelectMenu searchable`, `MultiSelectDropdown`.

- Focus stays in the search box; ↓ / ↑ move the highlight and skip headings and disabled options.
- Enter picks the highlighted option. In a multi-select it toggles it and the list stays open.
- Esc closes the list only and returns focus to its trigger, also inside a dialog. A second Esc is the dialog's.
- The highlighted row has a clear background and scrolls into view inside the list, never the page.
- No match shows a sentence, never a blank box; where it helps, the last row offers to create what was typed.
- Anything that floats goes through `Popover`, so a scrolling table or dialog never clips it.

## 2. Keyboard reach

- Every mouse action has a key path: row menus (⋮), right click, hover cards, reordering (move up / move down).
- Tab order follows the reading order. `Modal` moves focus in on open, keeps it inside, and returns it on close.
- Enter runs the one primary action; Esc closes the innermost layer first (popover, then dialog).
- A group of choices is one Tab stop and the arrow keys (Home, End) move inside it: `Segmented`, built on
  `components/ui/roving.ts`. Disabled options are skipped.

## 3. Focus you can see

- Every focusable control shows its ring in light and dark; inside scrolling areas use an inset outline.
- Never remove an outline without a replacement.
- Focus goes to what the user needs next: the first field of a dialog, the list after a pick.
- `<html lang>` follows the app language so a screen reader pronounces it right (set in `i18n/index.ts`).

## 4. Feedback while the app works

- Work that takes longer than about 300 ms shows progress: `Button loading`, or a `Spinner` where the content will be.
- Double submit is impossible: `loading` disables the button; a busy dialog sets `closeDisabled`.
- Success is visible where the user is: the new row in its list, the changed total, or a banner with the next step.
- **Errors keep what the user typed.** The form stays as it was, the error is next to its field or in a
  `Banner tone="danger"`, and the primary button works again.

## 5. Forms and fields

- The hint turns into the error in the same place, so the layout does not jump. `Field` links it to its
  control (`aria-describedby`, `aria-invalid`); do not wire it by hand.
- Defaults come from known data (today, last account, this payee's category); the user confirms, not retypes.
- Paste works: an amount, IBAN or date with spaces or separators is cleaned, not refused.
- Closing a form with unsaved changes (Esc, ×, Cancel) asks first: `useFormChanged` + `useCloseGuard`. An unchanged
  form and a saved one close at once; focus returns to the field when the user keeps editing. In use: account, bank,
  parent, category group, merchant rule, bill, debt and transaction forms, and the import wizard. A new form joins the
  list in `guards/unsaved-changes.test.ts`. One-field confirm dialogs do not need it.

## 6. Destructive and bulk actions

- The confirm box says what will be lost, with names, amounts and counts; its button names the action ("Delete
  account"), never "OK".
- Where the data can be restored, offer **Undo** or **Restore** (imports, archive) instead of a scarier confirm.
- A bulk change shows its count before it runs. Bulk actions appear only when rows are selected.

## 7. Lists and tables

- Sort, filter, search and page survive a visit to a detail and back.
- Filters the user set show as pills with a one-click clear (`ActiveFilterPills`).
- After an action on a row the user keeps their scroll position and selection.
- Rows do not reflow on hover; what appears on hover also appears on focus.

## 8. Selection, warnings and codes

- **One look, one meaning.** `Segmented` switches the view or mode of the same data (Month · Year). Chips and pills
  filter it.
- **A warning offers its next step** in place ("Over budget in Groceries" → **Open budget**).
- **A code has a legend.** Colour dots, icons and chart colours are explained by text in the element or nearby;
  colour never carries the meaning alone.
- **Truncated text shows its full form** on hover and focus; amounts are never truncated.

## 9. Motion

- Honour `prefers-reduced-motion`: no decorative animation; only a progress indicator may move.

## Review checklist

- [ ] Lists: arrows move, Enter picks, Esc closes the list only, focus returns
- [ ] Every mouse action has a key path; no focus trap; the innermost layer closes first
- [ ] Focus ring visible in light and dark, not clipped by a scroll container
- [ ] Waits show progress; no double submit; no-match and empty states are written
- [ ] Errors keep the user's input; closing a changed form asks first
- [ ] Destructive actions say what is lost; Undo or Restore where possible
- [ ] Filters, sort and scroll survive a return visit
- [ ] Codes have a legend; truncated text shows its full form; a warning offers its next step
- [ ] Reduced motion honoured
