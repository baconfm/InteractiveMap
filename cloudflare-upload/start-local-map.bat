@echo off
setlocal
cd /d "%~dp0"

where py >nul 2>nul
if %errorlevel% equ 0 (
  py scripts\serve-local-map.py
) else (
  where python >nul 2>nul
  if %errorlevel% equ 0 (
    python scripts\serve-local-map.py
  ) else (
    echo Python is required to run this local map server.
    echo Install Python from https://www.python.org/downloads/ and run this file again.
  )
)
pause
