@echo off
title IRON PROTOCOL - 3D FPS + CQC Server
echo Starting local server on http://localhost:8080 ...
start "" http://localhost:8080/
powershell -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -Port 8080
