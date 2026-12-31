import { create } from 'zustand'
import type { GoalAccount, GoalBill, GoalRow } from '../../../shared/goals'
import { useLedgerStore } from './ledger'

/** What the goal form opens with: a blank form or a goal to edit */
export type GoalFormRequest = { mode: 'create' } | { mode: 'edit'; goal: GoalRow }
/** Adding money to a goal, or taking it out */
export type GoalMoneyRequest = { mode: 'add' | 'withdraw'; goal: GoalRow }

type GoalsStore = {
  goals: GoalRow[]
  accounts: GoalAccount[]
  bills: GoalBill[]
  loaded: boolean
  /** Error of the last failed load */
  error: unknown
  load: () => Promise<void>
  /** The dialogs are mounted by App, so Ctrl+K, the page and the detail can all open them */
  form: GoalFormRequest | null
  openForm: (request?: GoalFormRequest) => void
  closeForm: () => void
  detailId: string | null
  openDetail: (id: string) => void
  closeDetail: () => void
  money: GoalMoneyRequest | null
  openMoney: (request: GoalMoneyRequest) => void
  closeMoney: () => void
  /** Reloads the goals and everything that shows them */
  changed: () => Promise<void>
}

// Answers can arrive out of order; only the latest counts
let requestSeq = 0

export const useGoalsStore = create<GoalsStore>()((set, get) => ({
  goals: [],
  accounts: [],
  bills: [],
  loaded: false,
  error: null,
  load: async () => {
    const seq = ++requestSeq
    try {
      const overview = await window.api.listGoals()
      if (seq === requestSeq) set({ ...overview, loaded: true, error: null })
    } catch (error) {
      if (seq === requestSeq) set({ loaded: true, error })
    }
  },
  form: null,
  openForm: (request = { mode: 'create' }) => set({ form: request }),
  closeForm: () => set({ form: null }),
  detailId: null,
  openDetail: id => set({ detailId: id }),
  closeDetail: () => set({ detailId: null }),
  money: null,
  openMoney: request => set({ money: request }),
  closeMoney: () => set({ money: null }),
  changed: async () => {
    await useLedgerStore.getState().changed()
    await get().load()
  },
}))
