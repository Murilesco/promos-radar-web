import { DsPageHeader } from '@/components/ds/layout/ds-page-header'
import { Curadoria } from '@/components/promos/Curadoria'

export const metadata = { title: 'Curadoria' }

/** Ligação de anúncios a produtos do catálogo. Quem não tem o módulo «curadoria» recebe 403 das rotas. */
export default function PaginaCuradoria() {
  return (
    <>
      <DsPageHeader title="Curadoria de anúncios" subtitle="Busque anúncios, ligue cada um ao produto certo do catálogo e corrija os produtos." />
      <Curadoria />
    </>
  )
}
