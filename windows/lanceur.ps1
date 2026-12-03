# MOTION Studio : lanceur Windows (appelé par l'icône du bureau, sans fenêtre noire).
# 1. Met l'application à jour depuis GitHub (si internet est là).
# 2. Démarre le moteur local.
# 3. Ouvre MOTION Studio dans sa propre fenêtre, comme une application.
# 4. Quand tu fermes la fenêtre, le moteur s'arrête.

$ErrorActionPreference = 'Continue'
$app = Split-Path -Parent $PSScriptRoot
$data = Join-Path $env:LOCALAPPDATA 'MOTION-Studio'
$url = 'http://localhost:3210'
New-Item -ItemType Directory -Force -Path $data | Out-Null
Set-Location $app
$env:GIT_TERMINAL_PROMPT = '0'
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

function Show-Splash([string]$text) {
  $f = New-Object Windows.Forms.Form
  $f.FormBorderStyle = 'None'; $f.StartPosition = 'CenterScreen'; $f.Size = New-Object Drawing.Size(420, 150)
  $f.BackColor = [Drawing.Color]::FromArgb(22, 24, 29); $f.TopMost = $true; $f.ShowInTaskbar = $true; $f.Text = 'MOTION Studio'
  $t = New-Object Windows.Forms.Label
  $t.Text = "MOTION Studio`n`n$text"; $t.ForeColor = [Drawing.Color]::White; $t.Font = New-Object Drawing.Font('Segoe UI', 12)
  $t.Dock = 'Fill'; $t.TextAlign = 'MiddleCenter'
  $f.Controls.Add($t); $f.Show(); [Windows.Forms.Application]::DoEvents()
  return $f
}

function Test-Up {
  try { Invoke-WebRequest "$url/api/projects" -UseBasicParsing -TimeoutSec 2 | Out-Null; return $true } catch { return $false }
}

$started = $null
if (-not (Test-Up)) {
  $splash = Show-Splash 'Démarrage…'
  # Mise à jour silencieuse (ignorée si pas d'internet).
  $before = (git rev-parse HEAD 2>$null)
  git fetch -q origin main 2>$null | Out-Null
  if ($LASTEXITCODE -eq 0) { git reset -q --hard origin/main 2>$null | Out-Null }
  $after = (git rev-parse HEAD 2>$null)
  if ($before -ne $after -or -not (Test-Path 'node_modules\ffmpeg-static\ffmpeg.exe') -or -not (Test-Path 'dist\web\index.html')) {
    $splash.Controls[0].Text = "MOTION Studio`n`nMise à jour en cours…`n(une à deux minutes)"; [Windows.Forms.Application]::DoEvents()
    & npm.cmd install --no-audit --no-fund *> (Join-Path $data 'installation.log')
    & npm.cmd run build *>> (Join-Path $data 'installation.log')
  }
  $splash.Controls[0].Text = "MOTION Studio`n`nDémarrage…"; [Windows.Forms.Application]::DoEvents()
  $log = Join-Path $data 'moteur.log'
  $started = Start-Process -FilePath 'cmd.exe' -ArgumentList "/c npm.cmd start > `"$log`" 2>&1" -WorkingDirectory $app -WindowStyle Hidden -PassThru
  for ($i = 0; $i -lt 90 -and -not (Test-Up); $i++) { Start-Sleep -Milliseconds 700; [Windows.Forms.Application]::DoEvents() }
  $splash.Close()
  if (-not (Test-Up)) {
    [Windows.Forms.MessageBox]::Show("MOTION Studio n'a pas pu démarrer.`nLe détail est dans :`n$log", 'MOTION Studio') | Out-Null
    exit 1
  }
}

# Fenêtre d'application (Edge en mode application, avec son propre profil).
$edge = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

if ($edge) {
  $winProfile = Join-Path $data 'fenetre'
  $win = Start-Process -FilePath $edge -ArgumentList "--app=$url", "--user-data-dir=`"$winProfile`"", '--window-size=1500,950', '--no-first-run' -PassThru
  $win.WaitForExit()
  # Laisse le temps à un éventuel second onglet de se fermer, puis arrête le moteur si on l'a lancé.
  Start-Sleep -Seconds 1
  if ($started) {
    Get-NetTCPConnection -LocalPort 3210 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
    Stop-Process -Id $started.Id -Force -ErrorAction SilentlyContinue
  }
} else {
  Start-Process $url
}
