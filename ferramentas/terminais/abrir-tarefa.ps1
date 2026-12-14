# Abre uma tarefa num terminal novo DENTRO da janela do VS Code do repositório: cópia separada do código
# (worktree) + Claude Code já trabalhando. Quem cria a aba é a extensão local (extensao-vscode/), que atende
# os pedidos deixados em <Base>\abrir\.
# Uso:
#   powershell -NoProfile -File abrir-tarefa.ps1 -Numero 12 -Repo C:\caminho\do\repo -Orquestradora "<nome no ListAgents>"
# Retomar um terminal que morreu (reinício do PC), com a conversa anterior:
#   ... -Retomar <id da conversa (.jsonl)>   (tem que ser a MESMA pasta onde a conversa nasceu)
# -Pasta <caminho>: terminal sem worktree própria (roda numa pasta já existente).
# -Modelo: modelo do terminal (padrão sonnet; veja docs/guias/jeito-de-trabalhar.md, divisão de modelos).
param(
    [Parameter(Mandatory = $true)][string]$Numero,
    [Parameter(Mandatory = $true)][string]$Repo,
    [Parameter(Mandatory = $true)][string]$Orquestradora,
    [string]$Retomar,
    [string]$Pasta,
    [string]$Base = (Join-Path $HOME '.modelo-tarefas'),
    [string]$Modelo = 'sonnet'
)

$ErrorActionPreference = 'Stop'
if ($Numero -notmatch '^[A-Za-z0-9-]+$') { throw "número de tarefa inválido: $Numero" }
$Repo = (Resolve-Path $Repo).Path
$branch = "tarefa/$Numero"
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$fila = Join-Path $Base 'abrir'
$scripts = Join-Path $Base 'scripts'
$vagas = Join-Path $Base 'vagas'
New-Item -ItemType Directory -Force $fila, $scripts, $vagas | Out-Null

# Pasta da cópia: uma das 3 VAGAS fixas (<repo>-vaga-1..3), reaproveitadas entre tarefas. O Claude pergunta
# «confiar nesta pasta?» só na primeira vez de cada caminho; com nome fixo, o dono aprova 3 vezes e nunca mais.
$vagaDaTarefa = Join-Path $vagas "$Numero.txt"
if ($Pasta) { $pasta = $Pasta }
elseif (Test-Path $vagaDaTarefa) { $pasta = (Get-Content $vagaDaTarefa -Raw).Trim() }
elseif (Test-Path "$Repo-tarefa-$Numero") { $pasta = "$Repo-tarefa-$Numero" }  # aberta antes das vagas
else {
    $pasta = 1..3 | ForEach-Object { "$Repo-vaga-$_" } | Where-Object { -not (Test-Path $_) } | Select-Object -First 1
    if (-not $pasta) { throw "As 3 vagas de $Repo estão ocupadas. Feche uma tarefa (fechar-tarefa.ps1) antes." }
    Set-Content -Path $vagaDaTarefa -Value $pasta -Encoding UTF8
}

# Cópia separada do código a partir da main mais nova
git -C $Repo fetch origin main --quiet
if (-not (Test-Path $pasta)) {
    git -C $Repo worktree add $pasta -b $branch origin/main
}

# Variáveis de ambiente do repositório principal: sem elas o build do terminal quebra. Copia sem LER o
# conteúdo (Copy-Item), só se o arquivo existe, ainda não está na vaga e o git o ignora (nunca copia arquivo versionado).
foreach ($nomeEnv in '.env.local', '.env') {
    $origemEnv = Join-Path $Repo $nomeEnv
    $destinoEnv = Join-Path $pasta $nomeEnv
    if (-not (Test-Path $origemEnv) -or (Test-Path $destinoEnv)) { continue }
    git -C $Repo check-ignore -q $nomeEnv
    if ($LASTEXITCODE -eq 0) { Copy-Item $origemEnv $destinoEnv; "Copiado $nomeEnv para a vaga." }
    else { Write-Warning "$nomeEnv não foi copiado: o git não o ignora (confira o .gitignore)." }
}

$dentro = Join-Path $scripts "dentro-$Numero.ps1"
if ($Retomar) {
    if ($Retomar -notmatch '^[0-9a-f-]{36}$') { throw "id de conversa inválido: $Retomar" }
    "claude --model $Modelo --permission-mode auto --resume $Retomar" | Set-Content -Path $dentro -Encoding UTF8
} else {
    # Instrução inicial. SEM aspas duplas no texto: o PowerShell corta o argumento na aspa.
    $prompt = (Get-Content (Join-Path $aqui 'prompt-tarefa.txt') -Raw -Encoding UTF8).
        Replace('{N}', "$Numero").Replace('{ORQ}', $Orquestradora).Replace('{BASE}', $Base)
    if ($prompt.Contains('"')) { throw 'prompt-tarefa.txt não pode ter aspas duplas (use aspas simples ou «»).' }
    $promptFile = Join-Path $scripts "prompt-$Numero.txt"
    Set-Content -Path $promptFile -Value $prompt -Encoding UTF8
    # Mesmo modo de permissão da orquestradora (auto): modo diferente retém as mensagens entre sessões.
    "claude --model $Modelo --permission-mode auto (Get-Content '$promptFile' -Raw -Encoding UTF8)" |
        Set-Content -Path $dentro -Encoding UTF8
}

# Pedido para a extensão abrir a aba «Tarefa #N» na janela deste repositório
$json = @{ numero = $Numero; pasta = $pasta; script = $dentro; repo = $Repo } | ConvertTo-Json
[IO.File]::WriteAllText((Join-Path $fila "$Numero.json"), $json, (New-Object System.Text.UTF8Encoding($false)))
"Pedido deixado: tarefa #$Numero em $pasta (branch $branch)."
