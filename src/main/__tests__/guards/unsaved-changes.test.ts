// A form people type into asks before it closes with changes (docs/interaction-patterns.md §5).
import { describe, expect, it } from 'vitest'
import { sources } from './sources'

const FORMS = [
  'accounts/AccountForm', 'banks/BankForm', 'categories/GroupForm', 'categories/RuleForm', 'debts/DebtForm', 'goals/GoalForm',
  'import/ImportWizard', 'members/MemberForm', 'recurring/BillForm', 'transactions/TransactionForm',
]

describe('Unsaved changes', () => {
  const files = sources('renderer')
  it.each(FORMS)('should send Escape, × and Cancel of %s through the close guard', form => {
    const text = files.find(f => f.path.endsWith(`components/${form}.tsx`))!.text
    expect(text).toContain('useCloseGuard(')
    expect(text).not.toMatch(/(onClose|onClick)=\{onClose\}/)
    expect(text.match(/overlay=\{guard\.dialog\}/g)?.length).toBe(text.match(/<Modal\b/g)?.length)
  })
})
