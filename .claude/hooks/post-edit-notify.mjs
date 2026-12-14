// Gancho PostToolUse (Edit|Write|MultiEdit): depois de escrever, sugere o agente certo pela área tocada.
// Só aconselha; sai com 0 sempre. Cada sugestão é registrada para revisar os avisos depois.
import { readFileSync } from 'node:fs';

import { registrarAviso } from './lib/registrar-aviso.mjs';

/** [regex do caminho, regra estável, sugestão]. A primeira que casa vence. */
export const SUGESTOES = [
  [/(^|\/)migrations\/.+\.sql$/, 'agente:dba', 'dba (esquema e regras de acesso) + seguranca (políticas) + desempenho (índices)'],
  [/(^|\/)src\/app\/api\/.+\/route\.tsx?$/, 'agente:seguranca', 'seguranca (login, permissão e RLS na rota) + desempenho (consulta e cache)'],
  [/(^|\/)src\/hooks\/use-.+\.tsx?$/, 'agente:desempenho', 'desempenho (chave de cache, staleTime, invalidação cirúrgica)'],
  [/(^|\/)(infra|scripts\/publicar)[^/]*/, 'agente:publicacao', 'publicacao (ensaio, backup, volta automática)'],
];

const normaliza = (p) => String(p || '').replace(/\\/g, '/');

export function sugerir(caminho, lerArquivo = (p) => readFileSync(p, 'utf8')) {
  const fp = normaliza(caminho);
  if (!fp) return null;
  const hit = SUGESTOES.find(([re]) => re.test(fp));
  if (hit) return { regra: hit[1], texto: hit[2] };
  // Componente com cor fixa: só avisa quando houver, para não virar ruído.
  if (/(^|\/)src\/components\/.+\.tsx$/.test(fp)) {
    let conteudo = '';
    try { conteudo = lerArquivo(caminho); } catch { /* arquivo sumiu */ }
    if (/#[0-9a-fA-F]{3,8}\b/.test(conteudo) || /bg-\[#/.test(conteudo)) {
      return { regra: 'agente:design-de-tela', texto: 'design-de-tela (cor fixa detectada: use as variáveis do tema; confira os 2 temas e o contraste)' };
    }
  }
  return null;
}

function principal() {
  let entrada = {};
  try { entrada = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* stdin vazio */ }
  const fp = entrada?.tool_input?.file_path || '';
  const s = sugerir(fp);
  if (s) {
    registrarAviso('post-edit-notify', s.regra, normaliza(fp));
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PostToolUse',
        additionalContext: `💡 ${normaliza(fp).split('/').slice(-2).join('/')} → considere acionar: ${s.texto}.`,
      },
    }));
  }
  process.exit(0);
}

if (normaliza(process.argv[1]).endsWith('/post-edit-notify.mjs')) principal();
