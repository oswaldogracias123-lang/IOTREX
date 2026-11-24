<div align="center">

<img src="docs/images/hero-banner.svg" alt="IOTREX — Autonomous AI & IoT Smart Farming Ecosystem" width="100%" />

<br/><br/>

[![ESP32-S3](https://img.shields.io/badge/Hardware-ESP32--S3%20(ESP--IDF)-E7352C?style=for-the-badge&logo=espressif&logoColor=white)](code-esp/main/main.c)
[![React 19](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite%208-61DAFB?style=for-the-badge&logo=react&logoColor=0f172a)](FINAL-SIH-WEB/package.json)
[![Redis](https://img.shields.io/badge/Hot%20Cache-Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)](FINAL-SIH-WEB/server/esp32SerialService.js)
[![MongoDB](https://img.shields.io/badge/Database-MongoDB%20IOTrex-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](FINAL-SIH-WEB/server/telemetryPipeline.js)
[![YOLO11](https://img.shields.io/badge/Vision%20AI-YOLO11%20FastAPI-8B5CF6?style=for-the-badge&logo=pytorch&logoColor=white)](FINAL-SIH-WEB/inference_server.py)
[![Bilingual](https://img.shields.io/badge/Voice%20%26%20UI-English%20%E2%86%94%20%E0%A4%B9%E0%A4%BF%E0%A4%82%E0%A4%A6%E0%A5%80-F59E0B?style=for-the-badge)](FINAL-SIH-WEB/src/utils/hindiTranslator.js)

<p align="center">
  <strong>End-to-End Precision Agriculture Platform uniting ESP32-S3 Edge Firmware, Zero-Reset USB/Wi-Fi Telemetry, Instant Redis + MongoDB Persistence, YOLO11 Pest &amp; Crop Disease Detection, Full English/Hindi Translation, and Section-by-Section Neural Voice Advisories.</strong>
</p>

[System Architecture](#-system-architecture) •
[Visual Showcase](#-hardware--field-gallery) •
[Hardware Pinout](#-esp32-s3-hardware-pinout--wiring) •
[Dashboards & AI](#-4-intelligent-monitoring-dashboards) •
[Hindi & Voice](#-bilingual-en--हिंदी--neural-voice-engine) •
[API Reference](#-rest-api-reference) •
[Quick Start](#-quick-start-guide)

</div>

---

## 🌟 Executive Overview

**IOTREX** is a production-ready, full-stack **Smart Farming & Controlled-Environment Agriculture (CEA)** ecosystem designed to solve real field reliability challenges:

| Pillar | What IOTREX Delivers |
| :--- | :--- |
| **🔌 Edge Hardware (ESP32-S3)** | Single-file consolidated ESP-IDF FreeRTOS firmware (`code-esp/main/main.c`) driving **8 live physical sensors** and **2 Active-LOW 5V relays** (Irrigation Pump & Grow Light) over USB-CDC Serial + Wi-Fi (India 2.4 GHz regulatory domain, channels 1–13). |
| **⚡ Zero-Reset Dual Telemetry** | Automatic ingestion from USB Serial (`tools/live_serial.log` polled every `500ms`) and ESP32 Wi-Fi (`1000ms`), with **zero DTR/RTS board resets** on macOS via a 50ms file-backed command queue (`tools/serial_cmd_queue.txt`). |
| **🗄️ Instant Redis + MongoDB Sync** | Every live packet immediately updates **Redis** (`esp32:hardware_live`, `live_telemetry_cache` in `<3ms`) and persists to **MongoDB (`IOTrex`)** across 4 time-series collections with automatic offline fallback (**Live → Redis → MongoDB → `NULL`**). |
| **🧠 YOLO11 Computer Vision AI** | Local FastAPI inference server (`:8001`) running Ultralytics YOLO11 (`best.pt`, **102 pest & crop classes**) returning live annotated bounding boxes. Overview AI cards enforce a **strict `NULL` policy** whenever no active AI output exists. |
| **🗣️ Full EN ↔ हिंदी + Neural Voice** | Complete UI, Devanagari numerals (`०–९`), Chart.js canvas translation, 6-card **N-P-K & Micronutrient Organic Remedy Matrix**, and **section-by-section / card-by-card Neural Voice** including **Notifications & Alerts**. |
| **🖥️ Dual Web Interfaces** | **Main Platform** (`http://localhost:5173`) for farmers/agronomists + **Hardware Diagnostics Dashboard** (`http://localhost:5174`) for raw ADC voltages, live pin status, and 1-click relay testing. |

---

## 📸 Hardware & Field Gallery

<table>
  <tr>
    <td align="center" width="33%">
      <img src="FINAL-SIH-WEB/public/Photos/hero.jpg" alt="Smart Greenhouse Field" width="100%" /><br/>
      <sub><b>Controlled Greenhouse &amp; Field Canopy</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="FINAL-SIH-WEB/public/Photos/Sensors1.jpg" alt="IoT Sensor Array" width="100%" /><br/>
      <sub><b>8-Sensor IoT Field Node (ESP32-S3 + ADS1115)</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="FINAL-SIH-WEB/public/Photos/WaterPump.jpg" alt="Automated Irrigation Pump" width="100%" /><br/>
      <sub><b>Active-LOW Automated Irrigation Pump (GPIO 17)</b></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="FINAL-SIH-WEB/public/Photos/Lighttube.jpg" alt="Grow Light Array" width="100%" /><br/>
      <sub><b>BH1750-Driven Grow Light Array (GPIO 1)</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="FINAL-SIH-WEB/public/Photos/Leaf1.jpg" alt="Leaf Health Inspection" width="100%" /><br/>
      <sub><b>Crop Foliage &amp; N-P-K Deficiency Diagnostics</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="FINAL-SIH-WEB/mealybugs-houseplant-pest.jpg" alt="YOLO11 Pest Detection Sample" width="100%" /><br/>
      <sub><b>YOLO11 Pest Detection Sample (102 Classes)</b></sub>
    </td>
  </tr>
</table>

---

## 🏗️ System Architecture

<div align="center">
  <img src="docs/images/system-architecture.svg" alt="IOTREX End-to-End System Architecture" width="100%" />
</div>

### 🔄 Live Telemetry & Zero-Reset Relay Control Flow

```mermaid
sequenceDiagram
    autonumber
    participant ESP as ESP32-S3 (8 Sensors + 2 Relays)
    participant TERM as tools/terminal_serial.py (Sole USB Owner)
    participant SRV as esp32SerialService.js (:5173)
    participant REDIS as Redis (:6379)
    participant MONGO as MongoDB IOTrex (:27017)
    participant UI as Web Dashboards (:5173 & :5174)

    loop Every 1000ms (Hardware Telemetry)
        ESP->>TERM: USB-CDC JSON / Status Stream
        TERM->>TERM: Append raw line to tools/live_serial.log
        SRV->>TERM: Poll live_serial.log (500ms) / Wi-Fi (1000ms)
        par Instant Persistence
            SRV->>REDIS: SET esp32:hardware_live + live_telemetry_cache (<3ms)
            SRV->>MONGO: INSERT air/water/soil/light logs (<15ms)
        end
        UI->>SRV: GET /api/hardware/live & /api/telemetry (1000ms)
        SRV-->>UI: Real-time payload + 1s Chart.js in-place update
    end

    Note over UI,ESP: Zero-Reset Actuator Control (No macOS DTR/RTS Toggle)
    UI->>SRV: POST /api/hardware/control { pump: "ON" }
    SRV->>TERM: Write command to tools/serial_cmd_queue.txt
    TERM->>ESP: Dispatch "PUMP ON" within 50ms over existing open port
    ESP-->>TERM: Relay GPIO 17 → LOW (Active) • 0 Board Resets
```

### 🛡️ Offline-First Telemetry Fallback Hierarchy

```mermaid
flowchart LR
    A["ESP32-S3 Live Sensors<br/>(USB Serial / Wi-Fi)"] -->|Online| B["Instant Sync<br/>Redis + MongoDB"]
    A -.->|Offline / Unplugged| C{"Redis Hot Cache<br/>(:6379)"}
    C -->|Cache Hit| D["Serve Last Known<br/>Live Reading"]
    C -.->|Cache Miss| E{"MongoDB IOTrex<br/>(:27017)"}
    E -->|Docs Found| F["Serve Latest<br/>Historical Record"]
    E -.->|Empty DB| G["Display Strict NULL<br/>(Zero Fake/Hardcoded Data)"]

    style A fill:#14532d,stroke:#22c55e,color:#ffffff
    style B fill:#075985,stroke:#38bdf8,color:#ffffff
    style C fill:#7f1d1d,stroke:#ef4444,color:#ffffff
    style E fill:#14532d,stroke:#4ade80,color:#ffffff
    style G fill:#334155,stroke:#94a3b8,color:#ffffff
```

---

## 📊 Performance & Coverage Analytics

<div align="center">
  <img src="docs/images/performance-charts.svg" alt="IOTREX Pipeline Latency and Coverage Charts" width="100%" />
</div>

```mermaid
pie showData
    title IOTREX Edge Hardware & Actuator Allocation (10 Channels)
    "ADS1115 Analog Sensors (pH, TDS, Turbidity, Soil)" : 4
    "Atmosphere & Light Sensors (DHT22, MQ-2, BH1750, Rain)" : 4
    "Active-LOW 5V Relays (Irrigation Pump, Grow Light)" : 2
```

---

## 🔌 ESP32-S3 Hardware Pinout & Wiring

<div align="center">
  <img src="docs/images/esp32-s3-pinout.svg" alt="ESP32-S3 Hardware Pinout Map" width="100%" />
</div>

### Complete Pin & Driver Specification (`code-esp/main/main.c`)

| # | Component | Interface / Bus | ESP32-S3 GPIO | Address / Channel | Measurement / Control |
| :-: | :--- | :--- | :---: | :---: | :--- |
| 1 | **Water pH Probe** | ADS1115 (I2C0) | `GPIO 8` (SDA) / `GPIO 9` (SCL) | `0x48` • `A0` | `0.0 – 14.0 pH` + raw voltage |
| 2 | **Water TDS Sensor** | ADS1115 (I2C0) | `GPIO 8` (SDA) / `GPIO 9` (SCL) | `0x48` • `A1` | Dissolved solids (`ppm`) |
| 3 | **Optical Turbidity** | ADS1115 (I2C0) | `GPIO 8` (SDA) / `GPIO 9` (SCL) | `0x48` • `A2` | Water clarity / turbidity status |
| 4 | **Soil Moisture** | ADS1115 (I2C0) | `GPIO 8` (SDA) / `GPIO 9` (SCL) | `0x48` • `A3` | Volumetric moisture (`0–100%`) |
| 5 | **BH1750 Light Sensor** | I2C1 (`100 kHz`) | `GPIO 40` (SDA) / `GPIO 41` (SCL) | `0x23` | Ambient Illuminance (`Lux`) |
| 6 | **DHT22 Climate** | 1-Wire Digital | `GPIO 4` | — | Air Temp (`°C`), Humidity (`%`), Heat Index, ET₀ |
| 7 | **MQ-2 Gas / Smoke** | Internal ADC1 | `GPIO 10` | `ADC1_CH9` | Combustible gas / smoke level |
| 8 | **Rain Drop Sensor** | Digital Pull-Up | `GPIO 45` | — | `RAINING` / `NO RAIN` |
| 9 | **Irrigation Pump Relay** | Active-LOW Output | `GPIO 17` | `0=ON, 1=OFF` | Water pump solenoid / motor |
| 10 | **Grow Light Relay** | Active-LOW Output | `GPIO 1` | `0=ON, 1=OFF` | Supplemental LED canopy bar |

> [!TIP]
> **5V Relay Coil Note**: Ensure the relay module's `VCC` is connected to **`5V / VIN`** (not `3.3V`) and the **`JD-VCC` jumper** is seated so the optocoupler LED and mechanical coil switch cleanly on every command.

---

## 🖥️ 4 Intelligent Monitoring Dashboards

All dashboards live inside [`FINAL-SIH-WEB`](FINAL-SIH-WEB/) (`http://localhost:5173`) and update Chart.js graphs **in-place every 1 second** (`chart.update('none')`) without flicker:

| Dashboard | Route | Live Metrics & Charts | Special Capabilities |
| :--- | :--- | :--- | :--- |
| **🌬️ Air & Pollution** | `/dashboard/air` | Air Temp, Humidity, MQ-2 Gas/Smoke, Heat Index, Rain Status, Drought & ET₀ Loss, Lux, Grow Light Relay | Section-by-section Voice (Overview, Events, Air Intelligence), Auto/Manual Grow Light toggle |
| **💧 Water Quality** | `/dashboard/water` | Water pH (`0–14` axis), TDS (`ppm`), Turbidity, Irrigation Safety Score | Dedicated Water Quality Intelligence & Voice; clean view without Water Temp or Pump Activity clutter |
| **🌿 Plant Health & Growth** | `/dashboard/plant` | Soil Moisture (`%`), Crop Health AI, Plant Health Score, Disease Risk, Live Canopy + Manual Upload | **6-Card N-P-K & Micronutrient Matrix** (`N`, `P`, `K`, `Zn`, `Fe`, `Mg`) with low-cost Indian organic remedies (*Jeevamrut, Wood Ash, Bone Meal, Epsom Salt*) + audio button on **every card face** |
| **🐛 Pest AI Monitoring** | `/dashboard/pest` | YOLO11 Live & Manual Specimen Upload with Annotated Bounding Boxes, Pest Risk Index | Real-time YOLO11 (`102 classes`) bounding-box overlay; **strict `NULL`** on AI cards when no active AI output exists; charts & recommendations persist from MongoDB/Redis |
| **🔔 Notifications & Alerts** | `/notifications` | `ALL`, `UNREAD`, `CRITICAL` filters, Mark Read / Mark All Read | **Alerts Audio** page summary button + individual **Listen / सुनें** voice button on every alert card |

---

## 🗣️ Bilingual (`EN ↔ हिंदी`) & Neural Voice Engine

IOTREX is built from the ground up for Indian farmers and agronomists:

1. **Zero-Miss Full DOM Translation (`LanguageContext.jsx` + `hindiTranslator.js`)**
   - Uses a `TreeWalker` + `MutationObserver` with `WeakMap` original-text caching to translate **100% of visible UI text and numbers (`0–9 → ०–९`)** instantaneously and restore English cleanly on toggle.
2. **Live Canvas Chart.js Translation (`registerHindiChartPlugin`)**
   - A global Chart.js plugin (`enviroxHindiCharts`) automatically translates chart titles, dataset legends, axis labels, and tick numerals directly inside `<canvas>` elements whenever the user toggles **हिंदी**.
3. **Section-by-Section & Per-Card Neural Voice (`speechService.js` + `AudioVoiceButton.jsx`)**
   - Automatically selects the highest-quality Neural/Enhanced voice available on the OS/browser:
     - **Hindi (`hi-IN`)**: `Google हिन्दी`, `Swara`, `Kiyara`, `Lekha (Enhanced)`
     - **English (`en-IN` / `en-US`)**: `Neerja`, `Isha / Rishi / Veena (Enhanced)`, `Google UK/US English`, `Samantha (Enhanced)`
   - Per-button `activeSpeakerId` state ensures clicking a new section or nutrient card cleanly stops the previous audio and speaks **only that specific section or card**.

---

## 🧠 YOLO11 Computer Vision Server

The local AI microservice (`FINAL-SIH-WEB/inference_server.py`) runs on **FastAPI + Uvicorn (`http://127.0.0.1:8001`)** using Ultralytics **YOLO11 (`best.pt`, 102 pest & crop classes)**:

- **Real Bounding-Box Inference**: Uploading a photo in `/dashboard/pest` or `/dashboard/plant` sends the image to `/api/ai/predict/pest` or `/api/ai/predict/plant`, returns annotated bounding boxes, confidence scores, and immediately updates the dashboard charts.
- **Strict `NULL` Integrity**: When no active AI detection has occurred, AI overview cards strictly display **`NULL`** (never stale or hardcoded mock detections), while historical charts and recommendations continue loading seamlessly from Redis/MongoDB.

---

## 📂 Repository Structure

```text
IOT/
├── README.md                          # Comprehensive documentation (this file)
├── start_all.sh                       # 1-command launcher (Web :5173 + Test UI :5174 + Serial CLI)
├── run_serial_terminal.sh             # Interactive ESP32-S3 Serial Terminal launcher
├── PLANT_TEST.png                     # Sample plant leaf specimen for YOLO11 testing
├── docs/
│   └── images/                        # Custom crisp SVG banners, pinout, architecture & charts
├── code-esp/                          # Consolidated ESP-IDF firmware for ESP32-S3
│   ├── CMakeLists.txt
│   ├── sdkconfig.defaults
│   ├── main/
│   │   ├── main.c                     # Single-file FreeRTOS firmware (8 sensors + 2 relays + Wi-Fi)
│   │   └── CMakeLists.txt
│   └── docs/                          # Hardware wiring, Wi-Fi setup, API & test reports
├── FINAL-SIH-WEB/                     # Main Full-Stack Web Platform (React 19 + Vite 8 + Node API)
│   ├── inference_server.py            # FastAPI YOLO11 AI Server (:8001)
│   ├── best.pt                        # Trained YOLO11 weights (102 classes)
│   ├── server/
│   │   ├── apiBridge.js               # Embedded REST API & CORS middleware
│   │   ├── esp32SerialService.js      # Dual USB/Wi-Fi telemetry + immediate Redis/MongoDB sync
│   │   ├── telemetryPipeline.js       # Offline-first Redis → MongoDB → NULL pipeline
│   │   └── actuatorService.js         # Zero-reset Pump & Grow Light dispatch
│   └── src/
│       ├── context/LanguageContext.jsx # Full EN ↔ हिंदी DOM & Chart translator
│       ├── utils/hindiTranslator.js   # Phrase dictionary, Devanagari digits & Chart.js plugin
│       ├── utils/speechService.js     # Ranked Neural/Enhanced TTS engine
│       ├── components/AudioVoiceButton.jsx
│       ├── pages/Notifications.jsx    # Notifications & Alerts with Summary + Per-Card Voice
│       └── dashboard/                 # Air, Water, Plant (N-P-K Matrix), Pest dashboards
├── smart-farming-test-dashboard/      # Hardware Diagnostics & Raw Sensor UI (:5174)
│   └── src/App.jsx                    # Auto-polls /api/hardware/live (1000ms) + Relay controls
└── tools/
    └── terminal_serial.py             # Simplified Serial Monitor + 50ms zero-reset cmd queue
```

---

## 🌐 REST API Reference

| Endpoint | Method | Port | Description |
| :--- | :---: | :---: | :--- |
| `/api/hardware/live` | `GET` | `5173` | Live 8-sensor ESP32-S3 telemetry + relay states (Redis-backed, `<5ms`) |
| `/api/hardware/control` | `POST` | `5173` | Zero-reset Pump / Grow Light control (`{ "pump": "ON" \| "OFF", "light": "ON" \| "OFF" }`) |
| `/api/controls` | `POST` | `5173` | Main platform actuator dispatch (rate-limited at `120 req / 10s`) |
| `/api/telemetry` | `GET` | `5173` | Historical & live time-series data for all 4 dashboards (Redis → MongoDB → `NULL`) |
| `/api/alerts` | `GET` | `5173` | Fetch system alerts & threshold notifications |
| `/api/alerts/read-all` | `POST` | `5173` | Mark all alerts as read |
| `/api/ai/predict/pest` | `POST` | `5173 → 8001` | Proxies image upload to YOLO11 FastAPI for 102-class pest detection + bounding boxes |
| `/api/ai/predict/plant` | `POST` | `5173 → 8001` | Proxies leaf image upload for crop health & disease classification |

### Interactive Serial Terminal Commands (`./run_serial_terminal.sh`)

| Command | Action |
| :--- | :--- |
| `PUMP ON` / `PUMP OFF` | Toggle Irrigation Pump Relay (`GPIO 17`, Active LOW) |
| `LIGHT ON` / `LIGHT OFF` | Toggle Grow Light Relay (`GPIO 1`, Active LOW) |
| `STATUS` | Print aligned live snapshot of all 8 sensors, relays, and Wi-Fi IP |
| `SCAN` | Non-disconnecting 2.4 GHz Wi-Fi network scan (channels 1–13) |
| `WIFI <SSID> <PASS>` | Save new Wi-Fi credentials to NVS and reconnect with exponential backoff |
| `HELP` | Show simplified CLI help reference |

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Node.js** `v18+` & **npm**
- **Python** `3.11+` (for YOLO11 AI & Serial Terminal)
- **MongoDB** (`127.0.0.1:27017`) & **Redis** (`127.0.0.1:6379`) running locally
- **ESP-IDF v5.x** *(only required when reflashing `code-esp/main/main.c`)*

### 2. Install Dependencies & Configure Environment
```bash
# 1. Start MongoDB & Redis (macOS Homebrew example)
brew services start mongodb-community
brew services start redis

# 2. Install Main Platform dependencies & create .env
cd FINAL-SIH-WEB
cp .env.example .env
npm install

# 3. Set up YOLO11 Python virtual environment
python3 -m venv .venv-ai
.venv-ai/bin/pip install ultralytics torch fastapi uvicorn opencv-python-headless pillow python-multipart

# 4. Install Hardware Test Dashboard dependencies
cd ../smart-farming-test-dashboard
npm install
```

### 3. Launch the Complete Ecosystem
```bash
# Terminal 1: Start YOLO11 AI Inference Server (:8001)
cd FINAL-SIH-WEB && npm run ai

# Terminal 2: Launch Main Platform (:5173) + Hardware Test UI (:5174) + Serial Terminal
cd .. && ./start_all.sh
```

| Service | Local URL | Purpose |
| :--- | :--- | :--- |
| **Main Smart Farming Platform** | `http://localhost:5173` | Full 4-dashboard web app, EN/HI translation, Neural Voice, Reports |
| **Hardware Diagnostics UI** | `http://localhost:5174` | Raw sensor verification, voltage readouts & 1-click relay testing |
| **YOLO11 AI Inference API** | `http://127.0.0.1:8001` | FastAPI + Ultralytics `best.pt` object detection service |

---

## 🛠️ Flashing ESP32-S3 Firmware (Optional)

```bash
cd code-esp
idf.py set-target esp32s3
idf.py build
idf.py -p /dev/cu.usbmodem* flash
```

---

## 🤝 Contributing & License

Built with dedication for **Smart Agriculture, Sustainable Water Conservation, and Accessible Farmer-First AI**.

<div align="center">
  <sub>Made with ❤️ by the <b>IOTREX</b> Team • IoT • Edge AI • Precision Agriculture</sub>
</div>
