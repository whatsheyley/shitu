param([switch]$WithXhs,[switch]$NoOpen,[int]$Port=8765)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $root
$env:PYTHONUTF8 = '1'
$python = (Get-Command python -CommandType Application | Select-Object -First 1).Source
function Test-ShituPort([int]$Number) {
    $c = New-Object System.Net.Sockets.TcpClient
    try { return $c.ConnectAsync('127.0.0.1',$Number).Wait(700) -and $c.Connected }
    catch { return $false } finally { $c.Dispose() }
}
if (Test-ShituPort $Port) {
    if (!$NoOpen) {
        $url = "http://127.0.0.1:$Port/"
        $existing = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 3
        if ($existing.Content.Contains('src="score.js"') -and $existing.Content.Contains('id="ncount"')) {
            Start-Process -FilePath $url
            return
        }
    }
    throw "Local port $Port is in use. Reopen the existing app or choose another port."
}
$child = $null
try {
    if ($WithXhs -and !(Test-ShituPort 18060)) {
        $folder = Join-Path (Split-Path $root -Parent) 'travel-agent from others\services\xhs'
        $exe = Join-Path $folder 'xiaohongshu-mcp-windows-amd64.exe'
        if (Test-Path -LiteralPath $exe) {
            $original = $env:LOCALAPPDATA
            try {
                $env:LOCALAPPDATA = Join-Path $folder 'local-data'
                $child = Start-Process -FilePath $exe -ArgumentList '-port','127.0.0.1:18060' -WorkingDirectory $folder -WindowStyle Hidden -PassThru
            } finally { $env:LOCALAPPDATA = $original }
        }
    }
    $params = @('-c',"from app.server import serve; serve($Port)")
    if (!$NoOpen) { $params += '--open' }
    & $python @params
} finally {
    if ($child -and !$child.HasExited) { Stop-Process -Id $child.Id }
}
