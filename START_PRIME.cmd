@echo off
setlocal
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)" || (echo Install Node.js 24 LTS from https://nodejs.org/ & pause & exit /b 1)
if not exist node_modules\.bin\vite.cmd call npm ci
if errorlevel 1 goto failed
call npm run build
if errorlevel 1 goto failed
set "HOST=127.0.0.1"
set "PORT=4190"
start "" /b powershell.exe -NoProfile -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:4190/'"
call npm run club
:failed
pause
