@echo off
cd /d "%~dp0"
title CashPilot - dev

echo === Dev server: http://localhost:4782 ===
call npm run dev -- --port 4782 --strictPort --open
pause
