@echo off
cd /d "%~dp0"
title CashPilot - prod

echo === Pulling updates from GitHub (main) ===
git checkout main
if errorlevel 1 (
  echo [!] Could not switch to main - local changes in the way?
  goto fail
)
git pull --ff-only origin main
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
