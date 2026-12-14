import { DsPageHeader } from '@/components/ds/layout/ds-page-header'
import { ListaProdutos } from '@/components/promos/ListaProdutos'

/** Página inicial: catálogo com o menor preço de cada produto entre as lojas acompanhadas. */
export default function PaginaInicial() {
  return (
    <>
      <DsPageHeader title="Encontre o menor preço" subtitle="Pesquise um produto e compare as ofertas de várias lojas." />
      <ListaProdutos />
    </>
  )
}
