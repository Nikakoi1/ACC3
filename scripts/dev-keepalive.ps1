<#
  @constitution-meta
  @version: 1.0.0
  @context: frontend
  @principles: ["clarity-over-complexity", "security-access-control"]
  @standards: ["wcag-aa-accessibility", "comprehensive-error-handling"]
  @last-updated: 2025-09-23
#>

param(
  [int]$Port = 3001
)

function Test-PortListening {
  param([int]$Port)
  try {
    $net = netstat -ano | Select-String -Pattern ":$Port"
    return $null -ne $net
  } catch {
    return $false
  }
}

Write-Host "[keepalive] Watching port $Port. Will (re)start Next.js dev if not listening." -ForegroundColor Cyan

while ($true) {
  if (-not (Test-PortListening -Port $Port)) {
    Write-Host "[keepalive] Port $Port free. Starting: npm run dev -- -p $Port" -ForegroundColor Green
    try {
      # Start the process and wait for it to exit; if it exits, loop restarts it
      $psi = New-Object System.Diagnostics.ProcessStartInfo
      $psi.FileName = "npm"
      $psi.Arguments = "run dev -- -p $Port"
      $psi.UseShellExecute = $true
      $proc = [System.Diagnostics.Process]::Start($psi)
      $proc.WaitForExit()
      Write-Host "[keepalive] Dev server exited with code $($proc.ExitCode). Restarting in 3s..." -ForegroundColor Yellow
      Start-Sleep -Seconds 3
    } catch {
      Write-Host "[keepalive] Failed to start dev server: $($_.Exception.Message). Retrying in 3s..." -ForegroundColor Red
      Start-Sleep -Seconds 3
    }
  } else {
    # Already running; check again shortly
    Start-Sleep -Seconds 3
  }
}