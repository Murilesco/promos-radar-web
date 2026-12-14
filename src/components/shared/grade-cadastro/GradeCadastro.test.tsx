// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ListChecks } from 'lucide-react'
import { coluna } from './coluna'
import { GradeCadastro } from './GradeCadastro'
import type { GradeAcoes, GradeConfig } from './tipos'
import { appConfig } from '../../../../app.config'

// ── Navegação do Next (a grade grava o estado no endereço) ───────────────────
const replace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/cadastros/itens',
  useSearchParams: () => new URLSearchParams(''),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }))

// ── Banco de mentira: aplica .or/.eq/.ilike/.gte/.is/.order/.range em memória ──
type Linha = { id: string; nome: string; status: string; quantidade: number; deleted_at: string | null }
let tabela: Linha[] = []
const consultasFeitas: string[] = []

function construtor(linhas: Linha[]) {
  const passos: ((l: Linha[]) => Linha[])[] = []
  const ordens: { c: keyof Linha; asc: boolean }[] = []
  const q = {
    or(expr: string) {
      const termos = expr.split(',').map((t) => { const [col, op, padrao] = t.split('.'); return { col: col as keyof Linha, op, t: padrao.replace(/\*/g, '').toLowerCase() } })
      const casa = (l: Linha, x: (typeof termos)[number]) => {
        const v = l[x.col]
        if (x.op === 'gte') return Number(v) >= Number(x.t)
        if (x.op === 'lte') return Number(v) <= Number(x.t)
        if (x.op === 'eq') return String(v).toLowerCase() === x.t
        return String(v).toLowerCase().includes(x.t)
      }
      passos.push((ls) => ls.filter((l) => termos.some((x) => casa(l, x))))
      return q
    },
    is(c: string, v: null) { passos.push((ls) => ls.filter((l) => (l as Record<string, unknown>)[c] === v)); return q },
    eq(c: string, v: string) { passos.push((ls) => ls.filter((l) => String((l as Record<string, unknown>)[c]) === v)); return q },
    gte() { return q },
    ilike(c: string, p: string) { const t = p.replace(/%/g, '').toLowerCase(); passos.push((ls) => ls.filter((l) => String((l as Record<string, unknown>)[c]).toLowerCase().includes(t))); return q },
    order(c: string, o: { ascending: boolean }) { ordens.push({ c: c as keyof Linha, asc: o.ascending }); return q },
    range(de: number, ate: number) {
      let r = linhas
      for (const p of passos) r = p(r)
      r = [...r].sort((a, b) => {
        for (const o of ordens) {
          const x = a[o.c], y = b[o.c]
          const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR')
          if (cmp) return o.asc ? cmp : -cmp
        }
        return 0
      })
      consultasFeitas.push(JSON.stringify({ de, ate, ordens }))
      return Promise.resolve({ data: r.slice(de, ate + 1), error: null, count: r.length })
    },
  }
  return q
}
let salvos: { id: string; nome: string; consulta: string }[] = []
const inseridos: unknown[] = []
vi.mock('@/lib/supabase/client', () => ({
  getClient: () => ({
    from: (t: string) => t === 'filtros_salvos'
      ? { select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: salvos, error: null }) }) }), insert: (v: unknown) => { inseridos.push(v); return Promise.resolve({ error: null }) }, delete: () => ({ eq: () => Promise.resolve({ error: null }) }) }
      : { select: () => construtor(tabela) },
  }),
}))

const cfg: GradeConfig<Linha> = {
  entidade: 'itens', titulo: 'Itens', singular: 'item', fonteLeitura: 'itens', select: 'id,nome,status,quantidade',
  idDe: (l) => l.id, nomeDe: (l) => l.nome, buscaCampos: ['nome'], ordemPadrao: { col: 'nome', dir: 'asc' },
  somenteVazios: ['deleted_at'],
  colunas: [
    coluna<Linha>('nome', 'Nome', 200, (l) => l.nome, { ordenarPor: 'nome' }),
    coluna<Linha>('status', 'Status', 100, (l) => l.status, { ordenarPor: 'status' }),
    coluna<Linha>('quantidade', 'Qtd.', 80, (l) => String(l.quantidade), { ordenarPor: 'quantidade', direita: true }),
    coluna<Linha>('oculta', 'Extra', 80, (l) => `x${l.id}`, { oculta: true }),
  ],
  camposAvancados: [
    { id: 'nome', label: 'Nome', campo: 'nome', tipo: 'texto' },
    { id: 'qtd', label: 'Quantidade', campo: 'quantidade', tipo: 'numero' },
  ],
  filtros: [{ id: 'status', label: 'Status', campo: 'status', tipo: 'opcoes', opcoes: [{ value: 'ativo', label: 'Ativo' }, { value: 'inativo', label: 'Inativo' }] }],
}

function montar(acoesExtra: Partial<GradeAcoes<Linha>> = {}) {
  const excluirUm = vi.fn(async (_l: Linha, _extra?: unknown) => {})
  const aplicar = vi.fn(async (_l: Linha, _campo: string, _valor: string) => {})
  const acoes: GradeAcoes<Linha> = {
    novo: { tipo: 'dialogo', render: () => <p>formulário novo</p> },
    editar: { tipo: 'dialogo', pode: () => true, render: (l) => <p>editando {l.nome}</p> },
    detalhes: { render: (l) => <p>detalhe de {l.nome}</p> },
    subitens: [{ id: 'mov', rotulo: 'Movimentações', icone: ListChecks, ver: (l) => <p>lista de {l.nome}</p>, cadastrar: (l) => <p>cadastro para {l.nome}</p> }],
    excluir: { tipo: 'disponivel', pode: (l) => (l.nome === 'Bola' ? 'item protegido' : true), excluirUm },
    lote: { campos: [{ id: 'status', label: 'Status', opcoes: [{ value: 'ativo', label: 'Ativo' }, { value: 'inativo', label: 'Inativo' }] }], aplicar },
    ...acoesExtra,
  }
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={qc}><GradeCadastro config={cfg} acoes={acoes} /></QueryClientProvider>)
  return { excluirUm, aplicar }
}
const nomesNaTabela = () => screen.getAllByRole('row').slice(1).map((r) => within(r).queryAllByRole('cell')[1]?.textContent)

beforeEach(() => {
  localStorage.clear()
  replace.mockClear()
  consultasFeitas.length = 0
  salvos = []
  inseridos.length = 0
  tabela = [
    { id: '1', nome: 'Halter', status: 'ativo', quantidade: 4, deleted_at: null },
    { id: '2', nome: 'Bola', status: 'inativo', quantidade: 10, deleted_at: null },
    { id: '3', nome: 'Corda', status: 'ativo', quantidade: 7, deleted_at: null },
    { id: '4', nome: 'Na lixeira', status: 'ativo', quantidade: 1, deleted_at: '2026-01-01' },
  ]
})
afterEach(cleanup)

describe('GradeCadastro', () => {
  it('lista ordenada pelo padrão, esconde o que está na lixeira e mostra o rodapé', async () => {
    montar()
    await waitFor(() => expect(nomesNaTabela()).toEqual(['Bola', 'Corda', 'Halter']))
    expect(screen.getByText('1 a 3 de 3 registros')).toBeTruthy()
    expect(screen.queryByText('Na lixeira')).toBeNull()
    expect(screen.queryByText('Extra')).toBeNull() // coluna oculta por padrão
  })

  it('busca rápida filtra (com atraso) e volta para a página 1', async () => {
    const u = userEvent.setup()
    montar()
    await screen.findByText('Halter')
    await u.type(screen.getByLabelText('Buscar'), 'cor')
    await waitFor(() => expect(nomesNaTabela()).toEqual(['Corda']))
    expect(screen.getByText('1 a 1 de 1 registro')).toBeTruthy()
  })

  it('clicar no cabeçalho ordena e clicar de novo inverte', async () => {
    const u = userEvent.setup()
    montar()
    await screen.findByText('Halter')
    await u.click(screen.getByRole('button', { name: /Qtd\./ }))
    await waitFor(() => expect(nomesNaTabela()).toEqual(['Halter', 'Corda', 'Bola']))
    await u.click(screen.getByRole('button', { name: /Qtd\./ }))
    await waitFor(() => expect(nomesNaTabela()).toEqual(['Bola', 'Corda', 'Halter']))
  })

  it('filtro por lista e «Limpar filtros»', async () => {
    const u = userEvent.setup()
    montar()
    await screen.findByText('Halter')
    await u.selectOptions(screen.getByLabelText('Status'), 'inativo')
    await waitFor(() => expect(nomesNaTabela()).toEqual(['Bola']))
    await u.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    await waitFor(() => expect(nomesNaTabela()).toHaveLength(3))
  })

  it('pagina: 45 linhas, 20 por página', async () => {
    tabela = Array.from({ length: 45 }, (_, i) => ({ id: String(i), nome: `Item ${String(i).padStart(2, '0')}`, status: 'ativo', quantidade: i, deleted_at: null }))
    const u = userEvent.setup()
    montar()
    await screen.findByText('Item 00')
    expect(screen.getByText('Página 1 de 3')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Anterior' })).toHaveProperty('disabled', true)
    await u.click(screen.getByRole('button', { name: 'Próxima' }))
    await screen.findByText('Item 20')
    expect(screen.getByText('21 a 40 de 45 registros')).toBeTruthy()
    await u.click(screen.getByRole('button', { name: 'Próxima' }))
    await screen.findByText('Item 40')
    expect(screen.getByRole('button', { name: 'Próxima' })).toHaveProperty('disabled', true)
  })

  it('colunas: mostrar uma coluna oculta e lembrar a escolha no navegador', async () => {
    const u = userEvent.setup()
    montar()
    await screen.findByText('Halter')
    await u.click(screen.getByRole('button', { name: /Colunas/ }))
    await u.click(await screen.findByRole('menuitemcheckbox', { name: 'Extra' }))
    await screen.findByText('x1')
    expect(JSON.parse(localStorage.getItem(`${appConfig.slug}-grade-itens-colunas`) ?? '[]')).toContain('oculta')
  })

  it('editar em lote: só aplica nos marcados e só nos que a regra aceita', async () => {
    const u = userEvent.setup()
    const aplicar = vi.fn(async (_l: Linha, _campo: string, _valor: string) => {})
    montar({
      lote: { campos: [{ id: 'status', label: 'Status', opcoes: [{ value: 'ativo', label: 'Ativo' }, { value: 'inativo', label: 'Inativo' }], aceita: (l, v) => (l.status === v ? 'já está assim' : true) }], aplicar },
    })
    await screen.findByText('Halter')
    await u.click(screen.getByRole('checkbox', { name: 'Marcar Bola' }))
    await u.click(screen.getByRole('checkbox', { name: 'Marcar Corda' }))
    await u.click(screen.getByRole('button', { name: 'Editar em lote' }))
    const dialogo = await screen.findByRole('dialog')
    await u.selectOptions(within(dialogo).getByLabelText('Status'), 'ativo') // Bola é inativa → muda; Corda já é ativa → pula
    await u.click(within(dialogo).getByRole('button', { name: 'Aplicar' }))
    await within(dialogo).findByText(/Pulado — já está assim|Pulado/)
    expect(within(dialogo).getAllByText(/Feito|Pulado/)).toHaveLength(2)
    expect(aplicar).toHaveBeenCalledTimes(1)
    expect(aplicar).toHaveBeenCalledWith(expect.objectContaining({ id: '2', nome: 'Bola' }), 'status', 'ativo')
  })

  it('excluir: respeita «pode» (motivo na dica) e roda um a um com resultado', async () => {
    const u = userEvent.setup()
    const { excluirUm } = montar()
    await screen.findByText('Halter')
    const botaoBola = screen.getByRole('button', { name: 'Excluir Bola' })
    expect(botaoBola).toHaveProperty('disabled', true)
    expect(botaoBola.getAttribute('title')).toBe('item protegido')
    await u.click(screen.getByRole('button', { name: 'Excluir Corda' }))
    await u.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Excluir' }))
    await screen.findByText('Feito')
    expect(excluirUm).toHaveBeenCalledTimes(1)
    expect(excluirUm.mock.calls[0][0]).toMatchObject({ id: '3' })
  })

  it('exportar CSV baixa as linhas do filtro atual', async () => {
    const u = userEvent.setup()
    const blobs: Blob[] = []
    URL.createObjectURL = vi.fn((b: Blob | MediaSource) => { blobs.push(b as Blob); return 'blob:x' })
    URL.revokeObjectURL = vi.fn()
    const clique = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    montar()
    await screen.findByText('Halter')
    await u.click(screen.getByRole('button', { name: /Exportar CSV/ }))
    await waitFor(() => expect(clique).toHaveBeenCalled())
    const texto = await blobs[0].text()
    expect(texto).toContain('Nome;Status;Qtd.')
    expect(texto).toContain('Halter;ativo;4')
    expect(texto).not.toContain('Na lixeira')
    clique.mockRestore()
  })

  it('novo e editar abrem o formulário da entidade', async () => {
    const u = userEvent.setup()
    montar()
    await screen.findByText('Halter')
    await u.click(screen.getByRole('button', { name: /Novo item/ }))
    expect(await screen.findByText('formulário novo')).toBeTruthy()
    await u.keyboard('{Escape}')
    await u.click(screen.getByRole('button', { name: 'Editar Halter' }))
    expect(await screen.findByText('editando Halter')).toBeTruthy()
  })

  it('o estado vai para o endereço', async () => {
    const u = userEvent.setup()
    montar()
    await screen.findByText('Halter')
    await u.selectOptions(screen.getByLabelText('Status'), 'ativo')
    await waitFor(() => expect(replace).toHaveBeenLastCalledWith(expect.stringContaining('f_status=ativo'), expect.anything()))
  })
  it('busca avançada: E (todas) e OU (qualquer uma)', async () => {
    const u = userEvent.setup()
    montar()
    await screen.findByText('Halter')
    await u.click(screen.getByRole('button', { name: 'Busca avançada' }))
    const pop = await screen.findByRole('dialog')
    await u.type(within(pop).getByLabelText('Valor 1'), 'o') // nome contém «o»: Halter? não. Bola, Corda
    await u.click(within(pop).getByRole('button', { name: /Condição/ }))
    await u.selectOptions(within(pop).getByLabelText('Campo 2'), 'qtd')
    await u.selectOptions(within(pop).getByLabelText('Operador 2'), 'maiorIgual')
    await u.type(within(pop).getByLabelText('Valor 2'), '8')
    await u.click(within(pop).getByRole('button', { name: 'Aplicar' }))
    await waitFor(() => expect(nomesNaTabela()).toEqual(['Bola'])) // E: contém «o» e qtd ≥ 8
    await u.click(screen.getByRole('button', { name: /Busca avançada/ }))
    await u.selectOptions(within(await screen.findByRole('dialog')).getByLabelText('Modo'), 'ou')
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Aplicar' }))
    await waitFor(() => expect(nomesNaTabela()).toEqual(['Bola', 'Corda'])) // OU: contém «o» ou qtd ≥ 8 (Halter tem 4 e não tem «o»)
    await waitFor(() => expect(replace).toHaveBeenLastCalledWith(expect.stringContaining('av='), expect.anything()))
  })

  it('reordenar colunas por arrastar e lembrar', async () => {
    montar()
    await screen.findByText('Halter')
    const ths = () => screen.getAllByRole('columnheader').map((t) => t.textContent?.trim())
    expect(ths().slice(1, 4)).toEqual(['Nome', 'Status', 'Qtd.'])
    const nome = screen.getAllByRole('columnheader')[1]
    const qtd = screen.getAllByRole('columnheader')[3]
    fireEvent.dragStart(nome)
    fireEvent.dragOver(qtd)
    fireEvent.drop(qtd)
    await waitFor(() => expect(ths().slice(1, 4)).toEqual(['Status', 'Qtd.', 'Nome']))
    expect(JSON.parse(localStorage.getItem(`${appConfig.slug}-grade-itens-colunas`) ?? '[]')).toEqual(['status', 'quantidade', 'nome'])
  })

  it('reordenar por teclado (Alt + seta)', async () => {
    montar()
    await screen.findByText('Halter')
    fireEvent.keyDown(screen.getAllByRole('columnheader')[2], { key: 'ArrowLeft', altKey: true })
    await waitFor(() => expect(screen.getAllByRole('columnheader').slice(1, 3).map((t) => t.textContent?.trim())).toEqual(['Status', 'Nome']))
  })

  it('detalhes e subitem (abas Ver e Cadastrar)', async () => {
    const u = userEvent.setup()
    montar()
    await screen.findByText('Halter')
    await u.click(screen.getByRole('button', { name: 'Detalhes de Halter' }))
    expect(await screen.findByText('detalhe de Halter')).toBeTruthy()
    await u.keyboard('{Escape}')
    await u.click(screen.getByRole('button', { name: 'Movimentações de Halter' }))
    expect(await screen.findByText('lista de Halter')).toBeTruthy()
    await u.click(screen.getByRole('tab', { name: 'Cadastrar' }))
    expect(await screen.findByText('cadastro para Halter')).toBeTruthy()
  })

  it('filtros salvos: aplica um salvo e salva o atual', async () => {
    const u = userEvent.setup()
    salvos = [{ id: 's1', nome: 'Só inativos', consulta: 'f_status=inativo' }]
    montar()
    await screen.findByText('Halter')
    await u.click(screen.getByRole('button', { name: /Filtros salvos/ }))
    await u.click(await screen.findByRole('button', { name: 'Só inativos' }))
    await waitFor(() => expect(nomesNaTabela()).toEqual(['Bola']))
    await u.click(screen.getByRole('button', { name: /Filtros salvos/ }))
    await u.type(await screen.findByLabelText('Nome do filtro'), 'Meu filtro')
    await u.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(inseridos).toEqual([{ entidade: 'itens', nome: 'Meu filtro', consulta: 'f_status=inativo' }]))
  })
})
