/**
 * contraprova.mjs — o teste de uma trava reprova a versão errada?
 *
 * Toda trava (`scripts/guard-*.mjs`) precisa responder a duas perguntas, e a
 * segunda é a que quase ninguém faz:
 *
 *   1. passa quando está tudo certo?        (fácil, todo mundo testa)
 *   2. FALHA quando alguém viola a regra?   (é o que prova que ela vale algo)
 *
 * Sem a 2, uma trava quebrada — import errado, regex que não casa, guard que
 * virou no-op — fica verde para sempre e ninguém percebe. Verde é o estado
 * esperado; a ausência de vermelho não é notícia.
 *
 * USO
 *   const r = contraprova({
 *     nome: 'guard de componentes',
 *     guard: 'scripts/guard-componentes.mjs',
 *     args: ['--tudo'],                 // opcional
 *     env: { ALGUMA_VAR: '1' },         // opcional
 *     quebrar: () => { ...introduz a violação... },
 *     restaurar: () => { ...desfaz... },
 *   });
 *   process.exit(relatar([r]));
 */
import { spawnSync } from 'node:child_process';

/** Roda a trava e devolve o exit code (0 = passou). */
export const rodarGuard = (guard, cwd = process.cwd(), { args = [], env = {} } = {}) =>
  spawnSync('node', [guard, ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 120000,
    env: { ...process.env, ...env },
  }).status;

/**
 * Prova que a trava distingue certo de errado.
 *
 * @param {object} opts
 * @param {string} opts.nome        rótulo para o relatório
 * @param {string} opts.guard       caminho do script da trava
 * @param {string[]} [opts.args]    argumentos da trava
 * @param {object} [opts.env]       variáveis de ambiente extras
 * @param {() => void} opts.quebrar introduz a violação que ela deve pegar
 * @param {() => void} opts.restaurar desfaz — roda SEMPRE, inclusive se algo estourar
 * @param {string} [opts.cwd]
 * @returns {{ nome: string, ok: boolean, etapas: Array<{ passo: string, ok: boolean, detalhe: string }> }}
 */
export const contraprova = ({ nome, guard, args = [], env = {}, quebrar, restaurar, cwd = process.cwd() }) => {
  const etapas = [];
  const anota = (passo, ok, detalhe) => etapas.push({ passo, ok, detalhe });
  const roda = () => rodarGuard(guard, cwd, { args, env });

  const antes = roda();
  anota('passa com a árvore limpa', antes === 0, `exit ${antes}`);

  try {
    quebrar();
    const depois = roda();
    anota('REPROVA a versão violada', depois !== null && depois !== 0, `exit ${depois}`);
  } finally {
    // Restaurar sempre: um teste que suja o repo quando falha é pior que o bug.
    restaurar();
  }

  const final = roda();
  anota('volta a passar depois de restaurar', final === 0, `exit ${final}`);

  return { nome, ok: etapas.every((e) => e.ok), etapas };
};

/** Imprime o resultado e devolve o exit code do processo. */
export const relatar = (resultados) => {
  let falhou = false;
  for (const r of resultados) {
    console.log(`\n▸ ${r.nome}`);
    for (const e of r.etapas) {
      console.log(`  ${e.ok ? '✅' : '❌'} ${e.passo} — ${e.detalhe}`);
      if (!e.ok) falhou = true;
    }
  }
  console.log(`\n${'─'.repeat(58)}`);
  console.log(falhou
    ? 'FALHOU — alguma trava não distingue certo de errado.'
    : `OK — ${resultados.length} trava(s) provaram que reprovam a versão errada.`);
  return falhou ? 1 : 0;
};
