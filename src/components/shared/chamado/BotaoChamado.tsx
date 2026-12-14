'use client'

/**
 * Botão de chamado: fica fixo no canto de toda página do painel. Abre uma janela (tipo + texto) e grava
 * em `chamados` com o token da pessoa (a RLS garante que o chamado nasce em nome dela). A página, o tamanho
 * da tela, o navegador e a versão vão junto, sozinhos (src/lib/chamados.ts). Guia: docs/guias/chamados.md
 */
import { useState, type FormEvent } from 'react'
import { usePathname } from 'next/navigation'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { LifeBuoy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { DsAlert } from '@/components/ds'
import { GRADE_KEYS } from '@/hooks/use-grade-cadastro'
import { getClient } from '@/lib/supabase/client'
import { LIMITE_DESCRICAO, TIPOS_CHAMADO, montarContexto, validarDescricao, type TipoChamado } from '@/lib/chamados'

export function BotaoChamado() {
  const pathname = usePathname()
  const qc = useQueryClient()
  const [aberto, setAberto] = useState(false)
  const [tipo, setTipo] = useState<TipoChamado>('problema')
  const [descricao, setDescricao] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  function mudar(abrir: boolean) {
    if (enviando) return
    setAberto(abrir)
    if (abrir) setErro('')
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    const invalida = validarDescricao(descricao)
    if (invalida) return setErro(invalida)
    setEnviando(true)
    // O endereço vem do navegador (com a busca), não do usePathname, para o chamado mostrar os filtros em uso.
    const { pagina, contexto } = montarContexto({
      caminho: window.location.pathname + window.location.search,
      largura: window.innerWidth,
      altura: window.innerHeight,
      navegador: navigator.userAgent,
      versao: process.env.NEXT_PUBLIC_VERSAO,
    })
    const { error } = await getClient().from('chamados').insert({ tipo, descricao: descricao.trim(), pagina, contexto })
    setEnviando(false)
    if (error) return setErro('Não foi possível enviar o chamado. Tente de novo em instantes.')
    toast.success('Chamado enviado. Você acompanha a resposta em «Chamados».')
    setDescricao('')
    setTipo('problema')
    setAberto(false)
    await qc.invalidateQueries({ queryKey: GRADE_KEYS.entidade('chamados') })
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => mudar(true)}
        aria-label="Abrir um chamado sobre esta página"
        className="fixed bottom-4 right-4 z-40 gap-1.5 rounded-full border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text-2)] shadow-md hover:bg-[var(--ds-surface-2)] hover:text-[var(--ds-text)]"
      >
        <LifeBuoy className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Chamado</span>
      </Button>
      <Dialog open={aberto} onOpenChange={mudar}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Abrir um chamado</DialogTitle>
            <DialogDescription>Conte o que aconteceu nesta página, ou deixe uma sugestão ou dúvida.</DialogDescription>
          </DialogHeader>
          <form onSubmit={enviar} className="space-y-3" noValidate>
            {erro && <p role="alert" className="text-sm text-[var(--ds-danger-text)]">{erro}</p>}
            <div className="space-y-1.5">
              <Label htmlFor="chamado-tipo">Tipo</Label>
              <select id="chamado-tipo" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={tipo} onChange={(e) => setTipo(e.target.value as TipoChamado)}>
                {Object.entries(TIPOS_CHAMADO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="chamado-texto">O que aconteceu</Label>
              <Textarea id="chamado-texto" value={descricao} rows={5} maxLength={LIMITE_DESCRICAO} onChange={(e) => setDescricao(e.target.value)} placeholder="Descreva com suas palavras." />
            </div>
            <DsAlert variant="info" title="Vai junto, sozinho">
              A página <span className="font-mono">{pathname}</span>, o tamanho da sua tela, o navegador e a versão do sistema. Nenhuma senha nem dado digitado nos formulários.
            </DsAlert>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => mudar(false)} disabled={enviando}>Cancelar</Button>
              <Button type="submit" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar chamado'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
