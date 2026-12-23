@echo off
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "ORTHO_BACKEND=torch"
if not exist ".venv\Scripts\python.exe" (
    py -3.12 -m venv .venv || goto failed
)
set "PY=.venv\Scripts\python.exe"
"%PY%" scripts\windows_start.py %*
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. See README.md for Windows setup.
if not defined CI pause
exit /b 1
