import { ipcMain } from 'electron'
import { addGoalEntry, createGoal, getGoal, listGoals, removeGoalEntry, setGoalArchived, updateGoal } from '../services/goals'

export function registerGoalHandlers(): void {
  ipcMain.handle('goal:list', () => listGoals())

  /** Throws: 'INVALID_INPUT', 'GOAL_NOT_FOUND' */
  ipcMain.handle('goal:get', (_e, id: unknown) => getGoal(id))

  /** Throws: 'INVALID_INPUT', 'ACCOUNT_NOT_FOUND', 'GOAL_ACCOUNT_KIND', 'RULE_NOT_FOUND', 'GOAL_BILL_NOT_ALLOWED' */
  ipcMain.handle('goal:create', (_e, input: unknown) => createGoal(input))

  /** Throws: as goal:create, plus 'GOAL_NOT_FOUND' */
  ipcMain.handle('goal:update', (_e, id: unknown, input: unknown) => updateGoal(id, input))

  /** Throws: 'INVALID_INPUT', 'GOAL_NOT_FOUND' */
  ipcMain.handle('goal:setArchived', (_e, id: unknown, archived: unknown) => setGoalArchived(id, archived))

  /** Throws: 'INVALID_INPUT', 'INVALID_AMOUNT', 'INVALID_DATE', 'GOAL_NOT_FOUND', 'GOAL_NOT_ENOUGH', 'GOAL_BILL_DONE', 'MEMBER_NOT_FOUND' */
  ipcMain.handle('goal:addEntry', (_e, input: unknown) => addGoalEntry(input))

  /** Throws: 'INVALID_INPUT', 'GOAL_NOT_FOUND', 'GOAL_NOT_ENOUGH' */
  ipcMain.handle('goal:removeEntry', (_e, id: unknown) => removeGoalEntry(id))
}
