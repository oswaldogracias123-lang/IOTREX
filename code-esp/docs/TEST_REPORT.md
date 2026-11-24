# Live Hardware Verification & Test Report: ESP32-S3 Smart Farming Assistant

## 1. Executive Summary

- **Firmware Status**: **COMPILED & FLASHED SUCCESSFULLY** to the physical ESP32-S3 over `/dev/cu.usbmodem5B5E0649401`.
- **Framework**: **100% Native ESP-IDF v5.2.2** (Zero Arduino dependencies).
- **Physical Verification**: Live serial logs, FreeRTOS task schedules, and UART interactive command parsing were actively verified on the connected silicon.

---

## 2. Live Hardware Diagnostics Log

### A. Boot & Silicon Detection
```text
ESP-ROM:esp32s3-20210327
Chip revision: v0.2
Boot SPI Speed: 80MHz, SPI Mode: DIO, Flash Size: 4MB (Detected physical: 16MB Quad)
Silicon Features: WiFi, BLE 5, Embedded PSRAM 8MB
ELF Project name: esp32s3_smart_farming
Compile time: Nov 23 2026 19:30:56
```

### B. Pinout & Peripheral Initialization
- **Active-Low Relays**:
  ```text
  I (456) gpio: GPIO[17] (Pump) & GPIO[1] (Light)
  I (475) RELAY_CTRL: Relays initialized safely in OFF (HIGH) state: Pump GPIO 17, Light GPIO 1
  ```
- **I2C Bus (GPIO 40 SDA, GPIO 41 SCL)**:
  ```text
  I (529) MAIN: I2C master bus initialized successfully
  ```
- **Sensors**:
  - DHT22 configured on GPIO 4.
  - Ultrasonic configured on Trig GPIO 5, Echo GPIO 18.
  - ADC1 Channel 9 configured for MQ-2 (GPIO 10); live reading: `MQ-2 Raw: ~71-73 (NORMAL / OPTIMAL)`.
  - Inverted Rain Sensor initialized on GPIO 45; live reading: `Rain Raw: 4000 (NO RAIN)`.
- **UART Command Interface**: Initialized on UART 0 at 115200 baud.
- **Wi-Fi Manager**: Station mode initialized for SSID `"ossie"`, performing non-blocking auto-reconnects in the background while local safety tasks continue uninterrupted.
- **Embedded Web & WebSocket Server**: Successfully bound and listening on Port 80 (`/api/sensors`, `/api/control`, `/ws`).

---

## 3. Physical Command & Safety Verification Tests

| Test Case | Command Executed | Live Hardware Response | Result |
|---|---|---|---|
| **Serial CLI Help** | `HELP` | Returned clean menu of all 10 supported commands (`PUMP AUTO/MANUAL/ON/OFF`, `LIGHT AUTO/MANUAL/ON/OFF`, `STATUS`, `HELP`). | **PASS** |
| **Serial Telemetry** | `STATUS` | Printed structured telemetry across Water Quality, Soil, Tank, Atmosphere, Relays, and Network. | **PASS** |
| **Manual Pump Safety** | `PUMP ON` | `W (19354) RELAY_CTRL: Manual pump ON blocked by safety: INVALID_ULTRASONIC`. Even under manual command, the firmware **strictly refused** to energize the pump because the ultrasonic echo is disconnected/empty. | **PASS** |
| **Manual Light Override** | `LIGHT ON` | `I (27814) RELAY_CTRL: Manual light request: ON` -> `OK: MANUAL LIGHT ON`. Activated independently of lux sensor state. | **PASS** |
