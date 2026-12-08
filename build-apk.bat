@echo off
cd /d "%~dp0"
title CashPilot - APK

echo === Building web app ===
call npm run build
if errorlevel 1 goto fail

echo === Copying web app into Android project ===
cd mobile
if not exist node_modules call npm install
if errorlevel 1 goto fail
call npx cap sync android
if errorlevel 1 goto fail

echo === Building APK ===
cd android
rem JDK 16+ on Windows needs an ASCII temp folder for its internal pipe, otherwise Gradle fails with "Unable to establish loopback connection".
if not exist C:\gtmp mkdir C:\gtmp
set "JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:\gtmp"
if exist "C:\Program Files\Java\jdk-25\bin\java.exe" set "JAVA_HOME=C:\Program Files\Java\jdk-25"
call .\gradlew.bat assembleRelease
if errorlevel 1 goto fail
copy /y app\build\outputs\apk\release\app-release.apk ..\CashPilot.apk >nul

echo.
echo === Done: mobile\CashPilot.apk ===
pause
exit /b 0

:fail
echo.
echo [X] Failed - see the output above.
pause
exit /b 1
