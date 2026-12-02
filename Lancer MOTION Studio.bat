@echo off
chcp 65001 >nul
title MOTION Studio
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js n'est pas installé. Installe la version LTS depuis https://nodejs.org puis relance ce fichier.
  start "" https://nodejs.org/fr
  pause
  exit /b 1
)

if not exist node_modules (
  echo Première installation, quelques minutes...
  call npm install
  if errorlevel 1 ( pause & exit /b 1 )
)
if not exist dist\web\index.html (
  call npm run build
)

set MOTION_OPEN=1
echo Lancement de MOTION Studio sur http://localhost:3210 ...
call npm start
pause
