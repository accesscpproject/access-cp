@echo off
rem ACCESS-CP: icerigi dogrular, kaydeder ve GitHub'a gonderir.
cd /d "%~dp0"
node scripts\publish.mjs %*
echo.
pause
