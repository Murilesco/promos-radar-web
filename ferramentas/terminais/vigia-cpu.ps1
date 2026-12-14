# Vigia de CPU. Imprime uma linha (aviso) quando:
#  (a) a CPU total fica >= 90% em 2 medições seguidas; ou
#  (b) um programa DE FORA do trabalho usa >= 35% em 2 medições seguidas (para o dono decidir se encerra).
# Rode em segundo plano na orquestradora; cada linha impressa é um aviso.
param([int]$Nucleos = [Environment]::ProcessorCount)
$nossos = @('node','Code','claude','powershell','pwsh','git','bash','sh','ssh','ssh-agent','conhost','msedgewebview2','Idle','System','chrome-headless-shell','chrome','npm')
$alto = 0
$foraAnterior = @{}
$avisados = @{}
while ($true) {
    $a = Get-Process | Select-Object Id, Name, CPU
    Start-Sleep -Seconds 5
    $b = Get-Process | Select-Object Id, Name, CPU, Path
    $tot = 0
    $top = @{}
    $porId = @{}
    foreach ($p in $b) {
        $o = $a | Where-Object Id -eq $p.Id
        if ($o -and $p.CPU -and $o.CPU) {
            $v = (($p.CPU - $o.CPU) / 5) / $Nucleos * 100
            $tot += $v
            $top[$p.Name] = $top[$p.Name] + $v
            $porId[$p.Id] = @{ Nome = $p.Name; Pct = $v; Path = $p.Path }
        }
    }
    if ($tot -ge 90) { $alto++ } else { $alto = 0 }
    if ($alto -eq 2) {
        $t = ($top.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 3 | ForEach-Object { $_.Key + '=' + [math]::Round($_.Value) + '%' }) -join ', '
        [Console]::WriteLine('CPU ' + [math]::Round($tot) + '% por 2 medicoes seguidas: ' + $t)
        [Console]::Out.Flush()
    }
    $foraAgora = @{}
    foreach ($id in $porId.Keys) {
        $x = $porId[$id]
        if ($nossos -notcontains $x.Nome -and $x.Pct -ge 35) {
            $foraAgora[$id] = $true
            if ($foraAnterior.ContainsKey($id) -and -not $avisados.ContainsKey($id)) {
                $avisados[$id] = $true
                [Console]::WriteLine('PROGRAMA DE FORA pesado: ' + $x.Nome + ' (PID ' + $id + ') usando ' + [math]::Round($x.Pct) + '% da CPU ha 2 medicoes. Caminho: ' + $x.Path)
                [Console]::Out.Flush()
            }
        }
    }
    $foraAnterior = $foraAgora
    Start-Sleep -Seconds 25
}
