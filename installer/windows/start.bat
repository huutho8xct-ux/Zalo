@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Thu vien TP. Can Tho - Bot Zalo OA
set OPEN_BROWSER=1
"runtime\thuvien-zalo-bot.exe" scripts\first-run.js
if errorlevel 1 goto loi
"runtime\thuvien-zalo-bot.exe" src\server.js
:loi
echo.
echo Bot da dung. Nhan phim bat ky de dong cua so.
pause >nul
