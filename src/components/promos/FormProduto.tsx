'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { ProdutoCatalogo } from '@/lib/promos/tipos'

const CAMPOS: { id: Exclude<keyof ProdutoCatalogo, 'id' | 'nome_canonico'>; rotulo: string }[] = [
  { id: 'categoria', rotulo: 'Categoria' },
  { id: 'subcategoria', rotulo: 'Subcategoria' },
  { id: 'marca', rotulo: 'Marca' },
  { id: 'linha', rotulo: 'Linha' },
  { id: 'variante', rotulo: 'Variante' },
]

/** Diálogo de produto do catálogo: criar (id = null) ou editar. */
export function FormProduto({ titulo, inicial, salvando, onSalvar, onFechar }: {
  titulo: string
  inicial: ProdutoCatalogo
  salvando: boolean
  onSalvar: (p: ProdutoCatalogo) => void
  onFechar: () => void
}) {
  const [produto, setProduto] = useState(inicial)
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (produto.nome_canonico.trim()) onSalvar(produto)
  }
  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto && !salvando) onFechar() }}>
      <DialogContent>
        <form onSubmit={enviar} className="space-y-4">
          <DialogHeader><DialogTitle>{titulo}</DialogTitle></DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="nome_canonico">Nome do produto *</Label>
            <Input id="nome_canonico" required autoFocus value={produto.nome_canonico} onChange={(e) => setProduto({ ...produto, nome_canonico: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {CAMPOS.map((c) => (
              <div key={c.id} className="space-y-1.5">
                <Label htmlFor={c.id}>{c.rotulo}</Label>
                <Input id={c.id} value={produto[c.id]} onChange={(e) => setProduto({ ...produto, [c.id]: e.target.value })} />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar} disabled={salvando}>Cancelar</Button>
            <Button type="submit" disabled={salvando || !produto.nome_canonico.trim()}>{salvando ? 'Salvando…' : 'Salvar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
