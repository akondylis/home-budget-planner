# Testing Strategy

## Principle

**All main-process and shared logic requires tests**: services, IPC validation, pure calculations and database
queries. Renderer code needs tests for shared UI primitives and critical flows.

## Test Scope by Layer

### 1. Shared pure logic (`src/shared/*.ts`)
- **What**: money parsing/formatting, balance and budget maths, recurrence dates, projections
- **How**: plain unit tests, no mocks. This is where most money correctness lives, so it gets the most cases
- **Example**: `src/shared/money.test.ts`

### 2. Services (`src/main/services/*.ts`)
- **What**: validation, error codes, transfers staying balanced, archive rules
- **How**: integration tests against a real throw-away SQLite file (migrations applied), not a mocked Prisma:
  `vi.mock('../db/prisma', async () => (await import('./test-db')).createTestDb())` and `resetTestDb()` in
  `beforeEach` (`src/main/__tests__/test-db.ts`; example: `ledger-services.test.ts`)
  ```ts
  describe('transactions', () => {
    it('should create two linked rows when the transaction is a transfer', async () => { })
    it('should throw INVALID_AMOUNT when the amount is zero', async () => {
      await expect(createTransaction({ ...base, amountCents: 0 })).rejects.toThrow('INVALID_AMOUNT')
    })
  })
  ```

### 2b. Statement import (`src/main/services/import/`)
- **What**: decoding, CSV, header search, amounts and dates, fingerprints, duplicate and transfer rules, balance
  check, subscription hints
- **How**: the steps are pure (bytes or parsed rows in, rows out) and tested without a database
  (`import-engine.test.ts`, `reconcile.test.ts`, `subscription-detect.test.ts`); the scenarios that need the
  database (overlapping files, double click, undo, Link) live in `src/main/__tests__/statement-import.test.ts`.
  Sample statements are written inline in the test, never real bank files

### 3. IPC handlers (`src/main/ipc/*.ts`)
- **What**: the handler calls the right service with the right arguments
- **How**: mock the service module; handlers have no logic of their own

### 4. Renderer
- **UI kit**: `renderToStaticMarkup` snapshots of classes, aria attributes and labels (`components/ui/ui.test.tsx`)
- **Stores and `lib/`**: unit tests for state transitions and helpers

### 5. Guard tests (`src/main/__tests__/guards/`)
Rules checked on the source code itself, so a slip fails `npm test`:

| Test | Fails when |
|---|---|
| `i18n` | a key is missing in one language, a literal `t('…')` key does not exist, or a thrown code has no `error.*` text |
| `ipc-channels` | a channel lacks its handler or preload method, is registered twice or is not `domain:action` |
| `ui-kit` | a native `<select>` outside `Field.tsx`, a hex colour class, `toLocaleDateString()` / `toLocaleTimeString()` |
| `fast-refresh-exports` | a `.tsx` newly exports a hook, helper or constant (older ones are in `KNOWN`, which only shrinks) |
| `unsaved-changes` | a listed form closes without the close guard (`hooks/useCloseGuard.ts`) |

A real exception goes in the test's list with its reason.

## Coverage Requirements

| Tier | Scope | Target |
|------|-------|--------|
| **Tier 1** (Critical) | Money maths, balances, transfers, budget vs actual, recurring due dates | >90% |
| **Tier 2** (Important) | Projections, debt schedules, imports, notifications | >80% |
| **Tier 3** (Nice-to-have) | Settings, UI helpers | >60% |

Tier 1 must include happy path, error cases and edge cases (zero, negative, rounding, month ends, leap years).

## Best Practices

1. **Naming**: `should <expected behavior> when <condition>`
2. **Error testing**: assert the code — `rejects.toThrow('ERROR_CODE')`
3. **Dates**: pass "today" in as an argument; never depend on the real clock
4. **Isolation**: each service test gets a fresh database
5. **Bug fixes**: each gets a regression test that fails without the fix, or the report says why one is not possible

## Reporting a check

- Say what was **automated** (command and result) and what was **hands-on** (what was driven, in which theme and
  language). Reading the code never replaces a check that could run.
- A check that could not run is **Unverified**, never skipped silently. Failures that already exist on HEAD are listed apart.
- Drive the app only on a throw-away profile (`--user-data-dir=<temp folder>`), never on the household's database.

## Commands

`npm test` runs Vitest on Electron's own Node (`scripts/vitest-electron.mjs`): better-sqlite3 is built for
Electron's ABI, so plain `npx vitest` can't open a database.

```bash
npm test                      # Run all tests
npm run test:coverage         # Coverage report
npm test -- money             # Single file
npm run test:ui               # Watch mode with the Vitest UI
```
