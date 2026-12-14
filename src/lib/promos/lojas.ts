/** Domínio de cada loja acompanhada, para mostrar o ícone do site ao lado da oferta. */
export const LOJA_DOMINIO: Record<string, string> = {
  'AliExpress': 'aliexpress.com', // vazamento-ok: domínio público da loja (ícone)
  'Amazon': 'amazon.com.br', // vazamento-ok: domínio público da loja (ícone)
  'amazon': 'amazon.com.br', // vazamento-ok: domínio público da loja (ícone)
  'Americanas': 'americanas.com.br', // vazamento-ok: domínio público da loja (ícone)
  'Casas Bahia': 'casasbahia.com.br', // vazamento-ok: domínio público da loja (ícone)
  'Fast Shop': 'fastshop.com.br', // vazamento-ok: domínio público da loja (ícone)
  'Kabum': 'kabum.com.br', // vazamento-ok: domínio público da loja (ícone)
  'Magalu': 'magazineluiza.com.br', // vazamento-ok: domínio público da loja (ícone)
  'Mercado Livre': 'mercadolivre.com.br', // vazamento-ok: domínio público da loja (ícone)
  'Pichau': 'pichau.com.br', // vazamento-ok: domínio público da loja (ícone)
  'Shopee': 'shopee.com.br', // vazamento-ok: domínio público da loja (ícone)
  'Submarino': 'submarino.com.br', // vazamento-ok: domínio público da loja (ícone)
}

export function logoUrl(nomeLoja: string | null | undefined, size = 32): string | null {
  if (!nomeLoja) return null
  const dominio = LOJA_DOMINIO[nomeLoja]
  if (!dominio) return null
  return `https://www.google.com/s2/favicons?domain=${dominio}&sz=${size}`
}
