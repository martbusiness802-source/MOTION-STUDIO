@echo off
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=[IO.File]::ReadAllText('%~f0',[Text.Encoding]::UTF8); iex ($s.Substring($s.IndexOf([char]10, $s.IndexOf('#PS#'+'START'))+1))"
exit /b
#PS#START
$ErrorActionPreference = 'Continue'
$Host.UI.RawUI.WindowTitle = 'Installation de MOTION Studio'
$repo = 'https://github.com/martbusiness802-source/MOTION-STUDIO.git'
$dest = Join-Path $env:LOCALAPPDATA 'MOTION-Studio\app'
function Step($t) { Write-Host ''; Write-Host "==> $t" -ForegroundColor Cyan }
function Has($c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function RefreshPath { $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') }

Write-Host 'MOTION Studio : installation (une seule fois, environ 5 minutes).' -ForegroundColor White
try {
  if (-not (Has git) -or -not (Has node)) {
    if (-not (Has winget)) {
      Write-Host "Il manque l'outil winget de Windows. Installe 'App Installer' depuis le Microsoft Store, puis relance ce fichier." -ForegroundColor Yellow
      Start-Process 'ms-windows-store://pdp/?productid=9NBLGGH4NNS1'
      Read-Host 'Appuie sur Entrée pour fermer'; exit 1
    }
    if (-not (Has git)) { Step 'Installation de Git'; winget install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements | Out-Host }
    if (-not (Has node)) { Step 'Installation de Node.js'; winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements | Out-Host }
    RefreshPath
  }
  if (-not (Has git) -or -not (Has node)) { throw "Git ou Node.js n'a pas pu être installé. Redémarre l'ordinateur puis relance ce fichier." }

  if (Test-Path (Join-Path $dest '.git')) {
    Step 'Mise à jour de MOTION Studio'
    # fetch + reset (et non pull) : une copie « modifiée » par erreur ne bloque jamais la mise à jour.
    git -C $dest fetch origin main | Out-Host
    if ($LASTEXITCODE -ne 0) { throw 'La mise à jour depuis GitHub a échoué.' }
    git -C $dest reset --hard origin/main | Out-Host
    if ($LASTEXITCODE -ne 0) { throw 'La mise à jour depuis GitHub a échoué.' }
  } else {
    Step 'Téléchargement de MOTION Studio'
    Write-Host 'Une fenêtre GitHub peut s''ouvrir : connecte-toi avec ton compte (une seule fois).' -ForegroundColor Yellow
    New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
    git clone $repo $dest | Out-Host
    if (-not (Test-Path (Join-Path $dest 'package.json'))) { throw 'Le téléchargement depuis GitHub a échoué.' }
  }

  Step 'Installation des composants (quelques minutes)'
  Push-Location $dest
  & npm.cmd install --no-audit --no-fund | Out-Host
  if ($LASTEXITCODE -ne 0) { throw 'npm install a échoué.' }
  if (-not (Test-Path 'node_modules\ffmpeg-static\ffmpeg.exe')) { throw 'ffmpeg (le moteur vidéo) n''a pas pu être téléchargé. Vérifie ta connexion internet puis relance ce fichier.' }
  & npm.cmd run build | Out-Host
  if ($LASTEXITCODE -ne 0) { throw 'La préparation de l''interface a échoué.' }
  Pop-Location

  Step "Création de l'icône sur le bureau"
  $sh = New-Object -ComObject WScript.Shell
  $targets = @([Environment]::GetFolderPath('Desktop'), (Join-Path ([Environment]::GetFolderPath('Programs')) ''))
  foreach ($dir in $targets) {
    $lnk = $sh.CreateShortcut((Join-Path $dir 'MOTION Studio.lnk'))
    $lnk.TargetPath = "$env:WINDIR\System32\wscript.exe"
    $lnk.Arguments = '"' + (Join-Path $dest 'windows\MOTION Studio.vbs') + '"'
    $lnk.WorkingDirectory = $dest
    $lnk.IconLocation = (Join-Path $dest 'windows\icone.ico') + ',0'
    $lnk.Description = 'MOTION Studio'
    $lnk.Save()
  }

  Write-Host ''
  Write-Host 'C''est prêt ! Double-clique sur « MOTION Studio » sur ton bureau.' -ForegroundColor Green
  Write-Host 'L''application se met à jour toute seule à chaque lancement.' -ForegroundColor Green
  Start-Process "$env:WINDIR\System32\wscript.exe" -ArgumentList ('"' + (Join-Path $dest 'windows\MOTION Studio.vbs') + '"')
  Start-Sleep -Seconds 4
} catch {
  Write-Host ''
  Write-Host "Erreur : $($_.Exception.Message)" -ForegroundColor Red
  Read-Host 'Appuie sur Entrée pour fermer'
  exit 1
}
