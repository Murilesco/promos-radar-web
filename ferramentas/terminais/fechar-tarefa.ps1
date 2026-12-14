# Fecha o terminal de uma tarefa e apaga a cópia de trabalho (worktree), na hora, sem guardar a pasta.
# Uso: powershell -NoProfile -File fechar-tarefa.ps1 -Numero 12 -Repo C:\caminho\do\repo
# Antes de rodar: o relatório de encerramento tem que existir (<Base>\relatorios\tarefa-<N>.md).
# Para por conta própria (sem apagar nada) se a cópia tiver mudança não salva ou commit fora da main;
# use -Forcar só depois de olhar o que é.
param(
    [Parameter(Mandatory = $true)][string]$Numero,
    [Parameter(Mandatory = $true)][string]$Repo,
    [string]$Base = (Join-Path $HOME '.modelo-tarefas'),
    [switch]$SemRelatorio,
    [switch]$Forcar
)

$ErrorActionPreference = 'Stop'
if ($Numero -notmatch '^[A-Za-z0-9-]+$') { throw "número de tarefa inválido: $Numero" }
$Repo = (Resolve-Path $Repo).Path
$vagaDaTarefa = Join-Path $Base "vagas\$Numero.txt"
$pasta = if (Test-Path $vagaDaTarefa) { (Get-Content $vagaDaTarefa -Raw).Trim() } else { "$Repo-tarefa-$Numero" }
$branch = "tarefa/$Numero"

# 1. Relatório de encerramento primeiro
$relatorio = Join-Path $Base "relatorios\tarefa-$Numero.md"
if (-not $SemRelatorio -and -not (Test-Path $relatorio)) {
    throw "Falta o relatório de encerramento: $relatorio. Peça ao terminal antes de fechar."
}

# 2. Cópia limpa e sem commit fora da main
if ((Test-Path $pasta) -and -not $Forcar) {
    git -C $Repo fetch origin main --quiet
    $sujo = git -C $pasta status --porcelain
    $fora = git -C $pasta log HEAD --not origin/main --oneline
    if ($sujo) { throw "A cópia tem mudança não salva:`n$sujo`nOlhe antes; para apagar mesmo assim use -Forcar." }
    if ($fora) { throw "A cópia tem commit que não está na main:`n$fora`nO PR foi juntado? Para apagar mesmo assim use -Forcar." }
}

# 3. Fechar a aba pelo próprio VS Code (a extensão atende <Base>\fechar\<N>.json)
$fechar = Join-Path $Base 'fechar'
New-Item -ItemType Directory -Force $fechar | Out-Null
[IO.File]::WriteAllText((Join-Path $fechar "$Numero.json"), '{}', (New-Object System.Text.UTF8Encoding($false)))
Start-Sleep -Seconds 2

# 4. Encerrar processos que ainda usam a pasta (app de teste, node, ssh…)
$alvo = [regex]::Escape($pasta)
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match $alvo } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

# 5. Apagar dependências, a worktree e a branch
if (Test-Path "$pasta\node_modules") { Remove-Item -LiteralPath "$pasta\node_modules" -Recurse -Force -Confirm:$false }
if (Test-Path $pasta) {
    git -C $Repo worktree remove --force $pasta
    # Logo depois de fechar a aba, o Windows ainda segura a pasta por alguns segundos: tenta de novo.
    foreach ($tentativa in 1..5) {
        if (-not (Test-Path $pasta)) { break }
        try { Remove-Item -LiteralPath $pasta -Recurse -Force -Confirm:$false -ErrorAction Stop }
        catch { if ($tentativa -eq 5) { throw "Não consegui apagar $pasta (ainda em uso): $_" }; Start-Sleep -Seconds 3 }
    }
}
git -C $Repo worktree prune
if (git -C $Repo branch --list $branch) { git -C $Repo branch -D $branch | Out-Null }

# 6. Restos do pedido de abertura
Remove-Item -LiteralPath (Join-Path $Base "scripts\dentro-$Numero.ps1"), (Join-Path $Base "scripts\prompt-$Numero.txt"), $vagaDaTarefa -ErrorAction SilentlyContinue

$livre = [math]::Round((Get-PSDrive C).Free / 1GB, 1)
"Tarefa #$Numero fechada: pasta e branch apagadas. Disco livre: $livre GB."
