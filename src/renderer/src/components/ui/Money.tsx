import { formatMoney } from '../../../../shared/money'
import { cx } from './cx'

export type MoneyTone = 'auto' | 'planned'

export interface MoneyProps {
  /** Integer cents */
  cents: number
  currency?: string
  /** 'auto': money in is green, money out stays plain (red is kept for going over). 'planned': the draft pill */
  tone?: MoneyTone
  /** Shows + on positive amounts (cash-flow columns) */
  signed?: boolean
  className?: string
}

/** An amount in the app's money format, as plain tabular text; use `signed` with `auto`, so colour never stands alone */
export function Money({ cents, currency, tone, signed = false, className }: MoneyProps) {
  const text = formatMoney(cents, { currency, sign: signed ? 'exceptZero' : 'auto' })
  if (tone === 'planned') return <span className={cx('amount-badge amount-planned', className)}>{text}</span>
  return <span className={cx('money', tone === 'auto' && cents > 0 && 'text-success-fg', className)}>{text}</span>
}
