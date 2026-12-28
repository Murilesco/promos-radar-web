import 'server-only'
import PDFDocument from 'pdfkit'
import { descontoPercentual, formatarData, formatarDataHora, formatarPreco, formatarTempo } from './formatar'
import { resumirHistorico, serieMenorPrecoPorDia, type ResumoHistorico } from './historico'

/** Oferta como entra no PDF (mesmas colunas da página do produto). */
export interface OfertaDoPdf {
  produto: string | null
  preco: number | null
  preco_de: number | null
  data_criacao: string | null
  link: string | null
  loja_nome: string | null
}

// cores do tema claro do site (src/styles/temas.css)
const COR = {
  primaria: '#00843d',
  primariaFundo: '#e6f3ec',
  texto: '#0f172a',
  texto2: '#334155',
  texto3: '#64748b',
  borda: '#e2e8f0',
  fundo2: '#f1f5f9',
  perigo: '#dc2626',
  perigoFundo: '#fee2e2',
  grafico: '#2563eb',
}

const AVALIACAO: Record<NonNullable<ResumoHistorico['avaliacao']>, { texto: string; cor: string; fundo: string }> = {
  abaixo: { texto: 'Último preço abaixo do normal', cor: COR.primaria, fundo: COR.primariaFundo },
  na_media: { texto: 'Último preço na média', cor: COR.texto2, fundo: COR.fundo2 },
  acima: { texto: 'Último preço acima do normal', cor: COR.perigo, fundo: COR.perigoFundo },
}

const A4 = { largura: 595.28, altura: 841.89 }
const MARGEM = 36
const LARGURA = A4.largura - 2 * MARGEM

type Doc = PDFKit.PDFDocument

/** Nome para o título: o texto de anúncio mais frequente, sem o «(Lançamento 2026)» e o «| De» do fim. */
export function nomeDoProduto(termo: string, ofertas: OfertaDoPdf[]): string {
  const contagem = new Map<string, number>()
  for (const o of ofertas) {
    const nome = (o.produto ?? '').replace(/^\s*\([^)]*\)\s*/, '').replace(/\s*\|\s*[^|]*$/, '').trim()
    if (nome) contagem.set(nome, (contagem.get(nome) ?? 0) + 1)
  }
  const melhor = [...contagem.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  return melhor && melhor.length <= 140 ? melhor : termo
}

function caixa(doc: Doc, x: number, y: number, l: number, a: number, opcoes: { fundo?: string; borda?: string; raio?: number } = {}) {
  doc.save().roundedRect(x, y, l, a, opcoes.raio ?? 8)
  if (opcoes.fundo && opcoes.borda) doc.fillAndStroke(opcoes.fundo, opcoes.borda)
  else if (opcoes.fundo) doc.fill(opcoes.fundo)
  else doc.stroke(opcoes.borda ?? COR.borda)
  doc.restore()
}

/** Etiqueta arredondada («Último preço na média», «-33%»); devolve a largura usada. */
function etiqueta(doc: Doc, texto: string, x: number, y: number, cor: string, fundo: string, tamanho = 8): number {
  doc.font('Helvetica-Bold').fontSize(tamanho)
  const l = doc.widthOfString(texto) + 12
  caixa(doc, x, y, l, tamanho + 8, { fundo, raio: (tamanho + 8) / 2 })
  doc.fillColor(cor).text(texto, x + 6, y + 4, { lineBreak: false })
  return l
}

function cabecalhoDaPagina(doc: Doc, urlPagina: string) {
  doc.save().rect(0, 0, A4.largura, 34).fill(COR.primaria).restore()
  doc.font('Helvetica-Bold').fontSize(13).fillColor('#ffffff').text('Promos Radar', MARGEM, 11, { lineBreak: false })
  doc.font('Helvetica').fontSize(8).fillColor('#ffffff')
    .text(`Histórico de preço · gerado em ${formatarDataHora(new Date().toISOString())}`, MARGEM, 14, { width: LARGURA, align: 'right', link: urlPagina })
  doc.y = 50
}

function destaque(doc: Doc, x: number, y: number, rotulo: string, valor: string, detalhe: string, principal: boolean) {
  doc.font('Helvetica').fontSize(8).fillColor(COR.texto3).text(rotulo, x, y, { lineBreak: false })
  doc.font('Helvetica-Bold').fontSize(principal ? 22 : 15).fillColor(principal ? COR.primaria : COR.texto)
    .text(valor, x, y + 11, { lineBreak: false })
  if (detalhe) doc.font('Helvetica').fontSize(8).fillColor(COR.texto3).text(detalhe, x, y + (principal ? 37 : 31), { lineBreak: false })
}

function cartaoResumo(doc: Doc, termo: string, nome: string, ofertas: OfertaDoPdf[], resumo: ResumoHistorico, urlPagina: string) {
  const y0 = doc.y
  const altura = 150
  caixa(doc, MARGEM, y0, LARGURA, altura, { fundo: '#ffffff', borda: COR.borda })
  const x = MARGEM + 16
  etiqueta(doc, `Busca: ${termo}`, x, y0 + 14, COR.texto2, COR.fundo2)
  doc.font('Helvetica-Bold').fontSize(14).fillColor(COR.texto)
    .text(nome, x, y0 + 34, { width: LARGURA - 32, height: 34, ellipsis: true })
  const yD = y0 + 72
  const loja = (l: string | null) => (l ? ` · ${l}` : '')
  destaque(doc, x, yD, 'Menor preço já visto', formatarPreco(resumo.menor.preco), `em ${formatarData(resumo.menor.data_criacao)}${loja(resumo.menor.loja_nome)}`, true)
  destaque(doc, x + 190, yD, 'Último preço visto', formatarPreco(resumo.ultimo.preco), `${formatarTempo(resumo.ultimo.data_criacao)}${loja(resumo.ultimo.loja_nome)}`, false)
  destaque(doc, x + 340, yD, 'Preço comum (mediana)', formatarPreco(resumo.mediana), '', false)
  const yB = y0 + altura - 26
  let xB = x
  if (resumo.avaliacao) {
    const a = AVALIACAO[resumo.avaliacao]
    xB += etiqueta(doc, a.texto, xB, yB, a.cor, a.fundo) + 10
  }
  const desde = ofertas.reduce((a, o) => (o.data_criacao && o.data_criacao < a ? o.data_criacao : a), resumo.ultimo.data_criacao)
  const lojas = new Set(ofertas.map((o) => o.loja_nome).filter(Boolean)).size
  doc.font('Helvetica').fontSize(9).fillColor(COR.texto3)
    .text(`${ofertas.length} oferta${ofertas.length === 1 ? '' : 's'}${lojas ? ` em ${lojas} loja${lojas === 1 ? '' : 's'}` : ''} desde ${formatarData(desde)}`, xB, yB + 3, { lineBreak: false })
  doc.font('Helvetica-Bold').fontSize(9).fillColor(COR.primaria)
    .text('Ver no site', MARGEM + LARGURA - 76, yB + 3, { width: 60, align: 'right', link: urlPagina, underline: true })
  doc.y = y0 + altura + 14
}

/** Gráfico «Menor preço por dia», como o da página: linha azul, grade, rótulos de preço e de data, mínimo em verde. */
function grafico(doc: Doc, ofertas: OfertaDoPdf[]) {
  const serie = serieMenorPrecoPorDia(ofertas, null)
  if (serie.length < 2) return
  const y0 = doc.y
  const altura = 200
  caixa(doc, MARGEM, y0, LARGURA, altura, { fundo: '#ffffff', borda: COR.borda })
  doc.font('Helvetica-Bold').fontSize(11).fillColor(COR.texto).text('Menor preço por dia', MARGEM + 16, y0 + 14, { lineBreak: false })

  const area = { x: MARGEM + 78, y: y0 + 40, l: LARGURA - 78 - 20, a: altura - 40 - 34 }
  const precos = serie.map((p) => p.menor)
  let min = Math.min(...precos)
  let max = Math.max(...precos)
  const folga = (max - min) * 0.1 || max * 0.05
  min -= folga
  max += folga
  const px = (i: number) => area.x + (serie.length === 1 ? area.l / 2 : (i / (serie.length - 1)) * area.l)
  const py = (v: number) => area.y + area.a - ((v - min) / (max - min)) * area.a

  for (let k = 0; k <= 4; k++) {
    const v = min + ((max - min) * k) / 4
    const y = py(v)
    doc.save().moveTo(area.x, y).lineTo(area.x + area.l, y).lineWidth(0.5).stroke(COR.borda).restore()
    doc.font('Helvetica').fontSize(7).fillColor(COR.texto3).text(formatarPreco(v), MARGEM + 8, y - 3, { width: 64, align: 'right', lineBreak: false })
  }
  const passo = Math.max(1, Math.ceil(serie.length / 8))
  serie.forEach((p, i) => {
    if (i % passo !== 0 && i !== serie.length - 1) return
    const [, mes, dia] = p.dia.split('-')
    doc.font('Helvetica').fontSize(7).fillColor(COR.texto3).text(`${dia}/${mes}`, px(i) - 20, area.y + area.a + 6, { width: 40, align: 'center', lineBreak: false })
  })

  doc.save().lineWidth(1.6).strokeColor(COR.grafico)
  serie.forEach((p, i) => (i === 0 ? doc.moveTo(px(i), py(p.menor)) : doc.lineTo(px(i), py(p.menor))))
  doc.stroke().restore()
  const iMin = precos.indexOf(Math.min(...precos))
  serie.forEach((p, i) => {
    doc.save().circle(px(i), py(p.menor), i === iMin ? 3.5 : 2.2).fillAndStroke('#ffffff', i === iMin ? COR.primaria : COR.grafico).restore()
  })
  const xMin = Math.min(Math.max(px(iMin) - 50, area.x), area.x + area.l - 100)
  doc.font('Helvetica-Bold').fontSize(8).fillColor(COR.primaria)
    // rótulo acima do ponto: o mínimo fica perto do eixo e, embaixo, encostaria nas datas
    .text(`menor: ${formatarPreco(precos[iMin])}`, xMin, py(precos[iMin]) - 15, { width: 100, align: 'center', lineBreak: false })
  doc.y = y0 + altura + 14
}

function linhaOferta(doc: Doc, o: OfertaDoPdf, melhor: boolean) {
  const faixa = melhor ? 16 : 0
  const altura = 74 + faixa
  if (doc.y + altura > A4.altura - MARGEM) doc.addPage()
  const y0 = doc.y
  caixa(doc, MARGEM, y0, LARGURA, altura, { fundo: '#ffffff', borda: melhor ? COR.primaria : COR.borda })
  if (melhor) {
    doc.save().rect(MARGEM + 1, y0 + 1, LARGURA - 2, faixa).fill(COR.primariaFundo).restore()
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(COR.primaria).text('MENOR PREÇO JÁ VISTO', MARGEM + 12, y0 + 5, { lineBreak: false })
  }
  const y = y0 + faixa + 10
  const x = MARGEM + 12
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor(COR.texto).text(o.loja_nome ?? 'Loja não identificada', x, y, { width: 150, lineBreak: false, ellipsis: true })
  doc.font('Helvetica').fontSize(7.5).fillColor(COR.texto3)
    .text(`Visto em ${formatarDataHora(o.data_criacao)} · ${formatarTempo(o.data_criacao)}`, x, y + 13, { width: 150, lineBreak: false })

  const xP = x + 160
  doc.font('Helvetica-Bold').fontSize(16).fillColor(melhor ? COR.primaria : COR.texto).text(formatarPreco(o.preco), xP, y, { lineBreak: false })
  let xD = xP + doc.widthOfString(formatarPreco(o.preco)) + 8
  const desconto = descontoPercentual(o.preco, o.preco_de)
  if (desconto) {
    const de = formatarPreco(o.preco_de)
    doc.font('Helvetica').fontSize(8.5).fillColor(COR.texto3)
    const lDe = doc.widthOfString(de)
    // o risco precisa da largura: sem ela o pdfkit desenha a linha com NaN
    doc.text(de, xD, y + 5, { width: lDe + 1, lineBreak: false, strike: true })
    xD += lDe + 6
    etiqueta(doc, `-${desconto}%`, xD, y + 3, COR.perigo, COR.perigoFundo, 7.5)
  }

  if (o.link) {
    const lB = 82
    const xB = MARGEM + LARGURA - lB - 12
    caixa(doc, xB, y - 2, lB, 22, melhor ? { fundo: COR.primaria } : { borda: COR.texto3 })
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(melhor ? '#ffffff' : COR.texto)
      .text('Abrir oferta', xB, y + 5, { width: lB, align: 'center', lineBreak: false })
    doc.link(xB, y - 2, lB, 22, o.link)
  }

  const yT = y + 30
  caixa(doc, x, yT, LARGURA - 24, 26, { fundo: COR.fundo2, raio: 5 })
  doc.font('Helvetica-Bold').fontSize(6).fillColor(COR.texto3).text('TEXTO DO ANÚNCIO', x + 8, yT + 4, { lineBreak: false })
  doc.font('Helvetica').fontSize(7.5).fillColor(COR.texto2)
    .text(o.produto ?? 'Produto sem nome', x + 8, yT + 13, { width: LARGURA - 40, height: 10, ellipsis: true, lineBreak: false })
  doc.y = y0 + altura + 8
}

/**
 * PDF com cara de página do produto do site: cartão de resumo (menor preço já visto, último, preço comum,
 * avaliação), gráfico do menor preço por dia e cada oferta com loja, data, preço, desconto e «Abrir oferta».
 * Montado em memória: a função na Vercel não tem disco gravável.
 */
export function gerarPdfHistorico(termo: string, ofertas: OfertaDoPdf[], urlPagina: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: MARGEM, info: { Title: `Histórico de preço — ${termo}`, Author: 'Promos Radar' } })
    const partes: Buffer[] = []
    doc.on('data', (p: Buffer) => partes.push(p))
    doc.on('end', () => resolve(Buffer.concat(partes)))
    doc.on('error', reject)
    doc.on('pageAdded', () => cabecalhoDaPagina(doc, urlPagina))
    cabecalhoDaPagina(doc, urlPagina)

    const resumo = resumirHistorico(ofertas)
    if (!resumo) {
      caixa(doc, MARGEM, doc.y, LARGURA, 70, { fundo: '#ffffff', borda: COR.borda })
      doc.font('Helvetica-Bold').fontSize(13).fillColor(COR.texto).text(`Busca: ${termo}`, MARGEM + 16, doc.y + 16)
      doc.font('Helvetica').fontSize(10).fillColor(COR.texto3)
        .text('Nenhuma oferta encontrada ainda. Avisamos por e-mail quando aparecer.', MARGEM + 16)
      doc.end()
      return
    }
    cartaoResumo(doc, termo, nomeDoProduto(termo, ofertas), ofertas, resumo, urlPagina)
    grafico(doc, ofertas)

    if (doc.y + 40 > A4.altura - MARGEM) doc.addPage()
    doc.font('Helvetica-Bold').fontSize(12).fillColor(COR.texto).text('Histórico de ofertas', MARGEM, doc.y)
    doc.font('Helvetica').fontSize(8).fillColor(COR.texto3)
      .text('Mais recentes primeiro. Oferta antiga pode já ter acabado na loja; o link continua aqui para conferir.', MARGEM, doc.y + 2)
    doc.y += 8
    const menorPreco = resumo.menor
    const ordenadas = [...ofertas].sort((a, b) => (b.data_criacao ?? '').localeCompare(a.data_criacao ?? ''))
    let marcou = false
    for (const o of ordenadas) {
      const melhor = !marcou && o.preco === menorPreco.preco && o.data_criacao === menorPreco.data_criacao
      if (melhor) marcou = true
      linhaOferta(doc, o, melhor)
    }
    doc.end()
  })
}
