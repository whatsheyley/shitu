# Windows PowerShell
$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = '拾途 | 本机密钥设置'
$folder = Join-Path $env:LOCALAPPDATA 'myTravelAgent\keys'
[void][System.IO.Directory]::CreateDirectory($folder)
Write-Host '拾途 · 本机密钥设置' -ForegroundColor Cyan
Write-Host '只粘贴密钥本身，按回车确认。直接回车可跳过或保留旧值。'
Write-Host '每一项分别使用 Windows 当前账户加密，存放在项目目录外。'
Write-Host '注意 JS Key 用于浏览器加载地图。其余三项只在后端使用。'
Write-Host '高德控制台  https://console.amap.com/'
Write-Host 'DeepSeek    https://platform.deepseek.com/api_keys'
$fields = [ordered]@{
    AMAP_WEB_KEY = '1/4  高德 Web 服务 Key'
    AMAP_JS_KEY = '2/4  高德 Web 端 JS API Key'
    AMAP_SECURITY_CODE = '3/4  高德 JS 配套安全密钥'
    DEEPSEEK_API_KEY = '4/4  DeepSeek API Key'
}
foreach ($key in $fields.Keys) {
    $file = Join-Path $folder ($key + '.dpapi')
    $value = Read-Host -AsSecureString -Prompt $fields[$key]
    try {
        if ($value.Length -gt 0) {
            $cipher = ConvertFrom-SecureString -SecureString $value
            [System.IO.File]::WriteAllText($file, $cipher, [Text.Encoding]::ASCII)
            Write-Host '已加密保存' -ForegroundColor Green
        } elseif (Test-Path -LiteralPath $file) {
            Write-Host '已保留旧值'
        } else {
            Write-Host '本项暂未配置'
        }
    } finally { $value.Dispose() }
}
Write-Host '录入结束。刷新拾途页面以读取新配置。' -ForegroundColor Cyan
[void](Read-Host '按回车关闭窗口')
