@echo off
REM =====================================================================
REM  Week 4 — start backend and frontend in two windows.
REM
REM  This script only starts the two services. It does not install
REM  dependencies, create the database, or start MySQL. Do those once:
REM
REM    cd backend
REM    mysql -u root -p < schema.sql
REM    copy .env.example .env      (then set DB_PASSWORD)
REM    npm install
REM
REM    cd ..\frontend
REM    copy .env.example .env
REM    npm install
REM =====================================================================

setlocal

echo.
echo  Student Management - full stack startup
echo  =======================================
echo.

REM --- Check Node is available -------------------------------------------
where node >nul 2>nul
if errorlevel 1 (
  echo  [ERROR] Node.js was not found on PATH.
  echo          Install Node.js 20 or newer from https://nodejs.org
  goto :fail
)

REM --- Check the environment files exist ---------------------------------
if not exist "%~dp0backend\.env" (
  echo  [ERROR] backend\.env is missing.
  echo          Copy backend\.env.example to backend\.env and set DB_PASSWORD.
  goto :fail
)

if not exist "%~dp0frontend\.env" (
  echo  [ERROR] frontend\.env is missing.
  echo          Copy frontend\.env.example to frontend\.env
  goto :fail
)

REM --- Check dependencies are installed ----------------------------------
if not exist "%~dp0backend\node_modules" (
  echo  [ERROR] backend dependencies are not installed.
  echo          Run:  cd backend ^&^& npm install
  goto :fail
)

if not exist "%~dp0frontend\node_modules" (
  echo  [ERROR] frontend dependencies are not installed.
  echo          Run:  cd frontend ^&^& npm install
  goto :fail
)

echo  Starting backend on http://localhost:3000 ...
start "Student Management - API" cmd /k "cd /d %~dp0backend && npm start"

REM Give the API a moment to connect to MySQL before the UI requests data.
timeout /t 3 /nobreak >nul

echo  Starting frontend on http://localhost:5173 ...
start "Student Management - Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo  Both services are starting in separate windows.
echo  Open http://localhost:5173 once Vite reports it is ready.
echo  Close those windows to stop the services.
echo.
goto :eof

:fail
echo.
echo  Startup aborted. Fix the item above and run start.bat again.
echo.
pause
exit /b 1
