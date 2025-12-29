@echo off
echo Starting local server for vouchers app...
echo.
python server.py
if errorlevel 1 (
    echo.
    echo Python not found. Trying python3...
    python3 server.py
)
pause

