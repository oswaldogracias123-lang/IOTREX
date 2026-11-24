# ESP32-S3 REST & WebSocket API Documentation

The native ESP-IDF HTTP server runs on standard port **80** and exposes both JSON REST endpoints and a real-time WebSocket stream. Full CORS (`Access-Control-Allow-Origin: *`) is enabled for browser frontend access.

---

## 1. Endpoints Overview

| Endpoint | Method | Protocol | Description |
|---|---|---|---|
| `/api/sensors` | `GET` | HTTP REST | Returns complete structured telemetry JSON |
| `/api/status` | `GET` | HTTP REST | Alias for `/api/sensors` |
| `/api/control` | `POST` | HTTP REST | Command endpoint for Pump and Light modes/states |
| `/api/control` | `OPTIONS` | HTTP | CORS pre-flight handler |
| `/ws` | `GET` | WebSocket | Real-time 100ms bidirectional telemetry stream |

---

## 2. Telemetry JSON Schema (`GET /api/sensors`)

```json
{
  "water": {
    "ph": 6.85,
    "ph_voltage": 1.792,
    "ph_status": "NEUTRAL",
    "tds_ppm": 245.0,
    "tds_voltage": 0.654,
    "turbidity_adc": 2650,
    "turbidity_status": "CLEAR"
  },
  "soil": {
    "raw_adc": 320,
    "moisture_percent": 30.0,
    "status": "DRY"
  },
  "tank": {
    "distance_cm": 14.5,
    "level_percent": 55.4,
    "valid": true
  },
  "atmosphere": {
    "temperature_c": 28.2,
    "humidity_percent": 65.0,
    "temperature_status": "MODERATE",
    "dht_valid": true,
    "mq2_raw": 1450,
    "mq2_status": "NORMAL / OPTIMAL",
    "rain_raw": 3950,
    "rain_status": "NO RAIN",
    "light_lux": 420.5,
    "light_valid": true
  },
  "controls": {
    "pump_mode": "AUTO",
    "pump_state": false,
    "pump_safety": "OK",
    "light_mode": "AUTO",
    "light_state": false,
    "light_cycle_active": false,
    "light_cycle_completed": false
  },
  "system": {
    "ads_valid": true,
    "wifi_connected": true,
    "ip_address": "192.168.1.105",
    "uptime_seconds": 124
  }
}
```

---

## 3. Device Control API (`POST /api/control`)

### Set Pump Mode / Request State
```json
{
  "target": "pump",
  "mode": "MANUAL",
  "state": true
}
```
*Note: Manual pump activation will be rejected if the tank level is <= 5% or the ultrasonic echo is invalid.*

### Set Light Mode / Request State
```json
{
  "target": "light",
  "mode": "MANUAL",
  "state": true
}
```
