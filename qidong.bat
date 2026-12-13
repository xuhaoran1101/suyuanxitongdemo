@echo off
chcp 65001 >nul
title suyuanxitongdemo-qidong
cd /d "%~dp0"

echo [1/5] 启动海外供应商节点 (P2P 2727 / API 3001)
start "1-gongyingshang" cmd /k "cd /d %~dp0blockchain && npm run node:gongyingshang"
timeout /t 3 /nobreak >nul

echo [2/5] 启动保税物流仓节点 (P2P 2728 / API 3002)
start "2-wuliu" cmd /k "cd /d %~dp0blockchain && npm run node:wuliu"
timeout /t 3 /nobreak >nul

echo [3/5] 启动自贸港海关节点 (P2P 2729 / API 3003)
start "3-haiguan" cmd /k "cd /d %~dp0blockchain && npm run node:haiguan"
timeout /t 3 /nobreak >nul

echo [4/5] 启动业务后端 (4000)
start "4-backend" cmd /k "cd /d %~dp0backend && npm start"
timeout /t 4 /nobreak >nul

echo [5/5] 启动前端 (5173)
start "5-frontend" cmd /k "cd /d %~dp0frontend && npm run dev"
timeout /t 8 /nobreak >nul

echo 正在打开浏览器...
start "" http://127.0.0.1:5173
echo.
echo 五个服务已全部启动。本窗口可以直接关闭，不影响已启动的服务。
pause
