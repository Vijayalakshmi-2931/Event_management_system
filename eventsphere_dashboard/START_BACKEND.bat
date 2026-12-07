@echo off
cd /d "%~dp0backend"
if not exist node_modules (
  echo Installing dependencies...
  call npm install
)
echo Starting EventSphere backend on http://localhost:3000 ...
call npm run dev
pause
