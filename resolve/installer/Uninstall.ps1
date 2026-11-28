# OdyGrade for DaVinci Resolve - uninstaller. Removes only OdyGrade's own files.
# -Yes / -DeleteLuts answer the prompts for automated tests; -ResolveSupport / -TestSkipResolveCheck likewise.
param(
  [string]$ResolveSupport = (Join-Path $env:ProgramData 'Blackmagic Design\DaVinci Resolve\Support'),
  [switch]$Yes,
  [switch]$DeleteLuts,
  [switch]$TestSkipResolveCheck
)
$ErrorActionPreference = 'Stop'
$id = 'com.odyworks.odygrade.resolve'
try {
  if (-not $TestSkipResolveCheck -and (Get-Process Resolve -ErrorAction SilentlyContinue)) {
    Write-Host 'DaVinci Resolve is open. Please close Resolve completely, then run this uninstaller again.' -ForegroundColor Yellow
    Write-Host 'Nothing was changed.'; exit 1
  }
  $plugin = Join-Path $ResolveSupport "Workflow Integration Plugins\$id"
  $lutDir = Join-Path $ResolveSupport 'LUT\OdyGrade'
  $dctl = Join-Path $lutDir 'OdyFilm.dctl'
  Write-Host 'This will remove:'
  Write-Host "  $plugin"
  Write-Host "  $dctl"
  if ($Yes) { $ok = $true } else { $ok = ((Read-Host 'Type y to continue') -eq 'y') }
  if (-not $ok) { Write-Host 'Cancelled. Nothing was changed.'; exit 0 }
  foreach ($p in @($plugin, $dctl)) {
    if (Test-Path -LiteralPath $p) { Remove-Item -LiteralPath $p -Recurse -Force; Write-Host "Removed: $p" } else { Write-Host "Not found (skipped): $p" }
  }
  # Generated LUTs are separate: clips graded with OdyGrade still point at them.
  $cubes = @(); if (Test-Path -LiteralPath $lutDir) { $cubes = @(Get-ChildItem -LiteralPath $lutDir -Filter '*.cube' -File) }
  if ($cubes.Count -gt 0) {
    Write-Host ''
    Write-Host "Found $($cubes.Count) generated .cube LUT file(s) in $lutDir" -ForegroundColor Yellow
    Write-Host 'WARNING: clips graded with OdyGrade use these LUTs. If you delete them, those clips will lose their grade.'
    if ($DeleteLuts) { $del = $true } elseif ($Yes) { $del = $false } else { $del = ((Read-Host 'Also delete these LUT files? Type y to delete [default: No]') -eq 'y') }
    if ($del) { foreach ($c in $cubes) { Remove-Item -LiteralPath $c.FullName -Force; Write-Host "Removed: $($c.FullName)" } }
    else { Write-Host 'Kept the LUT files.' }
  }
  if ((Test-Path -LiteralPath $lutDir) -and -not (Get-ChildItem -LiteralPath $lutDir -Force)) { Remove-Item -LiteralPath $lutDir; Write-Host "Removed empty folder: $lutDir" }
  Write-Host ''; Write-Host 'OdyGrade was uninstalled. Restart DaVinci Resolve if you open it again.' -ForegroundColor Green
} catch {
  Write-Host "Uninstall failed: $($_.Exception.Message)" -ForegroundColor Yellow
  if ($_.Exception.Message -match 'denied|Unauthorized') { Write-Host 'Try again: right-click Uninstall.cmd and choose "Run as administrator".' }
  exit 1
}
