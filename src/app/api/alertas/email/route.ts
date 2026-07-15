import { NextResponse } from 'next/server'
import nodemailer from 'nodemailer'
import PDFDocument from 'pdfkit'

export const dynamic = 'force-dynamic'

interface AnuncioHistorico {
  id: number
  produto: string | null
  preco: number | null
  data_criacao: string | null
  link: string | null
}

function formatarPreco(preco: number | null): string {
  return preco != null ? `R$${preco.toFixed(2)}` : 'preço não informado'
}

// Gera o PDF com o histórico de anúncios em memória (sem salvar em disco —
// necessário pra funcionar também em ambiente serverless).
function gerarPdf(nomeCanonico: string, anuncios: AnuncioHistorico[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40 })
    const partes: Buffer[] = []

    doc.on('data', (parte) => partes.push(parte))
    doc.on('end', () => resolve(Buffer.concat(partes)))
    doc.on('error', reject)

    doc.fontSize(16).text(`Histórico de anúncios — ${nomeCanonico}`, { underline: true })
    doc.moveDown()

    if (anuncios.length === 0) {
      doc
        .fontSize(11)
        .text('Nenhum anúncio vinculado ainda — novos anúncios serão listados aqui conforme chegarem.')
    } else {
      anuncios.forEach((anuncio, indice) => {
        const data = anuncio.data_criacao ? new Date(anuncio.data_criacao).toLocaleDateString('pt-BR') : '—'
        doc
          .fontSize(11)
          .text(
            `${indice + 1}. ${anuncio.produto ?? 'Produto sem nome'}\n` +
              `   ${formatarPreco(anuncio.preco)} | ${data}\n` +
              `   ${anuncio.link ?? ''}`
          )
        doc.moveDown(0.5)
      })
    }

    doc.end()
  })
}

function montarCorpoEmail(nomeCanonico: string, anuncios: AnuncioHistorico[]): string {
  const linhas = anuncios.length
    ? anuncios.map((a) => `- ${a.produto ?? 'Produto sem nome'} — ${formatarPreco(a.preco)} — ${a.link ?? ''}`).join('\n')
    : 'Nenhum anúncio vinculado ainda — novos anúncios serão vinculados automaticamente conforme chegarem.'

  return (
    `Olá!\n\n` +
    `Seu alerta para "${nomeCanonico}" foi criado com sucesso.\n\n` +
    `Anúncios encontrados até agora:\n${linhas}\n\n` +
    `A lista completa também está no PDF em anexo.\n\n` +
    `Acesse: https://promos-radar-web.vercel.app`
  )
}

// POST /api/alertas/email { destinatario, nome_canonico, anuncios }
// Envia o email de confirmação de alerta criado, com o histórico em PDF anexo.
export async function POST(request: Request) {
  const gmailUsuario = process.env.GMAIL_USUARIO
  const gmailSenhaApp = process.env.GMAIL_SENHA_APP

  if (!gmailUsuario || !gmailSenhaApp) {
    console.error('GMAIL_USUARIO/GMAIL_SENHA_APP não configurados no .env.local')
    return NextResponse.json({ erro: 'Envio de email não configurado' }, { status: 500 })
  }

  const body = await request.json()
  const destinatario: string = body.destinatario
  const nomeCanonico: string = body.nome_canonico
  const anuncios: AnuncioHistorico[] = Array.isArray(body.anuncios) ? body.anuncios : []

  if (!destinatario || !nomeCanonico) {
    return NextResponse.json({ erro: 'destinatario e nome_canonico são obrigatórios' }, { status: 400 })
  }

  try {
    const pdfBuffer = await gerarPdf(nomeCanonico, anuncios)

    const transportador = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: gmailUsuario, pass: gmailSenhaApp },
    })

    const nomeArquivo = nomeCanonico.replace(/[^a-z0-9]+/gi, '-').toLowerCase()

    await transportador.sendMail({
      from: gmailUsuario,
      to: destinatario,
      subject: `✅ Alerta criado: ${nomeCanonico}`,
      text: montarCorpoEmail(nomeCanonico, anuncios),
      attachments: [
        {
          filename: `historico-${nomeArquivo}.pdf`,
          content: pdfBuffer,
        },
      ],
    })

    return NextResponse.json({ enviado: true })
  } catch (erro) {
    console.error('Erro ao enviar email de confirmação:', erro)
    return NextResponse.json({ erro: 'Erro ao enviar email' }, { status: 500 })
  }
}
