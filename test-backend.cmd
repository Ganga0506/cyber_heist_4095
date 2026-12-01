@echo off
setlocal
pushd "%~dp0backend" || exit /b 1
echo Starting Cyber Heist backend tests...
".venv\Scripts\python.exe" -I -u -m pytest -v --tb=short -o faulthandler_timeout=30 %*
set "test_exit=%ERRORLEVEL%"
popd
exit /b %test_exit%
