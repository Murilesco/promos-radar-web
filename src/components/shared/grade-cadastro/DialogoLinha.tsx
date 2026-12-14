'use client'

import type { ReactNode } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

interface Props {
  titulo: string
  fechar: () => void
  /** Cada aba: rótulo e conteúdo. Com uma só, não mostra as abas. */
  abas: { id: string; rotulo: string; conteudo: ReactNode }[]
}

/** Janela de uma linha: usada pelos detalhes (aba única) e pelos subitens (abas «Ver» e «Cadastrar»). */
export function DialogoLinha({ titulo, fechar, abas }: Props) {
  return (
    <Dialog open onOpenChange={(o) => { if (!o) fechar() }}>
      <DialogContent className="max-w-2xl">
        <DialogTitle>{titulo}</DialogTitle>
        {abas.length === 1 ? abas[0].conteudo : (
          <Tabs defaultValue={abas[0].id}>
            <TabsList>{abas.map((a) => <TabsTrigger key={a.id} value={a.id}>{a.rotulo}</TabsTrigger>)}</TabsList>
            {abas.map((a) => <TabsContent key={a.id} value={a.id} className="pt-3">{a.conteudo}</TabsContent>)}
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  )
}
