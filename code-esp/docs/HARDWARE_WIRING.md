# Hardware Wiring & Electrical Safety Guide: ESP32-S3 Smart Farming Assistant

This document outlines the pinouts, hardware connections, and electrical level-shifting requirements for the ESP32-S3 Smart Farming Assistant.

---

## 1. Pin Mapping Summary

| Component | ESP32-S3 Pin / Bus | Operating Voltage | Connection Type | Safety Notes |
|---|---|---|---|---|
| **ADS1115 (0x48)** | GPIO 40 (SDA), GPIO 41 (SCL) | 3.3V or 5V | I2C Master (100 kHz) | Pull-up resistors to 3.3V |
| **pH Sensor** | ADS1115 Channel A0 | Analog (0–3.3V / 5V) | ADC Single-Ended | 1.784 V = pH 7.00 |
| **TDS Sensor** | ADS1115 Channel A1 | Analog (0–2.3V) | ADC Single-Ended | 25°C reference compensation |
| **Turbidity Sensor** | ADS1115 Channel A2 | Analog | ADC Single-Ended | Raw ADC thresholding |
| **Soil Moisture Sensor** | ADS1115 Channel A3 | Analog (Capacitive/Resistive) | ADC Single-Ended | 0–500 = Dry irrigation trigger |
| **DHT22** | GPIO 4 | 3.3V | Single-Bus Digital | Requires 4.7kΩ pullup to 3.3V |
| **MQ-2 Gas / Smoke** | GPIO 10 | 3.3V / 5V | ADC1 Channel 9 | **Voltage divider required if sensor board output > 3.3V** |
| **Rain Sensor** | GPIO 45 | 3.3V | Digital / ADC Inverted | Inverted logic (Raw < 3500 indicates rain) |
| **BH1750 (0x23)** | GPIO 40 (SDA), GPIO 41 (SCL) | 3.3V | I2C Master | Shared I2C bus with ADS1115 |
| **HC-SR04 Trig** | GPIO 5 | 3.3V | Digital Output | 10 µs trigger pulse |
| **HC-SR04 Echo** | GPIO 18 | 5V -> **Level-Shifted to 3.3V** | Digital Input | **CRITICAL: NEVER connect 5V Echo directly to GPIO 18** |
| **Water Pump Relay** | GPIO 17 | 3.3V / 5V Optocoupler | Digital Output | **Active LOW** (LOW = ON, HIGH = OFF) |
| **Light Relay** | GPIO 1 | 3.3V / 5V Optocoupler | Digital Output | **Active LOW** (LOW = ON, HIGH = OFF) |

---

## 2. Electrical Safety & Level Shifting

### A. HC-SR04 Ultrasonic Sensor (Echo Pin)
- The HC-SR04 VCC requires 5V to power its ultrasonic transducers. Consequently, its Echo pin emits a 5V logic pulse.
- **ESP32-S3 GPIOs are strictly 3.3V tolerant.** A direct 5V input will degrade or destroy the GPIO pad.
- **Solution**: Use a resistor voltage divider or a bi-directional logic level converter:
  ```text
  HC-SR04 ECHO (5V) ----[ 1.0 kΩ ]----+---- GPIO 18 (ESP32-S3, ~3.3V)
                                       |
                                    [ 2.0 kΩ ]
                                       |
                                      GND
  ```
  *(Formula: 5V * (2.0k / (1.0k + 2.0k)) = 3.33V)*

### B. Relays (Active LOW)
- Both relays are configured as **Active LOW**.
- To prevent accidental pump or light activation during bootloader or reset cycles:
  1. The firmware sets the GPIO output latch to `HIGH` (Relay OFF) before enabling the output driver.
  2. The GPIO direction is configured with an internal pull-up.

### C. MQ-2 Gas Sensor
- MQ-2 heating element requires 5V. If the analog output voltage exceeds 3.1V, use a 2:1 resistive divider to scale the signal down before entering GPIO 10 (ADC1_CH9).
