@echo off
rem Windows helper: installs, creates the admin account on first run, builds and starts the site.
cd /d "%~dp0"
if not exist node_modules (
  echo Installing dependencies, this takes a minute...
  call npm install
)
if not exist data\ict.db (
  echo.
  echo First run: create your admin account.
  call npm run admin:create
)
echo.
echo Starting the site. When you see "Server listening", open http://localhost:3001
echo Admin area: http://localhost:3001/admin     (press Ctrl+C to stop)
echo.
call npm run local
pause
