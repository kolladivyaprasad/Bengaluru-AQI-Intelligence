
@echo off
cd /d "%~dp0"

echo Starting Bengaluru AQI collection...

python scripts\collect_live_bengaluru_aqi.py >> data\live\collector_log.txt 2>&1

echo Collection completed.
pause
