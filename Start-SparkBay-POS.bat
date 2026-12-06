@echo off
cd /d "%~dp0"
if exist "%~dp0release\win-unpacked\SparkBay POS.exe" (
  start "" "%~dp0release\win-unpacked\SparkBay POS.exe"
) else (
  start "" "%~dp0node_modules\electron\dist\electron.exe" .
)
