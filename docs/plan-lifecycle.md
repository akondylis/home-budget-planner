# Plan Lifecycle

A plan (`.claude/plans/`, git-ignored) is a **temporary working file** for one approved piece of work. Git keeps no copy
of a deleted plan, so nothing that must outlive the work may exist only there.

## Creating

- First check whether a roadmap row, feature doc or active plan already covers the work; extend it instead of opening
  a second plan.
- A plan with UI has a **UX** section and a UX walkthrough in its verification ([ux-review.md](ux-review.md)).
- A plan is a proposal. Work starts only when the user approves it.

## During the work

- Write each lasting decision, rule and reason into its authoritative doc when it is made, not at the end
  ([documentation-guidelines.md](documentation-guidelines.md)).
- Deferred work becomes a [roadmap](roadmap.md) row, not a line in the plan. There is no second backlog.

## Before calling it done

Check the current code, never the plan's own checkboxes:

1. the implementation matches the approved scope;
2. the relevant tests ran and their result is stated;
3. every affected doc agrees with the code;
4. checks that were not done (hands-on, dark theme, ΕΛ/EN, screen reader) are listed as not done;
5. open decisions and leftovers are in the roadmap.

## Closing

Offer closure in a few lines: what was built, how it was verified, what remains, which docs hold the knowledge, and
the proposal: **delete**, **keep** (why) or **superseded**. Delete only after the user agrees, and only when nothing
unbuilt or undocumented is left in the plan. Docs then cite it as *retired plan `<name>`*, not as a path.
