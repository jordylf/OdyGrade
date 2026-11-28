# OdyGrade for DaVinci Resolve - installer (Windows). No admin rights needed on a normal PC.
# Works from the unzipped release folder (plugin folder next to this script) or from the repo
# (resolve/installer, using release/OdyGrade-Resolve after `node tools/resolve.cjs`).
# -ResolveSupport / -BackupRoot / -PackageRoot / -TestSkipResolveCheck exist for automated tests only.
param(
  [string]$ResolveSupport = (Join-Path $env:ProgramData 'Blackmagic Design\DaVinci Resolve\Support'),
  [string]$BackupRoot = (Join-Path $env:LOCALAPPDATA 'OdyGrade'),
  [string]$PackageRoot,
  [switch]$TestSkipResolveCheck
)
$ErrorActionPreference = 'Stop'
$id = 'com.odyworks.odygrade.resolve'
function Stop-Friendly($m) { Write-Host ''; Write-Host $m -ForegroundColor Yellow; Write-Host 'Nothing was changed.'; exit 1 }
try {
  if (-not $TestSkipResolveCheck -and (Get-Process Resolve -ErrorAction SilentlyContinue)) {
    Stop-Friendly 'DaVinci Resolve is open. Please save your work, close Resolve completely, then run this installer again.'
  }
  # Find the plugin folder: next to this script (zip), or the repo's staged folder (dev).
  if (-not $PackageRoot) {
    $PackageRoot = $PSScriptRoot
    if (-not (Test-Path -LiteralPath (Join-Path $PackageRoot $id))) {
      $PackageRoot = Join-Path $PSScriptRoot '..\..\release\OdyGrade-Resolve'
    }
  }
  $src = Join-Path $PackageRoot $id
  if (-not (Test-Path -LiteralPath (Join-Path $src 'manifest.xml'))) {
    Stop-Friendly "Cannot find the plugin folder '$id' next to this installer. Please unzip the whole package first and run Install.cmd from inside it."
  }
  $dctlSrc = Join-Path $src 'OdyFilm.dctl'
  if (-not (Test-Path -LiteralPath $dctlSrc)) { Stop-Friendly 'OdyFilm.dctl is missing from the package. Please download the package again.' }
  # Blackmagic's own runtime file; it is never shipped in our zip.
  $sdkNode = Join-Path $ResolveSupport 'Developer\Workflow Integrations\Examples\SamplePlugin\WorkflowIntegration.node'
  if (-not (Test-Path -LiteralPath $sdkNode)) {
    Stop-Friendly ("DaVinci Resolve's Workflow Integration SDK file was not found:`n  $sdkNode`nMake sure DaVinci Resolve Studio 21.1 or newer is installed (it includes this file), then try again.")
  }
  $pluginDest = Join-Path $ResolveSupport "Workflow Integration Plugins\$id"
  $lutDir = Join-Path $ResolveSupport 'LUT\OdyGrade'
  $dctlDest = Join-Path $lutDir 'OdyFilm.dctl'

  Write-Host 'Installing OdyGrade for DaVinci Resolve...'
  # Back up whatever we are about to overwrite (plugin folder incl. its DRX, and the DCTL).
  $backup = Join-Path $BackupRoot ('resolve-backup-' + (Get-Date -Format yyyyMMdd-HHmmss))
  if (Test-Path -LiteralPath $pluginDest) {
    New-Item -ItemType Directory -Force -Path $backup | Out-Null
    Copy-Item -LiteralPath $pluginDest -Destination (Join-Path $backup $id) -Recurse
    Remove-Item -LiteralPath $pluginDest -Recurse -Force
    Write-Host "Backed up old plugin to: $(Join-Path $backup $id)"
  }
  if (Test-Path -LiteralPath $dctlDest) {
    New-Item -ItemType Directory -Force -Path $backup | Out-Null
    Copy-Item -LiteralPath $dctlDest -Destination (Join-Path $backup 'OdyFilm.dctl')
    Write-Host "Backed up old film DCTL to: $(Join-Path $backup 'OdyFilm.dctl')"
  }
  New-Item -ItemType Directory -Force -Path (Split-Path $pluginDest) | Out-Null
  Copy-Item -LiteralPath $src -Destination $pluginDest -Recurse
  Copy-Item -LiteralPath $sdkNode -Destination (Join-Path $pluginDest 'WorkflowIntegration.node') -Force
  New-Item -ItemType Directory -Force -Path $lutDir | Out-Null
  Copy-Item -LiteralPath $dctlSrc -Destination $dctlDest -Force
  Write-Host "Wrote plugin:    $pluginDest"
  Write-Host "Wrote film DCTL: $dctlDest"
  if (Test-Path -LiteralPath (Join-Path $pluginDest 'OdyGrade.drx')) { Write-Host "Wrote node template: $(Join-Path $pluginDest 'OdyGrade.drx')" }
  Write-Host ''
  Write-Host 'Done. Next steps:' -ForegroundColor Green
  Write-Host '  1. Open DaVinci Resolve and a project (colour science: DaVinci YRGB).'
  Write-Host '  2. Preferences > System > General > "External scripting using" = Local (first time only).'
  Write-Host '  3. Workspace > Workflow Integrations > OdyGrade'
} catch {
  Write-Host ''
  Write-Host "Install failed: $($_.Exception.Message)" -ForegroundColor Yellow
  if ($_.Exception -is [System.UnauthorizedAccessException] -or $_.Exception.Message -match 'denied') { Write-Host 'Windows would not let this installer write there. Try again: right-click Install.cmd and choose "Run as administrator".' }
  exit 1
}
