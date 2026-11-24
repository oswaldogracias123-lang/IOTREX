#!/bin/bash
# =============================================================================
# Start All Services: Dual Websites (5173 & 5174) + Antigravity Serial Terminal
# =============================================================================

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"

echo "=========================================================="
echo "🌱 Starting Smart Farming Ecosystem"
echo "=========================================================="

# 1. Start Main Platform (FINAL-SIH-WEB on Port 5173) if not already running
if curl -s http://localhost:5173 >/dev/null 2>&1; then
    echo "✅ [Port 5173] Main Platform is already running: http://localhost:5173"
else
    echo "🚀 [Port 5173] Launching Main Platform..."
    (cd "$DIR/FINAL-SIH-WEB" && npm run dev >/dev/null 2>&1) &
    sleep 1
    echo "✅ [Port 5173] Main Platform live at: http://localhost:5173"
fi

# 2. Start Hardware Test Dashboard (on Port 5174) if not already running
if curl -s http://localhost:5174 >/dev/null 2>&1; then
    echo "✅ [Port 5174] Hardware Test Dashboard is already running: http://localhost:5174"
else
    echo "🚀 [Port 5174] Launching Hardware Test Dashboard..."
    (cd "$DIR/smart-farming-test-dashboard" && npm run dev >/dev/null 2>&1) &
    sleep 1
    echo "✅ [Port 5174] Hardware Test Dashboard live at: http://localhost:5174"
fi

echo "=========================================================="
echo "🔌 Launching ESP32 Serial Terminal..."
echo "=========================================================="

# 3. Launch the interactive Serial Terminal in foreground
exec "$DIR/run_serial_terminal.sh"
