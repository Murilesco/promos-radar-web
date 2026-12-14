// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

let papelAtual = 'usuario'
vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 'u1' }, perfil: { id: 'u1', papel: papelAtual }, carregando: false }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => '/x', useSearchParams: () => new URLSearchParams('') }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }))
const chamadas: string[] = []
vi.mock('@/lib/supabase/client', () => ({
  getClient: () => ({
    from: (t: string) => {
      chamadas.push(t)
      const q: Record<string, unknown> = {}
      const r = Promise.resolve({ data: t === 'papeis' ? [{ codigo: 'admin', rotulo: 'Administrador' }] : [{ id: 'u1', email: 'a@exemplo.com', nome: 'Ana', papel: 'admin', ativo: true, created_at: '2026-01-01' }], error: null, count: 1 })
      for (const m of ['select', 'order', 'or', 'eq', 'is', 'gte', 'ilike']) q[m] = () => q
      q.range = () => r
      q.then = (a: never, b: never) => (r as Promise<unknown>).then(a, b)
      return q
    },
    rpc: vi.fn(),
  }),
}))
import { GradeUsuarios } from './usuarios-grade'

const montar = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><GradeUsuarios /></QueryClientProvider>)
afterEach(() => { cleanup(); chamadas.length = 0 })

describe('GradeUsuarios', () => {
  it('quem não é administrador vê aviso e nenhuma consulta é feita', () => {
    papelAtual = 'usuario'
    montar()
    expect(screen.getByText(/só para administradores/)).toBeTruthy()
    expect(chamadas).toHaveLength(0)
  })
  it('administrador vê a lista, sem botão de excluir e com novo desativado', async () => {
    papelAtual = 'admin'
    montar()
    expect(await screen.findByText('a@exemplo.com')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Excluir/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Novo usuário/ })).toHaveProperty('disabled', true)
  })
})
