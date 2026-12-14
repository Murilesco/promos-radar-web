import type { ReactNode } from 'react'
import { appConfig } from '../../../app.config'
import { Cabecalho } from '@/components/layout/Cabecalho'

/** Layout das páginas abertas (sem login): catálogo e página de produto. */
export default function PublicoLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--ds-bg)] text-[var(--ds-text)]">
      <Cabecalho nome={appConfig.nome} />
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  )
}
