import { createContext, useContext } from 'react'

export interface FieldState {
  /** Id of the hint or error under the control */
  messageId?: string
  invalid: boolean
}

/** Set by `Field`; null outside one, and inside a dialog opened from a field */
export const FieldContext = createContext<FieldState | null>(null)

/** Links a control to the hint or error of the `Field` around it; what the control was given wins */
export function useFieldAria(own: { 'aria-describedby'?: string; 'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling' } = {}) {
  const field = useContext(FieldContext)
  return {
    'aria-describedby': own['aria-describedby'] ?? field?.messageId,
    'aria-invalid': own['aria-invalid'] ?? (field?.invalid || undefined),
  }
}
