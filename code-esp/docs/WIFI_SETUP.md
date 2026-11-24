# Wi-Fi Setup & Security Documentation

## 1. Network Configuration

The ESP32-S3 firmware is configured to connect in **Station Mode (STA)** to your local hotspot:

- **SSID**: `ossie`
- **Security**: WPA2-PSK / WPA3-SAE
- **Auto-Reconnect**: Enabled with exponential backoff and continuous retry.
- **Fail-safe Logic**: Sensor sampling, local tank safety interlocks, and relay controls continue executing in FreeRTOS tasks regardless of whether Wi-Fi is connected or disconnected.

---

## 2. Security & Credentials Management

To prevent accidental exposure in public version control:
1. Credentials are held in `main/wifi_credentials.h`.
2. `main/wifi_credentials.h` is explicitly listed in `code-esp/.gitignore`.
3. Firmware logs print only the SSID and assigned IP address; the Wi-Fi password is **never printed** to the serial console, WebSocket payloads, or HTTP responses.

---

## 3. Dynamic IP Discovery

When the ESP32-S3 successfully associates with the hotspot, it outputs its assigned IP address:
```text
I (1850) WIFI_MGR: Wi-Fi Connected successfully! Assigned IP: 192.168.1.105
```
You can then enter this IP address directly into:
1. The **Separate Testing Website** (`smart-farming-test-dashboard` at `http://localhost:5174`)
2. The **Main SIH Website** (`FINAL-SIH-WEB` at `http://localhost:5173/smart-farming`)
