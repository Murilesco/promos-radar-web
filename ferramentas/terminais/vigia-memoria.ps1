# Vigia de memória do PC. Roda a cada minuto por uma tarefa agendada (via vigia-memoria.vbs, sem janela).
# Encerra processo de busca/script que passar do limite antes que o PC fique sem memória e a tela apague
# (já aconteceu: um grep sobre histórico .jsonl chegou a 19 GB). Tudo o que fizer fica anotado no log.
# -SoPid: só para o teste (contraprova): restringe a um processo e não toca nos outros.
param(
    [double]$limiteGB = 4,
    [int]$SoPid = 0,
    [string]$Base = (Join-Path $HOME '.modelo-tarefas')
)
$nomes = 'grep', 'egrep', 'rg', 'sed', 'awk', 'cat', 'find', 'sort', 'jq', 'node', 'python', 'python3', 'tsc'
New-Item -ItemType Directory -Force $Base | Out-Null
$log = Join-Path $Base 'vigia-memoria.log'

Get-Process -Name $nomes -ErrorAction SilentlyContinue |
    Where-Object { (-not $SoPid -or $_.Id -eq $SoPid) -and $_.PrivateMemorySize64 -gt ($limiteGB * 1GB) } |
    ForEach-Object {
        $gb = [math]::Round($_.PrivateMemorySize64 / 1GB, 1)
        $cmd = (Get-CimInstance Win32_Process -Filter "ProcessId=$($_.Id)" -ErrorAction SilentlyContinue).CommandLine
        Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue
        $linha = '{0:yyyy-MM-dd HH:mm:ss}  ENCERRADO {1} (PID {2}) com {3} GB  ::  {4}' -f (Get-Date), $_.Name, $_.Id, $gb, $cmd
        Add-Content -Path $log -Value $linha -Encoding UTF8
    }

# Aviso precoce: memória livre abaixo de 1,5 GB fica anotada (sem encerrar nada), para investigar depois.
$os = Get-CimInstance Win32_OperatingSystem
if ($os.FreePhysicalMemory -lt 1.5MB) {
    $top = Get-Process | Sort-Object PrivateMemorySize64 -Descending | Select-Object -First 3 |
        ForEach-Object { '{0} {1:N1} GB' -f $_.Name, ($_.PrivateMemorySize64 / 1GB) }
    Add-Content -Path $log -Value ('{0:yyyy-MM-dd HH:mm:ss}  AVISO memória livre {1:N1} GB; maiores: {2}' -f (Get-Date), ($os.FreePhysicalMemory / 1MB), ($top -join ', ')) -Encoding UTF8
}
