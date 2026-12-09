@echo off
setlocal
set "PYTHON_RUNTIME=%~dp03.12.10-embed-amd64\python.exe"
if not exist "%PYTHON_RUNTIME%" (
    echo Missing shared toolkit Python: "%PYTHON_RUNTIME%" 1>&2
    exit /b 2
)
"%PYTHON_RUNTIME%" -B -X utf8 %*
exit /b %ERRORLEVEL%
