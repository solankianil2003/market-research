@echo off
title Meesho Local Hourly Market Watcher
cd /d "%~dp0"

echo [1/3] Building & Starting Local Dashboard Server (http://localhost:3000)...
start "Meesho Tracker Server" cmd /k "cd /d "%~dp0" && if exist .next rmdir /s /q .next && npm run build && npm run start"

echo [2/3] Waiting 15 seconds for build and server startup...
timeout /t 15 /nobreak >nul
start http://localhost:3000

echo [3/3] Starting Hourly Meesho Market Crawler (150 listings every 60 min)...
echo Keep this window open while PC is ON. Close it anytime to stop.
set TRACKER_URL=http://localhost:3000
set MAX_PRODUCTS=150
node scripts/meesho-browser.mjs --watch
pause
