# Limpeza de disco. Apaga SÓ: cópias antigas do Claude Code (programa, versões e extensões do VS Code,
# mantendo a mais nova) e arquivos temporários com mais de 2 dias. Arquivo em uso é pulado, sem erro.
# Rodar ao fechar cada terminal de tarefa e quando o disco ficar abaixo de 5 GB.
$ErrorActionPreference = 'SilentlyContinue'
$antes = (Get-PSDrive C).Free
$pulados = 0

function Remove-Seguro($caminho) {
    try { Remove-Item -LiteralPath $caminho -Recurse -Force -Confirm:$false -ErrorAction Stop }
    catch { $script:pulados++ }
}

# 1. Cópias antigas do programa claude.exe deixadas pelas atualizações
Get-ChildItem "$env:USERPROFILE\.local\bin" -Filter 'claude.exe.old.*' -File | ForEach-Object { Remove-Seguro $_.FullName }

# 2. Versões antigas do Claude Code (mantém a mais nova)
$pastaVersoes = "$env:USERPROFILE\.local\share\claude\versions"
if (Test-Path $pastaVersoes) {
    Get-ChildItem $pastaVersoes |
        Sort-Object { try { [version]$_.Name } catch { [version]'0.0' } } -Descending |
        Select-Object -Skip 1 | ForEach-Object { Remove-Seguro $_.FullName }
}

# 3. Extensões antigas do Claude Code no VS Code (mantém a mais nova)
Get-ChildItem "$env:USERPROFILE\.vscode\extensions" -Directory -Filter 'anthropic.claude-code-*' |
    Sort-Object { try { [version]($_.Name -replace '^anthropic\.claude-code-([\d\.]+)-.*$', '$1') } catch { [version]'0.0' } } -Descending |
    Select-Object -Skip 1 | ForEach-Object { Remove-Seguro $_.FullName }

# 4. Temporários com mais de 2 dias (a pasta 'claude' do Temp fica: tem o rascunho das sessões abertas)
Get-ChildItem $env:TEMP -Force | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-2) -and $_.Name -ne 'claude' } |
    ForEach-Object { Remove-Seguro $_.FullName }

$liberado = [math]::Round(((Get-PSDrive C).Free - $antes) / 1GB, 2)
$livre = [math]::Round((Get-PSDrive C).Free / 1GB, 1)
"Limpeza: liberados $liberado GB; livre agora $livre GB; $pulados item(ns) em uso pulado(s)."
