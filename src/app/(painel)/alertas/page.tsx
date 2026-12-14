import { Suspense } from 'react'
import { DsPageHeader } from '@/components/ds/layout/ds-page-header'
import { MeusAlertas } from '@/components/promos/MeusAlertas'

export const metadata = { title: 'Meus alertas' }

export default function PaginaAlertas() {
  return (
    <>
      <DsPageHeader title="Meus alertas" subtitle="Receba um e-mail quando aparecer oferta do que você procura." />
      <Suspense>
        <MeusAlertas />
      </Suspense>
    </>
  )
}
