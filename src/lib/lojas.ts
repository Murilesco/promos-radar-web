export const LOJA_DOMINIO: Record<string, string> = {
  'AliExpress': 'aliexpress.com',
  'Amazon': 'amazon.com.br',
  'amazon': 'amazon.com.br',
  'Americanas': 'americanas.com.br',
  'Casas Bahia': 'casasbahia.com.br',
  'Fast Shop': 'fastshop.com.br',
  'Kabum': 'kabum.com.br',
  'Magalu': 'magazineluiza.com.br',
  'Mercado Livre': 'mercadolivre.com.br',
  'Pichau': 'pichau.com.br',
  'Shopee': 'shopee.com.br',
  'Submarino': 'submarino.com.br',
}

export function logoUrl(nomeLoja: string | null | undefined, size = 32): string | null {
  if (!nomeLoja) return null
  const dominio = LOJA_DOMINIO[nomeLoja]
  if (!dominio) return null
  return `https://www.google.com/s2/favicons?domain=${dominio}&sz=${size}`
}
