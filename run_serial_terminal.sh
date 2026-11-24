#!/bin/bash
# =============================================================================
# Antigravity ESP32-S3 Serial Terminal Launcher
# Runs directly in the Antigravity Terminal
# =============================================================================

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
SCRIPT_PATH="$DIR/tools/terminal_serial.py"

# 1. Prefer ESP-IDF Python with pyserial pre-installed
if [ -f "/Users/oswaldo/.espressif/python_env/idf5.2_py3.15_env/bin/python" ]; then
    PYTHON_EXEC="/Users/oswaldo/.espressif/python_env/idf5.2_py3.15_env/bin/python"
elif [ -f "$DIR/code-esp/.venv/bin/python" ]; then
    PYTHON_EXEC="$DIR/code-esp/.venv/bin/python"
elif command -v python3 >/dev/null 2>&1; then
    PYTHON_EXEC="$(command -v python3)"
else
    echo "Error: Python 3 not found!"
    exit 1
fi

# Ensure pyserial is available
$PYTHON_EXEC -c "import serial" >/dev/null 2>&1
if [ $? -ne 0 ]; then
    echo "Installing pyserial for $PYTHON_EXEC..."
    $PYTHON_EXEC -m pip install pyserial
fi

chmod +x "$SCRIPT_PATH"
exec "$PYTHON_EXEC" "$SCRIPT_PATH" "$@"
