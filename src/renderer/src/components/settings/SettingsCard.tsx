import type { ReactNode } from 'react'
import { ListCard } from '../ui'

/** One Settings section: its title and its fields */
export function SettingsCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <ListCard className="p-6">
      <h2 className="mb-4 section-title">{title}</h2>
      <div className="space-y-5">{children}</div>
    </ListCard>
  )
}
