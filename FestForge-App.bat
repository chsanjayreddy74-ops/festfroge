@echo off
cd /d "%~dp0"
if not exist "client\dist\index.html" (
  call npm run build
)
node electron\launch.js
