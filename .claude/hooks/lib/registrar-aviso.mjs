/**
 * registrar-aviso.mjs — registro de disparos dos avisos (ganchos que só aconselham).
 *
 * POR QUE
 * Aviso que só entra e nunca sai vira ruído: quem vê o mesmo alerta toda hora aprende a
 * ignorar o bloco inteiro, inclusive os que importam. Para decidir se um aviso deve virar
 * trava (dispara sempre e é sempre relevante) ou ser apagado (nunca dispara), é preciso saber
 * quantas vezes cada um disparou. Este registro guarda esse número; `scripts/revisar-avisos.mjs`
 * lê e resume.
 *
 * O QUE NÃO FAZ
 * Não mede se o aviso mudou o comportamento (isso é julgamento humano na revisão). Mede só a
 * frequência.
 *
 * CONTRATO
 * Falha em silêncio, sempre: um gancho que quebra por causa do próprio registro derruba a
 * edição da pessoa por nada. Grava FORA do repositório: em `CLAUDE_AVISOS_DIR` se definido,
 * senão em `~/.claude/telemetry/`. Nunca grava conteúdo de arquivo, só o caminho curto.
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const pastaAvisos = () => process.env.CLAUDE_AVISOS_DIR || join(homedir(), '.claude', 'telemetry');
export const arquivoAvisos = () => join(pastaAvisos(), 'avisos-hooks.jsonl');

/**
 * @param {string} hook   nome do gancho (ex.: 'pre-edit-warn')
 * @param {string} regra  identificador estável da regra dentro dele
 * @param {string} [alvo] contexto curto: caminho tocado, comando…
 */
export const registrarAviso = (hook, regra, alvo = '') => {
  try {
    mkdirSync(pastaAvisos(), { recursive: true });
    appendFileSync(
      arquivoAvisos(),
      `${JSON.stringify({ ts: new Date().toISOString(), hook, regra, alvo: String(alvo).slice(0, 120) })}\n`,
    );
  } catch {
    // silêncio proposital
  }
};
