@echo off
echo Starting Needskate App...

echo [1/2] Starting Node.js Backend...
start cmd /k "cd backend && node server.js"

echo [2/2] Starting React Frontend...
start cmd /k "cd frontend && npm run dev"

echo Done! Both servers are running in separate windows.
echo You can now access the app in your browser!
pause
