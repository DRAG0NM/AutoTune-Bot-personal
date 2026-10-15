param([switch]$CheckOnly, [ValidateRange(1,65535)][int]$Port = 4177)
$taskLauncher = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../../autotune-public/tools/start-live-agnes.ps1'))
& $taskLauncher -AghCli '/home/drag0nm/agh/packages/cli/dist/local/agnes.mjs' -Distro 'Ubuntu-24.04' -Port $Port -CheckOnly:$CheckOnly
