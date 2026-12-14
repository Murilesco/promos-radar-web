// Gancho PreCompact: carimba o estado do trabalho antes da conversa ser resumida.
//
// POR QUE
// Quando o contexto enche, a conversa vira um resumo, e o que se perde primeiro é o estado
// operacional: em que branch estamos, o que está sem commit, que pasta de trabalho
// (worktree) está ativa. Este gancho injeta o estado bruto, do git, no momento do corte.
//
// Só aconselha; sai com 0 sempre e falha em silêncio.
import { execSync } from 'node:child_process';

const git = (cmd) => {
  try {
    return execSync(`git ${cmd}`, { encoding: 'utf8', timeout: 4000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};

try {
  const branch = git('branch --show-current');
  const sujo = git('status --porcelain').split('\n').filter(Boolean);
  const ultimo = git('log --oneline -1');
  const conflitos = sujo.filter((l) => l.startsWith('UU') || l.startsWith('AA'));
  const linhas = [
    '📌 Estado do trabalho na hora da compactação (bruto, do git; não confie na memória do resumo):',
    `   branch: ${branch || '(desconhecida)'} · último commit: ${ultimo || '—'}`,
    `   sem commit: ${sujo.length} arquivo(s)${sujo.length ? ` — ${sujo.slice(0, 6).map((l) => l.slice(3)).join(', ')}${sujo.length > 6 ? '…' : ''}` : ''}`,
  ];
  if (conflitos.length) linhas.push(`   ⚠️ JUNÇÃO (merge) POR RESOLVER em ${conflitos.length} arquivo(s): ${conflitos.map((l) => l.slice(3)).join(', ')}`);
  linhas.push('   Antes de commitar depois daqui: confirme a branch com `git branch --show-current`.');
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreCompact', additionalContext: linhas.join('\n') },
  }));
} catch {
  // silêncio: nunca derrubar a compactação
}
process.exit(0);
