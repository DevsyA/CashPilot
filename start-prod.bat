@echo off
cd /d "%~dp0"
title CashPilot - prod

echo === Pulling updates from GitHub ===
git pull --ff-only
if errorlevel 1 (
  echo.
  echo [!] Could not pull updates - starting the local version.
  echo.
)

echo === Installing dependencies ===
call npm install
if errorlevel 1 goto fail

echo === Building ===
call npm run build
if errorlevel 1 goto fail

echo === Starting: http://localhost:4783 ===
call npm run preview -- --port 4783 --strictPort --open
pause
exit /b 0

:fail
echo.
echo [X] Failed - see the output above.
pause
exit /b 1
