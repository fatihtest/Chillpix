@echo off
cd /d "%~dp0"
echo Starting ChillPix server at http://localhost:8080 ...
start "" http://localhost:8080
python server.py
pause
