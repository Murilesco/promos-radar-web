// Gancho PreToolUse (Bash): bloqueia busca/leitura de shell sobre arquivo gigante (histórico .jsonl do
// Claude Code, logs). Motivo: um grep sobre um .jsonl de histórico chegou a 19 GB e apagou a tela de um PC
// de 16 GB. Alternativa segura: ferramenta Grep (ripgrep) com head_limit, ou tail/head.
// Para valer em todos os projetos do PC, registre também no ~/.claude/settings.json.
let entrada = '';
process.stdin.on('data', (c) => { entrada += c; });
process.stdin.on('end', () => {
  let cmd = '';
  try { cmd = JSON.parse(entrada)?.tool_input?.command ?? ''; } catch { process.exit(0); }
  const leitor = /\b(grep|egrep|fgrep|rg|sed|awk|cat|sort|uniq|wc|jq)\b/;
  const gigante = /\.jsonl\b|[\\/]\.claude[\\/]projects\b/i;
  // Partes separadas por | ; && || — basta uma parte combinar leitor + arquivo gigante.
  const partes = cmd.split(/\|\||&&|;|\|/);
  // O arquivo gigante pode estar num "cd" anterior: confere o comando inteiro.
  const ruim = gigante.test(cmd) && partes.some((p) => leitor.test(p) && !/^\s*(tail|head|ls)\b/.test(p));
  if (ruim) {
    process.stderr.write(
      'BLOQUEADO (memória do PC): busca de shell sobre histórico .jsonl/log pode consumir dezenas de GB. ' +
      'Use a ferramenta Grep com head_limit, ou tail/head para ver o fim de um log.\n'
    );
    process.exit(2);
  }
  process.exit(0);
});
