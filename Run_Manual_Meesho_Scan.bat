@echo off
title Meesho Manual Market Scan (150 Listings)
cd /d "%~dp0"

set TRACKER_URL=http://localhost:3000
set MAX_PRODUCTS=150
echo Running instant manual Meesho market scan (150 listings)...
node scripts/meesho-browser.mjs --scan
echo.
echo Done! Refresh http://localhost:3000 to view updated data.
pause
