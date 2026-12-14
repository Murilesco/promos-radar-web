// Gancho PreToolUse (Edit|Write|MultiEdit): lembrete de convenção ANTES de escrever.
// Só aconselha (injeta additionalContext); nunca bloqueia; sai com 0 sempre.
// Complementa o `pre-edit-warn.mjs` (que avisa de pasta sensível); este cuida de:
//   1. TIPO DE ARQUIVO — só quando o arquivo é NOVO, que é quando se decide «reusar ou recriar».
//   2. CONVENÇÃO DO DOMÍNIO — aponta a seção de docs/arquitetura/convencoes-por-dominio.md
//      do assunto tocado. O lembrete chega no instante da escrita, que é quando ele decide algo.
// Cada disparo é registrado (lib/registrar-aviso.mjs) para revisar os avisos depois
// (node scripts/revisar-avisos.mjs).
import { existsSync, readFileSync } from 'node:fs';

import { registrarAviso } from './lib/registrar-aviso.mjs';

export const DOC = 'docs/arquitetura/convencoes-por-dominio.md';

/** Regras por tipo — só para arquivo novo. */
export const TIPOS = [
  [
    /(^|\/)src\/components\/.+\.tsx$/,
    'COMPONENTE NOVO — antes de criar, procure nesta ordem: (1) `src/components/ds/` (primitivos com tokens do tema); '
      + '(2) `src/components/shared/` (peças compostas: Grade, anexos, histórico); (3) `src/components/ui/` (base crua); '
      + '(4) busca por nome parecido (Dialog, Card, Tabela…) em todo `src/components/**`. Se existir, reuse ou estenda; '
      + 'recriar paralelo é defeito, não escolha. Se de fato não existir, diga isso na resposta.',
  ],
  [
    /(^|\/)src\/hooks\/use-.+\.tsx?$/,
    'HOOK NOVO — chave de cache (`queryKey`) em fábrica única, `staleTime` justificado, invalidação cirúrgica '
      + '(nunca invalidar tudo), mutation com atualização otimista e volta atrás em caso de erro.',
  ],
  [
    /(^|\/)src\/app\/api\/.+\/route\.tsx?$/,
    'ROTA DE API NOVA — use o cliente com o token da pessoa (a RLS é a porta); chave de serviço só com justificativa '
      + 'escrita no código. Valide a entrada, confira a permissão do módulo e responda erro sem vazar detalhe interno.',
  ],
  [
    /(^|\/)migrations\/.+\.sql$/,
    'MIGRATION NOVA — idempotente (`IF NOT EXISTS` / `DO $$`), RLS ligada e política criadas junto com a tabela, '
      + 'função `SECURITY DEFINER` com `SET search_path`. A ordem é a do nome do arquivo: um ALTER que ordene antes do CREATE trava a fila.',
  ],
];

/** Convenção por domínio: [regex do caminho, nome, âncora em DOC]. */
export const DOMINIOS = [
  [/(^|\/)(administracao\/usuarios|cadastros\/usuarios)\//, 'Usuários e papéis', 'usuários-e-papéis'],
  [/(^|\/)(administracao\/permissoes|cadastros\/permissoes)\//, 'Permissões', 'permissões'],
  [/(^|\/)(grade-cadastro|cadastros\/itens|tabela-colunas)\//, 'Cadastros (Grade)', 'cadastros-grade'],
  [/(^|\/)(administracao\/lixeira|cadastros\/lixeira|lib\/lixeira)\//, 'Lixeira', 'lixeira'],
  [/(^|\/)(shared\/anexos|api\/anexos|lib\/anexos)\//, 'Anexos', 'anexos'],
  [/(^|\/)shared\/historico\//, 'Histórico', 'histórico'],
  [/(^|\/)(components\/ds|styles)\//, 'Tema e tokens', 'tema-e-tokens'],
];

const normaliza = (p) => String(p || '').replace(/\\/g, '/');

/** Núcleo puro: devolve as notas (e as regras a registrar) de um caminho. */
export function avaliar(caminho, { existe = existsSync } = {}) {
  const fp = normaliza(caminho);
  const notas = [];
  const regras = [];
  if (!fp) return { notas, regras };
  if (!existe(caminho)) {
    const tipo = TIPOS.find(([re]) => re.test(fp));
    if (tipo) {
      notas.push(`📐 ${tipo[1]}`);
      regras.push(`tipo:${tipo[1].split(' —')[0]}`);
    }
  }
  const dom = DOMINIOS.find(([re]) => re.test(fp));
  if (dom) {
    notas.push(`📖 O domínio «${dom[1]}» tem convenção própria; leia antes de decidir: ${DOC}#${dom[2]}`);
    regras.push(`dominio:${dom[2]}`);
  }
  return { notas, regras };
}

function principal() {
  let entrada = {};
  try { entrada = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* stdin vazio */ }
  const fp = entrada?.tool_input?.file_path || '';
  const { notas, regras } = avaliar(fp);
  for (const r of regras) registrarAviso('lembrete-convencao', r, normaliza(fp));
  if (notas.length) {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: notas.join('\n') },
    }));
  }
  process.exit(0);
}

if (normaliza(process.argv[1]).endsWith('/lembrete-convencao.mjs')) principal();
