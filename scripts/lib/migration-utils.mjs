/**
 * Funções puras das migrations (sem banco): testáveis em scripts/testing/test-migration-utils.mjs.
 *
 * CONCURRENTLY: o Postgres exige `CREATE INDEX CONCURRENTLY` fora de transação. O migrate.mjs
 * envolve cada migration em BEGIN/COMMIT; se achar CONCURRENTLY no SQL, roda statement a statement
 * (autocommit). Nesse caminho um erro no meio deixa o começo aplicado: use IF [NOT] EXISTS para
 * poder rodar de novo. Não misture DO $$ … $$ com CONCURRENTLY no mesmo arquivo (a divisão por ";"
 * quebraria o bloco): use duas migrations.
 */
import { createHash } from 'node:crypto';

export const sha256 = (texto) => createHash('sha256').update(texto).digest('hex');

/** Remove comentários de linha (--) e de bloco. */
export function semComentarios(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((linha) => !linha.trim().startsWith('--'))
    .join('\n');
}

export const temConcurrently = (sql) => /\bCONCURRENTLY\b/i.test(semComentarios(sql));

/** Divide em statements (NÃO usar em arquivo com DO $$ … $$). */
export const dividirStatements = (sql) =>
  semComentarios(sql).split(';').map((s) => s.trim()).filter(Boolean);

/**
 * Compara os arquivos da pasta com o que o banco já registrou.
 * @param {string[]} arquivos  nomes dos .sql (qualquer ordem)
 * @param {Map<string,string>} aplicadas  nome → sha256 registrado
 * @param {(nome:string)=>string} [hashDoArquivo]  para detectar arquivo editado depois de aplicado
 */
export function planejar(arquivos, aplicadas, hashDoArquivo) {
  const ordenados = [...arquivos].sort();
  const existentes = new Set(ordenados);
  return {
    pendentes: ordenados.filter((f) => !aplicadas.has(f)),
    orfas: [...aplicadas.keys()].filter((f) => !existentes.has(f)).sort(),
    alteradas: hashDoArquivo
      ? ordenados.filter((f) => aplicadas.has(f) && aplicadas.get(f) !== hashDoArquivo(f))
      : [],
  };
}

/** Nome válido de migration: 4 dígitos, sublinhado, descrição em minúsculas. Ex.: 0003_permissoes.sql */
export const nomeValido = (nome) => /^\d{4}_[a-z0-9_]+\.sql$/.test(nome);

/** Campos de diagnóstico de um erro do Postgres. */
export function capturarForense(err) {
  const { position, internalPosition, internalQuery, where, detail, hint, schema, table, column, file, line, routine } = err;
  return { position, internalPosition, internalQuery, where, detail, hint, schema, table, column, file, line, routine };
}
