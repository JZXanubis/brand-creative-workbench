@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist ".venv\Scripts\python.exe" exit /b 0
".venv\Scripts\python.exe" launch.py --stop
