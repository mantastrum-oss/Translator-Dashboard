@echo off
rem Double-click to start the Analytics API and the dashboard (runs start-analytics.ps1).
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-analytics.ps1"
if errorlevel 1 (
    echo.
    echo Something went wrong, see the message above.
    pause
    exit /b 1
)
rem Leave the addresses on screen for a moment; the browser opens by itself.
timeout /t 8
