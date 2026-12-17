@echo off
setlocal
cd /d "%~dp0"
set "PATH=%~dp0.tools\node-v24.24.0-win-x64;%~dp0.tools\git\cmd;%PATH%"
call npm.cmd %*
