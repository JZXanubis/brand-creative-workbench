@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "PY=.venv\Scripts\python.exe"
if not exist "%PY%" (
  echo Preparing a local Python environment...
  python -m venv .venv || goto failure
)
"%PY%" -c "import PIL, numpy, fontTools" >nul 2>&1
if errorlevel 1 (
  echo Installing dependencies from requirements.txt...
  "%PY%" -m pip install --disable-pip-version-check -r requirements.txt || goto failure
)
"%PY%" launch.py || goto failure
exit /b 0
:failure
echo Setup or launch failed. See the troubleshooting notes in README.md.
pause
exit /b 1
