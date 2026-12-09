@echo off
cd /d "%~dp0"
title CashPilot - prod

rem Update from GitHub only when this folder is a git clone and git is installed.
rem A folder copied by hand or unpacked from a ZIP just starts the local version.
where git >nul 2>nul
if errorlevel 1 (
  echo [i] git is not installed - skipping update, starting the local version.
  goto install
)
if not exist ".git" (
  echo [i] This folder is not a git clone - skipping update, starting the local version.
  echo     To get updates automatically, clone it instead:
  echo     git clone https://github.com/DevsyA/CashPilot.git
  echo.
  goto install
)

echo === Pulling updates from GitHub (main) ===
git checkout main
if errorlevel 1 (
  echo.
  echo [!] Could not switch to main - local changes in the way? Starting the local version.
  echo.
  goto install
)
git pull --ff-only origin main
if errorlevel 1 (
  echo.
  echo [!] Could not pull updates - starting the local version.
  echo.
)

:install
echo === Installing dependencies ===
call npm install
if errorlevel 1 goto fail

echo === Building ===
call npm run build
if errorlevel 1 goto fail

echo === Starting on port 4783 ===
echo     This computer: http://localhost:4783
echo     Other devices: http://^<this computer's IP^>:4783 (see the Network line below)
call npm run preview -- --port 4783 --strictPort --host --open
pause
exit /b 0

:fail
echo.
echo [X] Failed - see the output above.
pause
exit /b 1
