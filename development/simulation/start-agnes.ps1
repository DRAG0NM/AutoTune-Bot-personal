param(
    [string]$AghCli = '/home/drag0nm/agh/packages/cli/dist/local/agnes.mjs',
    [string]$Distro = 'Ubuntu-24.04',
    [string]$Profile = 'local-dev',
    [ValidateRange(1,65535)][int]$Port = 4177,
    [switch]$CheckOnly
)
$ErrorActionPreference = 'Stop'
$taskWorkspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../..'))
$taskEntry = Join-Path $taskWorkspace 'autotune-public/启动调参助手.ps1'
if (-not (Test-Path -LiteralPath $taskEntry -PathType Leaf)) { throw "找不到公开工程入口：$taskEntry" }
& $taskEntry -AghCli $AghCli -Distro $Distro -Profile $Profile -Port $Port -CheckOnly:$CheckOnly
