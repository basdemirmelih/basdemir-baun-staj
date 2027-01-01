@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js bulunamadi. https://nodejs.org adresinden LTS surumunu kurup bu dosyayi yeniden ac. & pause & exit /b)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||a===22&&b>=13?0:1)" || (echo Node.js surumun eski. https://nodejs.org adresinden guncel LTS surumunu kur. & pause & exit /b)
if not exist node_modules (echo Ilk kurulum yapiliyor, birkac dakika surebilir... & call npm install --omit=dev --no-audit --no-fund || (echo Kurulum tamamlanamadi. Internet baglantini kontrol et. & pause & exit /b))
set TARAYICI=1
call npm start
pause
