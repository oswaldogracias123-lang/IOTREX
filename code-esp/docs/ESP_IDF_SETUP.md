# ESP-IDF Toolchain & Build Instructions

This guide provides step-by-step instructions for building, flashing, and testing the native ESP-IDF firmware for the ESP32-S3 Smart Farming Assistant.

---

## 1. Prerequisites

- **ESP-IDF**: Version v5.0 or newer (v5.1/v5.2 recommended).
- **Python**: 3.8+ with virtualenv.
- **CMake**: 3.16+
- **Ninja**: Build system.

---

## 2. Project Structure

```text
code-esp/
├── CMakeLists.txt             # Top-level CMake project configuration
├── sdkconfig.defaults         # Default settings (ESP32-S3 target, WebSocket enabled)
├── .gitignore                 # Ignores build artifacts and wifi_credentials.h
├── main/
│   ├── CMakeLists.txt         # Component registration
│   ├── hardware_config.h      # Pinout and I2C/UART/Relay definitions
│   ├── sensor_calibration.h   # Pure C calibration formulas and classifications
│   ├── wifi_credentials.h     # Secret Wi-Fi credentials (not committed)
│   ├── system_state.h / .c    # Thread-safe global telemetry state store
│   ├── ads1115.h / .c         # Native I2C ADS1115 16-bit ADC driver
│   ├── bh1750.h / .c          # Native I2C BH1750 light sensor driver
│   ├── dht22.h / .c           # Native high-resolution timer DHT22 driver
│   ├── ultrasonic.h / .c      # Native microsecond pulse HC-SR04 driver
│   ├── adc_sensors.h / .c     # ESP-IDF ADC oneshot driver for MQ-2 & Rain
│   ├── relay_controller.h / .c# Active-low relay state machine & safety interlocks
│   ├── wifi_manager.h / .c    # Station mode with auto-reconnect & IP reporting
│   ├── web_server.h / .c      # REST API & WebSocket broadcast server
│   ├── cli_interface.h / .c   # UART command line interface
│   └── main.c                 # Application entry point and FreeRTOS task orchestration
├── tests/
│   └── test_calibration.c    # Host-side unit test suite for sensor calibration
└── docs/                      # Technical manuals and wiring guides
```

---

## 3. Building and Flashing

### Step 1: Set Up ESP-IDF Environment
In your shell, export the ESP-IDF environment variables:
```bash
. $HOME/esp/esp-idf/export.sh
```

### Step 2: Set Target to ESP32-S3
```bash
cd /Users/oswaldo/Documents/IOT/code-esp
idf.py set-target esp32s3
```

### Step 3: Build Firmware
```bash
idf.py build
```

### Step 4: Flash and Monitor
Connect your ESP32-S3 board via USB:
```bash
idf.py -p /dev/cu.usbmodem5B5E0649401 flash monitor
```
*(Press `Ctrl+]` to exit the IDF serial monitor).*

---

## 4. Host-side Unit Testing
Before flashing, you can verify all sensor calibration math, clamping limits, and classification rules on the development machine using clang/gcc:
```bash
clang -O2 -Imain tests/test_calibration.c -o tests/test_calibration
./tests/test_calibration
```
