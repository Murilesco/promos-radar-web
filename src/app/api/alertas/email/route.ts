import { NextResponse } from 'next/server'
import { exigirLogin } from '@/lib/auth/exigir-permissao'
import { createClient } from '@/lib/supabase/server'
import { historicoPorTexto } from '@/lib/promos/consultas'
import { enviarEmailAlerta, type AnuncioDoEmail } from '@/lib/promos/email-alerta'
import { ehComboOuAcessorio } from '@/lib/promos/historico'
import { lojaPeloLink } from '@/lib/promos/loja-pelo-link'
import { log } from '@/lib/log'

export const dynamic = 'force-dynamic'

/** Só alerta criado há pouco gera e-mail: a rota não vira «disparador» de mensagens repetidas. */
const JANELA_MS = 10 * 60_000

/**
 * POST /api/alertas/email { alertaId } — e-mail de confirmação de um alerta recém-criado.
 * O destinatário é SEMPRE o e-mail de quem está logado (vem do token, não do pedido) e o alerta é lido com o
 * token da pessoa (a RLS só devolve os dela). Os anúncios vêm do banco, não do navegador.
 */
export async function POST(req: Request) {
  const login = await exigirLogin()
  if (!login.ok) return login.resposta
  const corpo = (await req.json().catch(() => ({}))) as { alertaId?: unknown }
  const alertaId = Number(corpo.alertaId)
  if (!Number.isInteger(alertaId) || alertaId <= 0) return NextResponse.json({ erro: 'alertaId inválido.' }, { status: 400 })

  const supabase = await createClient()
  const { data: alerta, error } = await supabase
    .from('alertas_usuarios').select('id, termo, criado_em, user_id').eq('id', alertaId).maybeSingle()
  if (error) {
    log.error('alertas', 'falha ao ler o alerta para o e-mail', { erro: error.message })
    return NextResponse.json({ erro: 'Não foi possível ler o alerta.' }, { status: 500 })
  }
  if (!alerta || alerta.user_id !== login.quem.userId) return NextResponse.json({ erro: 'Alerta não encontrado.' }, { status: 404 })
  if (Date.now() - new Date(alerta.criado_em as string).getTime() > JANELA_MS) {
    return NextResponse.json({ erro: 'O e-mail de confirmação só é enviado logo após criar o alerta.' }, { status: 409 })
  }

  // mesma busca do histórico do site («q990h» acha «HW-Q990H»), sem combos e acessórios; a busca antiga por palavra
  // inteira no texto cru mandava «nenhum anúncio» para produto que o site mostrava (28/12/2026)
  const termo = alerta.termo as string
  let anuncios: AnuncioDoEmail[] = []
  try {
    anuncios = (await historicoPorTexto(termo)).filter((o) => !ehComboOuAcessorio(o.produto, termo)).slice(0, 50)
    // oferta sem loja no banco: descobre pelo link (encurtador → site da loja), para não aparecer «Loja» no e-mail
    anuncios = await Promise.all(anuncios.map(async (o) => (o.loja_nome ? o : { ...o, loja_nome: await lojaPeloLink(o.link) })))
  } catch (e) {
    log.error('alertas', 'falha ao buscar anúncios para o e-mail', { erro: e })
  }
  try {
    await enviarEmailAlerta({
      para: login.quem.userEmail,
      termo: alerta.termo as string,
      anuncios: anuncios ?? [],
      urlSite: process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin,
    })
  } catch (e) {
    log.error('alertas', 'falha ao enviar o e-mail do alerta', { erro: e })
    return NextResponse.json({ erro: 'O alerta foi criado, mas o e-mail de confirmação não saiu.' }, { status: 502 })
  }
  return NextResponse.json({ enviado: true })
}
