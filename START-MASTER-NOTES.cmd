@echo off
setlocal
title Master Notes
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed.
  echo Install the current Node.js LTS version from https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing Master Notes packages. This is required only once...
  call npm install
  if errorlevel 1 (
    echo.
    echo Package installation failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

echo Starting Master Notes at http://localhost:3010
start "" "http://localhost:3010"
call npm run dev

echo.
echo Master Notes has stopped.
pause
