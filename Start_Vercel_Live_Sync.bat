@echo off
cd /d "%~dp0"
set TRACKER_URL=https://market-research-xi-two.vercel.app
set MAX_PRODUCTS=150
echo Starting Live Meesho Browser Sync to %TRACKER_URL% ...
echo Keep this window open to automatically sync 150+ Meesho listings every hour!
node scripts/meesho-browser.mjs --watch
pause
