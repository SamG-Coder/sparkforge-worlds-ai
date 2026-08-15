@echo off
setlocal
cd /d "%~dp0"
title SparkForge Worlds AI
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-SparkForge.ps1"
if errorlevel 1 pause
