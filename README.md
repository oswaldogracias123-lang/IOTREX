<div align="center">

<img src="docs/images/hero-banner.svg" alt="IOTREX — Autonomous AI & IoT Smart Farming Ecosystem" width="100%" />

<br/><br/>

[![Live Web App](https://img.shields.io/badge/Live%20App-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://iotrex-web.vercel.app)
[![Cloud API](https://img.shields.io/badge/Cloud%20API-Render-46E3B7?style=for-the-badge&logo=render&logoColor=0f172a)](https://iotrex.onrender.com)
[![ESP32-S3](https://img.shields.io/badge/Hardware-ESP32--S3%20(ESP--IDF)-E7352C?style=for-the-badge&logo=espressif&logoColor=white)](code-esp/main/main.c)
[![React 19](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite%208-61DAFB?style=for-the-badge&logo=react&logoColor=0f172a)](FINAL-SIH-WEB/package.json)
[![MongoDB Atlas](https://img.shields.io/badge/Database-MongoDB%20Atlas%20%2B%20Redis-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](FINAL-SIH-WEB/server/telemetryPipeline.js)
[![YOLO11](https://img.shields.io/badge/Vision%20AI-3--Model%20Unified%20YOLO11-8B5CF6?style=for-the-badge&logo=pytorch&logoColor=white)](FINAL-SIH-WEB/inference_server.py)
[![Trilingual](https://img.shields.io/badge/Voice%20%26%20UI-EN%20%E2%86%94%20%E0%A4%B9%E0%A4%BF%E0%A4%A8%E0%A5%8D%E0%A4%A6%E0%A5%80%20%E2%86%94%20%E0%A4%AE%E0%A4%B0%E0%A4%BE%E0%A4%A0%E0%A5%80-F59E0B?style=for-the-badge)](FINAL-SIH-WEB/src/utils/marathiTranslator.js)

<p align="center">
  <strong>End-to-End Precision Agriculture Platform uniting ESP32-S3 Edge Firmware, Raspberry Pi Live Canopy Camera, Refresh-Proof Auto-Starting Telemetry Charts, MongoDB Atlas + Redis Persistence, Vercel + Render Cloud Hosting, Unified 3-Model YOLO11 Vision AI (102 Pests + 29 Crop Diseases + 18 IUCN Endangered Indian Flora), Full English / Hindi / Marathi UI, Instant Neural Human Voice, Ask IOTREX Voice Assistant, Multi-Crop Govt-Rate Kisan Khata, and Responsive Cross-Device Design.</strong>
</p>

[System Architecture](#-system-architecture) •
[Cloud Deployment](#-cloud-deployment-vercel--render--mac-bridge) •
[Hardware Pinout](#-esp32-s3-hardware-pinout--wiring) •
[Dashboards & AI](#-4-intelligent-monitoring-dashboards) •
[Security](#-security-architecture) •
[API Reference](#-rest-api-reference) •
[Quick Start](#-quick-start-guide)

</div>

---

## 🌟 Executive Overview

**IOTREX** is a production-ready, full-stack **Smart Farming & Controlled-Environment Agriculture (CEA)** ecosystem designed for real field reliability across **phones, tablets, laptops, and desktops**:

| Pillar | What IOTREX Delivers |
| :--- | :--- |
| **☁️ Cloud-Ready (Vercel + Render)** | Frontend hosted on **Vercel** (`https://iotrex-web.vercel.app`) with `/api/*` rewrites to **Render** (`https://iotrex.onrender.com`, `CLOUD_MODE=true`). Tablets and phones open the live dashboard with **zero cables and zero local files**. |
| **🔌 Edge Hardware (ESP32-S3)** | Single-file consolidated ESP-IDF FreeRTOS firmware (`code-esp/main/main.c`) driving **8 physical sensors** and **2 Active-LOW 5V relays** (Irrigation Pump & Grow Light) over USB-CDC Serial + Wi-Fi (2.4 GHz, channels 1–13). |
| **📹 Live Canopy Camera (Raspberry Pi)** | MJPG-Streamer (`ossie.local:8080`) proxied through `/api/camera/stream` & `/api/camera/capture` with live MJPEG frame sniffing (`<1ms` cached capture) and HTTPS Cloudflare Tunnel support (`npm run bridge:cloud`) for remote cloud viewing. |
| **🗄️ MongoDB Atlas + Redis Pipeline** | Real-time Mac USB telemetry syncs straight to **MongoDB Atlas (`IOTrex`)** and **Redis**, with automatic online/offline fallback (**Live USB/Atlas `<30s` → Redis Cache → Latest MongoDB Snapshot → `NULL`**) and a 5s cloud refresh TTL. |
| **🧠 Unified 3-Model YOLO11 Vision AI** | FastAPI microservice (`inference_server.py`, `:8001`) running **3 custom YOLO11 models**: **IP102 Pest Detection** (`best.pt`, `102` pest classes), **PlantDoc Crop & Disease** (`plant.pt`, `29` classes, `63.6%` mAP@50), and **IUCN Endangered Indian Flora & Disease** (`endangered.pt`, `18` classes, `74.1%` mAP@50) in a confidence-ranked unified engine (`~44 ms` combined) + OpenCV canopy fallback. |
| **🗣️ EN ↔ हिन्दी ↔ मराठी + Instant Neural Human Voice** | Full trilingual DOM & Chart.js translation (`hindiTranslator.js`, `marathiTranslator.js`), Devanagari numerals (`०–९`), **Instant Sentence-Streaming Microsoft Neural Human Voices** (`/api/tts` — `hi-IN-SwaraNeural`, `mr-IN-AarohiNeural`, `en-IN-NeerjaExpressiveNeural` with hover pre-warm & `0 ms` cached replay), and the floating **"Ask IOTREX"** two-way Voice Assistant. |
| **💰 Multi-Crop Kisan Khata + Live Govt. Rates** | Farmer-friendly 1-2-3 account book (`/dashboard/kisan-hub`) with unlimited crops, 1-tap **AGMARKNET (`data.gov.in`) Mandi Prices**, **Dept. of Fertilizers Official MRPs** (`Urea ₹242`, `DAP ₹1,350`, etc.), optional **custom farmer price override**, Cash/UPI/Udhar tracking, Excel/CSV export, and background **7:00 AM Daily WhatsApp Krishi Brief**. |
| **📈 Smart Recommendations & Refresh-Proof Charts** | Prioritized trilingual agronomic advisor (`agronomicAdvisor.js`) with concrete Indian bio-remedies + server-side auto-recording chart history (`GET /api/charts/history`) + `localStorage` persistence so charts never reset on page refresh. |
| **📱 Responsive Cross-Device UI + Offline PWA** | Full phone/tablet/desktop layout (`src/responsive.css`) with mobile hamburger drawer, 3-way language pill, scrollable tables, optical Devanagari button centering, and offline-first PWA caching (`sw.js`). |
| **🔒 Hardened Security** | `scrypt` salted password hashing, timing-safe JWT & `X-API-Key` auth, RBAC on hardware/camera/AI/write endpoints, SSRF metadata blocking, strict CORS, HSTS & frame headers, and `X-AI-Key` protection on the AI server. |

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
      <sub><b>YOLO11 IP102 Pest Detection (102 Classes)</b></sub>
    </td>
  </tr>
</table>

---

## 🏗️ System Architecture

<div align="center">
  <img src="docs/images/system-architecture.svg" alt="IOTREX End-to-End System Architecture" width="100%" />
</div>

### ☁️ Cloud Deployment (Vercel + Render + Mac Bridge)

```mermaid
flowchart LR
    ESP["ESP32-S3<br/>(USB Serial)"] --> MAC["Mac Host<br/>Serial Bridge + YOLO11 (:8001)"]
    PI["Raspberry Pi Camera<br/>(ossie.local:8080)"] --> MAC
    MAC -->|Live Telemetry| ATLAS["MongoDB Atlas<br/>(IOTrex Cloud DB)"]
    MAC -->|Option A Dual HTTPS Tunnels| RENDER["Render Backend<br/>(standaloneServer.js • CLOUD_MODE)"]
    ATLAS <--> RENDER
    RENDER <-->|/api/* Rewrites| VERCEL["Vercel Frontend<br/>(iotrex-web.vercel.app)"]
    VERCEL <--> TAB["Tablets • Phones • Laptops<br/>(Zero Cables / Zero Local Files)"]

    style ESP fill:#7f1d1d,stroke:#ef4444,color:#ffffff
    style PI fill:#1e3a8a,stroke:#60a5fa,color:#ffffff
    style MAC fill:#14532d,stroke:#22c55e,color:#ffffff
    style ATLAS fill:#065f46,stroke:#34d399,color:#ffffff
    style RENDER fill:#0f766e,stroke:#2dd4bf,color:#ffffff
    style VERCEL fill:#111827,stroke:#9ca3af,color:#ffffff
    style TAB fill:#312e81,stroke:#818cf8,color:#ffffff
```

### 🛡️ Online / Offline Telemetry Fallback Hierarchy

```mermaid
flowchart LR
    A["ESP32-S3 Live Sensors<br/>(USB Serial / Fresh Atlas &lt;30s)"] -->|Online| B["Live Telemetry<br/>Redis + MongoDB Atlas"]
    A -.->|Offline / Unplugged| C{"Redis / Memory Cache<br/>(5s Cloud TTL)"}
    C -->|Cache Hit| D["Serve Latest Snapshot"]
    C -.->|Cache Miss| E{"MongoDB Atlas IOTrex<br/>(All 4 Sensor Collections)"}
    E -->|Docs Found| F["Serve Complete Historical Snapshot<br/>(Temp, Hum, Lux, Gas, Rain, pH, TDS, Soil)"]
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
> **5V Relay Coil Note**: Connect the relay module's `VCC` to **`5V / VIN`** (not `3.3V`) with the **`JD-VCC` jumper** seated so the optocoupler LED and coil switch reliably. Configure Wi-Fi credentials via ESP-IDF `menuconfig` (`CONFIG_WIFI_SSID` / `CONFIG_WIFI_PASSWORD`) or a local gitignored `secrets.h`.

---

## 🖥️ 4 Intelligent Monitoring Dashboards

All dashboards live inside [`FINAL-SIH-WEB`](FINAL-SIH-WEB/) (Production: `https://iotrex-web.vercel.app`, Local: `http://localhost:5173`) and update Chart.js graphs **in-place** without flicker:

| Dashboard | Route | Live Metrics & Charts | Special Capabilities |
| :--- | :--- | :--- | :--- |
| **🌬️ Air & Pollution** | `/dashboard/air` | Environment Status (`0–100`), Air Temp, Humidity, MQ-2 Gas/Smoke, Heat Index, Rain Status, Drought & ET₀ Loss, Lux, Grow Light Relay | Online/offline MongoDB Atlas calculation across all 5 environmental factors, Section-by-section Neural Voice, Auto/Manual Grow Light control |
| **💧 Water Quality** | `/dashboard/water` | Water pH (`0–14`), TDS (`ppm`), Turbidity, Irrigation Safety Score | Dedicated Water Quality Intelligence & Neural Voice |
| **🌿 Plant Health & Growth** | `/dashboard/plant` | Soil Moisture (`%`), Crop Type (***Capsicum annuum*** / Green Chilli), Health Score, Disease Risk, Live Canopy + Plant CV Diagnostics + Manual Upload | Unified 3-panel layout (`PlantLiveDiagnostics.jsx`), **6-Card N-P-K & Micronutrient Matrix** (`N`, `P`, `K`, `Zn`, `Fe`, `Mg`) with Indian organic remedies + per-card voice |
| **🐛 Pest AI Monitoring** | `/dashboard/pest` | Live Pest Camera + Dedicated YOLO11 Diagnostics + Manual Specimen Upload with Annotated Bounding Boxes | `PestLiveDiagnostics.jsx` running 102-class IP102 YOLO11 (`best.pt`), Auto / Manual / Stop scan modes, strict `NULL` when no pest detected |
| **🔔 Notifications & Alerts** | `/notifications` | `ALL`, `UNREAD`, `CRITICAL` filters, Mark Read / Mark All Read | Alerts summary voice + individual **Listen / सुनें** button on every card |

---

## 🧠 Dual-Engine Computer Vision Server (`inference_server.py`)

The FastAPI + Uvicorn microservice (`FINAL-SIH-WEB/inference_server.py`, port `8001`) cleanly separates **Pest Detection** from **Plant Canopy Health**:

- **Pest AI (`ai_type="pest"`)**: Runs Ultralytics **YOLO11 (`best.pt`)**, trained on the **IP102 dataset (102 insect pest classes)**, returning pixel-accurate annotated frames, confidence scores, severity levels, and IPM recommendations.
- **Plant Canopy CV (`ai_type="disease"`)**: Runs a dedicated OpenCV HSV chlorophyll/chlorosis/necrosis analyzer (`analyze_plant_canopy_cv`, ~10–25 ms/frame) that detects green canopy foliage, chlorosis patches, and necrotic lesions with a strict foliage-presence gate (returns `NULL` when no plant is in frame).
- **Protected Access**: Supports `X-AI-Key` (`AI_SERVER_KEY`) and restricted CORS origins when exposed over Cloudflare Tunnel for Render.

---

## 🔒 Security Architecture

- **Password & Token Security**: Passwords are hashed with `crypto.scryptSync` + 16-byte random salt (`scrypt:<salt>:<hash>`) and verified via `crypto.timingSafeEqual`. Legacy plaintext passwords transparently upgrade on valid login. JWTs and `X-API-Key` checks use `crypto.timingSafeEqual` with no public hardcoded fallback secrets.
- **Authentication & RBAC**: Removed `'users'` from generic table access (`syncEngine.js`); removed client-side login bypasses and client-side role elevation (`AuthContext.jsx`, `Login.jsx`); enforced `authenticateRequest()` on `/api/data/*` writes, `/api/hardware/control`, `/api/esp32/*`, `/api/camera/stream-url`, and `/api/ai/server-url`, plus rate limiting on `/api/auth/login` and `/api/auth/register`.
- **SSRF, DoS & Header Hardening**: Removed untrusted `?ip=` / `?streamUrl=` proxy query overrides, added `isSafeOutboundUrl()` blocking cloud metadata targets (`169.254.169.254`, `metadata.google.internal`), added bounded `readRequestBody()` payload limits (`413`), locked CORS to `https://iotrex-web.vercel.app` (+ localhost), and configured HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` in `vercel.json` and `apiBridge.js`.
- **Secret Hygiene**: `.env`, `secrets.h`, `cloud_tunnels.json`, `dual_tunnels.json`, and `*.xlsx` exports are gitignored, and firmware Wi-Fi passwords were removed from `code-esp/main/main.c`.

---

## 🗣️ Bilingual (`EN ↔ हिंदी`) & Neural Voice Engine

1. **Zero-Miss Full DOM Translation (`LanguageContext.jsx` + `hindiTranslator.js`)**: `TreeWalker` + `MutationObserver` with `WeakMap` caching translates 100% of UI text and numerals (`0–9 → ०–९`) instantaneously.
2. **Live Canvas Chart.js Translation (`registerHindiChartPlugin`)**: Translates chart titles, legends, axis labels, and tick numerals directly inside `<canvas>` elements.
3. **Section-by-Section & Per-Card Neural Voice (`speechService.js` + `AudioVoiceButton.jsx`)**: Automatically ranks and selects OS/browser Neural voices (`hi-IN` & `en-IN`/`en-US`) with per-section `activeSpeakerId` control.

---

## 📂 Repository Structure

```text
IOT/
├── README.md                                  # Complete project documentation
├── .gitignore                                 # Ignores .env, *.xlsx, tunnels, secrets.h, builds
├── start_all.sh                               # Local launcher (Web :5173 + Test UI :5174 + Serial CLI)
├── run_serial_terminal.sh                     # Interactive ESP32-S3 Serial Terminal launcher
├── docs/images/                               # Custom SVG hero banner, architecture, pinout & charts
├── code-esp/                                  # Consolidated ESP-IDF firmware for ESP32-S3
│   ├── CMakeLists.txt
│   ├── sdkconfig.defaults
│   ├── main/main.c                            # FreeRTOS firmware (8 sensors + 2 relays + Wi-Fi)
│   └── docs/                                  # Wiring, Wi-Fi, API & test reports
├── FINAL-SIH-WEB/                             # Main Full-Stack Web Platform (React 19 + Vite 8 + Node API)
│   ├── vercel.json                            # Vercel security headers + Render /api/* rewrites
│   ├── inference_server.py                    # FastAPI YOLO11 (102 pest classes) + OpenCV Plant CV (:8001)
│   ├── best.pt                                # Trained YOLO11 weights (IP102)
│   ├── scripts/
│   │   └── start_mac_cloud_bridge.js          # Option A Dual HTTPS Cloudflare Tunnel (Pi Cam + YOLO11 -> Render)
│   ├── server/
│   │   ├── standaloneServer.js                # Render/Cloud standalone Node HTTP server (0.0.0.0:$PORT)
│   │   ├── apiBridge.js                       # Hardened REST API, HTTPS camera proxy, CLOUD_MODE & RBAC
│   │   ├── esp32SerialService.js              # Dual USB/Wi-Fi telemetry + Redis/MongoDB Atlas sync
│   │   ├── telemetryPipeline.js               # Online/Offline Atlas -> Redis -> MongoDB pipeline
│   │   ├── syncEngine.js                      # MongoDB + Redis cache engine & table allowlist
│   │   └── actuatorService.js                 # Zero-reset Pump & Grow Light dispatch
│   └── src/
│       ├── responsive.css                     # Global responsive rules (Phones, Tablets, Laptops, Desktops)
│       ├── context/                           # AuthContext, AiScanContext, LanguageContext, CameraContext
│       ├── components/                        # Nav (mobile drawer), Header, Footer, PlantLiveDiagnostics,
│       │                                      # PestLiveDiagnostics, AiPanelsUnified.css, AudioVoiceButton
│       ├── pages/                             # Home, About, Monitoring, Contact, Login, Register, Profile, Notifications
│       └── dashboard/                         # Air, Water, Plant (N-P-K Matrix), Pest dashboards
├── smart-farming-test-dashboard/              # Hardware Diagnostics & Raw Sensor UI (:5174)
└── tools/
    └── terminal_serial.py                     # Serial Monitor + 50ms zero-reset command queue
```

---

## 🌐 REST API Reference

| Endpoint | Method | Auth | Description |
| :--- | :---: | :---: | :--- |
| `/api/health` | `GET` | Public | MongoDB Atlas & Redis cache health status |
| `/api/auth/register` | `POST` | Rate-limited | Register user with `scrypt` salted password hash, returns JWT |
| `/api/auth/login` | `POST` | Rate-limited | Verify `scrypt` password, returns 7-day HS256 JWT |
| `/api/overview` | `GET` | Public | Latest air, water, plant, pest, and unresolved alerts |
| `/api/environment/status` | `GET` | Public | 5-factor Environment Status score (`0–100`) & rating |
| `/api/hardware/live` | `GET` | Public | Live 8-sensor ESP32-S3 telemetry + relay states |
| `/api/hardware/control` | `POST` | JWT / API Key | Zero-reset Pump / Grow Light control |
| `/api/data/:table` | `GET` / `POST` | `POST`: JWT / API Key | Query/insert allowlisted telemetry tables (`users` excluded) |
| `/api/camera/status` | `GET` | Public | Camera connectivity & configured stream status |
| `/api/camera/stream` | `GET` | Public | HTTP/HTTPS MJPEG stream proxy + live frame sniffer |
| `/api/camera/capture` | `GET` | Public | Instant cached (`<1ms`) or live JPEG snapshot |
| `/api/camera/stream-url` | `POST` | JWT / API Key | Update camera stream URL (SSRF-validated) |
| `/api/ai/server-url` | `GET` / `POST` | `POST`: JWT / API Key | View or update YOLO11 AI server target URL |
| `/api/ai/live-frame-diagnose` | `GET` | Public | Live camera frame diagnosis (`?mode=plant` or `?mode=pest`) |
| `/api/ai/predict/pest` | `POST` | Public | Manual photo upload → YOLO11 102-class pest detection |
| `/api/ai/predict/disease` | `POST` | Public | Manual leaf photo upload → OpenCV Plant Canopy CV |

---

## 🚀 Quick Start Guide

### 1. Local Development (Mac / Linux)
```bash
# 1. Install Main Platform dependencies & configure .env
cd FINAL-SIH-WEB
cp .env.example .env
npm install

# 2. Set up Python AI environment
python3 -m venv .venv-ai
.venv-ai/bin/pip install ultralytics torch fastapi uvicorn opencv-python-headless pillow python-multipart

# 3. Start YOLO11 AI Server (:8001)
npm run ai

# 4. In a second terminal, launch Main Platform (:5173) + Test UI (:5174) + Serial Terminal
cd .. && ./start_all.sh
```

### 2. Cloud Deployment (Vercel + Render + Mac Hardware Bridge)
1. **Render (Backend Web Service)**:
   - **Root Directory**: `FINAL-SIH-WEB` | **Build**: `npm install` | **Start**: `npm run server`
   - **Environment Variables**: `CLOUD_MODE=true`, `MONGODB_URI=<Atlas URI>`, `MONGODB_DB_NAME=IOTrex`, `JWT_SECRET=<random>`, `ENVIROX_API_KEY=<random>`, *(optional)* `REDIS_URI=<Upstash URI>`, `AI_SERVER_KEY=<random>`.
2. **Vercel (Frontend)**:
   - **Root Directory**: `FINAL-SIH-WEB` | **Build**: `npm run build` | **Output**: `dist`
   - `FINAL-SIH-WEB/vercel.json` automatically rewrites `/api/*` and `/data` to your Render backend and applies security headers.
3. **Mac Hardware + Camera/AI Bridge** *(with ESP32 plugged into USB & Raspberry Pi on Wi-Fi)*:
   ```bash
   cd FINAL-SIH-WEB
   npm run ai                                                   # Terminal 1: YOLO11 (:8001)
   npm run dev                                                  # Terminal 2: ESP32 USB -> MongoDB Atlas
   npm run bridge:cloud -- --render https://iotrex.onrender.com # Terminal 3: HTTPS tunnels for Pi Cam + AI
   ```
4. **Open on any Tab / Phone / Laptop**: https://iotrex-web.vercel.app

---

## 🛠️ Flashing ESP32-S3 Firmware (Optional)

```bash
cd code-esp
idf.py set-target esp32s3
idf.py build
idf.py -p /dev/cu.usbmodem* flash
```

---

## Founders

| Founder | Role | LinkedIn | Focus Areas |
| :--- | :--- | :--- | :--- |
| **Oswaldo Peter Gracias** *(Oswaldo Gracias)* | **Founder — Technical & Business** | [LinkedIn](https://www.linkedin.com/in/oswaldo-gracias-875a64452/) | Technical Architecture, ESP32-S3 & IoT Engineering, Unified YOLO11 Computer Vision, Full-Stack Cloud & Product Strategy |
| **Tarannum Malik** | **Founder — Business Management & Marketing** | [LinkedIn](https://www.linkedin.com/in/tarannum-malik-819119363/) | Business Management, Brand Positioning, Marketing, Farmer Outreach & Growth Operations |

- **Official Website**: https://iotrex.in (Cloud Mirror: https://iotrex-web.vercel.app)
- **Contact**: `iotrex@gmail.com`

---

## License & Credits

Built with dedication for **Smart Agriculture, Sustainable Water Conservation, and Accessible Farmer-First AI**.

<div align="center">
  <sub>Built by <b>IOTREX</b> (Oswaldo Peter Gracias &amp; Tarannum Malik) • IoT • Edge AI • Precision Agriculture</sub>
</div>
