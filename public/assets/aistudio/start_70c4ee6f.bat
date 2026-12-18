@echo off
chcp 65001 >nul
title دفتر الحمام
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js غير متسطّب على الجهاز.
  echo   نزّله من https://nodejs.org ثم شغّل الملف ده تاني.
  echo.
  pause
  exit /b 1
)

if not defined PORT set PORT=4322

start "" /min cmd /c "timeout /t 2 >nul & start http://localhost:%PORT%"
node server.mjs

pause
