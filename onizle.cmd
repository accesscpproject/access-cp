@echo off
rem ACCESS-CP: siteyi derler ve tarayicida acar. Hicbir sey yayinlamaz.
rem Dosyalari degistirdikten sonra tarayicida sayfayi yenilemek (F5) yeterlidir.
cd /d "%~dp0"
node scripts\preview.mjs %*
echo.
pause
