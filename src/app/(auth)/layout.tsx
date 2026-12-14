import type { ReactNode } from 'react'
import { appConfig } from '../../../app.config'

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--ds-bg)] px-4 py-10 text-[var(--ds-text)]">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">{appConfig.nome}</h1>
      <div className="w-full max-w-sm rounded-xl border border-[var(--ds-border)] bg-[var(--ds-surface)] p-6 shadow-ds-card">{children}</div>
    </div>
  )
}
