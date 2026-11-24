# ESP32-S3 Smart Farming Assistant — Native ESP-IDF Migration & Dual Dashboard

This project is a high-reliability, native **ESP-IDF** embedded system and dual-dashboard architecture for precision agriculture and automated greenhouse irrigation on the **ESP32-S3**.

---

## Key Features

1. **Native ESP-IDF C Implementation**:
   - Zero Arduino dependencies.
   - Built on FreeRTOS tasks, mutexes, and native Espressif drivers (I2C, ADC Oneshot, RMT, High-Resolution Timers, UART).
2. **Precision Sensor Suite**:
   - **ADS1115 16-bit I2C ADC**: pH (A0), TDS (A1 with 25°C ref), Turbidity (A2), Capacitive/Resistive Soil Moisture (A3).
   - **DHT22**: Single-bus microsecond timing for ambient temperature & humidity.
   - **HC-SR04**: Ultrasonic water tank level with 5% dry-run pump safety interlock.
   - **MQ-2**: ADC1 Channel 9 gas/smoke detection.
   - **Rain Sensor**: GPIO 45 inverted precipitation detection.
   - **BH1750**: Ambient lux measurement over I2C.
3. **Automated & Manual Control with Safety Interlocks**:
   - **Pump Relay (GPIO 17, Active LOW)**: Automatic dry-soil triggering (ADC 0–500), hard-interlocked against dry tank or invalid ultrasonic echo.
   - **Light Relay (GPIO 1, Active LOW)**: Stateful hysteresis cycle (0 lux -> ON -> 16+ lux -> OFF -> re-arm at 0 lux).
4. **Dual Frontend Interfaces**:
   - **Interface 1: Main SIH Website (`FINAL-SIH-WEB`)**: Integrated `/smart-farming` page matching the existing design system.
   - **Interface 2: Standalone Testing Dashboard (`smart-farming-test-dashboard`)**: Dedicated diagnostics suite with Web Serial API console, GPIO hardware pinout monitor, real-time rolling charts, and control panels running on port 5174.
