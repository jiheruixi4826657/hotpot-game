@echo off
cd /d "%~dp0"
where node >nul 2>nul && (node serve.mjs --open & goto end)
where py >nul 2>nul && (start "" http://localhost:5173/dev.html & py -3 -m http.server 5173 --bind 127.0.0.1 & goto end)
echo Node.js or Python was not found. Opening the single-file version instead.
start "" "%~dp0index.html"
:end
pause
