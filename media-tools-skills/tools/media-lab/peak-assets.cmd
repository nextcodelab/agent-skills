@echo off
setlocal
call "%~dp0..\python\python.cmd" "%~dp0scripts\peak_asset_pack.py" %*
exit /b %errorlevel%
