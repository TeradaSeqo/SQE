@echo off
setlocal
set "APP_DIR=%~dp0"
for %%I in ("%APP_DIR%.") do set "APP_DIR=%%~fI"
set "ELECTRON_EXE=%APP_DIR%\node_modules\electron\dist\electron.exe"

if not exist "%ELECTRON_EXE%" (
  echo SQE runtime not found.
  echo Run "npm ci" in:
  echo "%APP_DIR%"
  pause
  exit /b 1
)

if not exist "%APP_DIR%\main.cjs" (
  echo SQE project files not found:
  echo "%APP_DIR%"
  pause
  exit /b 1
)

set "ELECTRON_RUN_AS_NODE="
start "" /D "%APP_DIR%" "%ELECTRON_EXE%" "%APP_DIR%"
if errorlevel 1 (
  echo Windows could not start SQE.
  pause
  exit /b 1
)

exit /b 0
