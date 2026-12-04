@echo off
cd /d "%~dp0"
echo.
echo  스마트도로연구실 홈페이지 미리보기
echo  잠시 뒤 브라우저가 열립니다. 안 열리면 주소창에 http://127.0.0.1:8000 을 넣으세요.
echo  다 본 뒤 이 창을 닫으면 끝납니다.
echo.
start "" /min powershell -NoProfile -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:8000/'"
python -m http.server 8000 --bind 127.0.0.1
if errorlevel 1 py -m http.server 8000 --bind 127.0.0.1
if errorlevel 1 (
  echo.
  echo  Python 을 찾지 못했거나 8000번 자리를 다른 프로그램이 쓰고 있습니다.
  pause
)
