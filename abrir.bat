@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js em https://nodejs.org & pause & exit /b 1)
if not exist node_modules call npm install
start "" http://localhost:5173
call npx vite --port 5173
