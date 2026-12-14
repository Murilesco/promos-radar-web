// Terminais de tarefa: atende pedidos deixados pela orquestradora em ~/.modelo-tarefas
// (ou na pasta da variável de ambiente MODELO_TAREFAS_DIR).
//   abrir/<N>.json   → abre a aba «Tarefa #N» (só na janela cujo repositório é o campo «repo» do pedido)
//   fechar/<N>.json  → fecha a aba «Tarefa #N» pelo próprio VS Code (sem alerta de «código de saída -1»)
//   recarregar       → recarrega esta janela (para aplicar uma versão nova desta extensão)
// Instalação: node ferramentas/terminais/empacotar-extensao.mjs e depois code --install-extension <arquivo .vsix>
// (copiar a pasta à mão para ~/.vscode/extensions não funciona: o VS Code só carrega o que está registrado).
const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const os = require('os');

const RAIZ = process.env.MODELO_TAREFAS_DIR || path.join(os.homedir(), '.modelo-tarefas');
const FILA = path.join(RAIZ, 'abrir');
const FECHAR = path.join(RAIZ, 'fechar');
const RECARREGAR = path.join(RAIZ, 'recarregar');
const PREFIXO = 'Tarefa #';

const normalizar = (p) => path.resolve(p).toLowerCase();

function pastasDaJanela() {
  return (vscode.workspace.workspaceFolders || []).map((f) => normalizar(f.uri.fsPath));
}

function atender() {
  let arquivos;
  try {
    arquivos = fs.readdirSync(FILA).filter((a) => a.endsWith('.json'));
  } catch {
    return;
  }
  const minhas = pastasDaJanela();
  for (const arquivo of arquivos) {
    const caminho = path.join(FILA, arquivo);
    let pedido;
    try {
      pedido = JSON.parse(fs.readFileSync(caminho, 'utf8').replace(/^﻿/, ''));
    } catch {
      continue;
    }
    // Pedido de outro repositório fica para a janela dele.
    // A janela pode estar aberta no próprio repositório ou numa pasta acima dele (vários projetos juntos).
    const repo = pedido.repo ? normalizar(pedido.repo) : '';
    if (!repo || !minhas.some((m) => repo === m || repo.startsWith(m + path.sep))) continue;
    try {
      fs.unlinkSync(caminho);
    } catch {
      continue; // outra janela já atendeu
    }
    // Não leva a tela para a aba nova: o dono fica na orquestradora.
    vscode.window.createTerminal({
      name: `${PREFIXO}${pedido.numero}`,
      cwd: pedido.pasta,
      shellPath: 'powershell.exe',
      shellArgs: ['-NoExit', '-ExecutionPolicy', 'Bypass', '-File', pedido.script],
    });
  }
}

function fechar() {
  let arquivos;
  try {
    arquivos = fs.readdirSync(FECHAR).filter((a) => a.endsWith('.json'));
  } catch {
    return;
  }
  for (const arquivo of arquivos) {
    const numero = path.basename(arquivo, '.json');
    const abas = vscode.window.terminals.filter((t) => t.name === `${PREFIXO}${numero}`);
    if (abas.length === 0) continue; // a aba está em outra janela
    try {
      fs.unlinkSync(path.join(FECHAR, arquivo));
    } catch {
      continue;
    }
    abas.forEach((t) => t.dispose());
  }
}

function recarregar() {
  try {
    fs.unlinkSync(RECARREGAR);
  } catch {
    return;
  }
  vscode.commands.executeCommand('workbench.action.reloadWindow');
}

function activate(context) {
  if (pastasDaJanela().length === 0) return;
  fs.mkdirSync(FILA, { recursive: true });
  fs.mkdirSync(FECHAR, { recursive: true });
  const observadores = [
    fs.watch(RAIZ, (_e, nome) => { if (nome === 'recarregar') setTimeout(recarregar, 300); }),
    fs.watch(FILA, () => setTimeout(atender, 300)),
    fs.watch(FECHAR, () => setTimeout(fechar, 300)),
  ];
  observadores.forEach((o) => context.subscriptions.push({ dispose: () => o.close() }));
  atender();
  fechar();
}

module.exports = { activate, deactivate() {} };
