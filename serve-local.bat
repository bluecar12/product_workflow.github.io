@echo off
rem Serve Product Evaluation Tool on http://localhost:8000 so you can edit and refresh without pushing.
rem Only this computer can reach it (bound to 127.0.0.1). Close this window to stop.
cd /d "%~dp0"
set PORT=8000
set PY=

python --version >nul 2>nul && set PY=python
if not defined PY py --version >nul 2>nul && set PY=py
if not defined PY (
  echo Python was not found.
  echo Install it from python.org or the Microsoft Store, then double-click this file again.
  pause
  exit /b 1
)

echo Serving %CD%
echo Open http://localhost:%PORT%/  -  edit files, then refresh the page.
echo Press Ctrl+C or close this window to stop.
start "" "http://localhost:%PORT%/"
%PY% -m http.server %PORT% --bind 127.0.0.1
pause
