<div align="center">

<a href="https://www.iotrex.in">
  <img src="FINAL-SIH-WEB/public/Photos/iotrex-og-logo.png" alt="IOTREX — Transforming Farm Signals into Smart Decisions" width="520" />
</a>

<br/><br/>

[![Website](https://img.shields.io/badge/Website-iotrex.in-124500?style=flat-square)](https://www.iotrex.in)
[![Cloud API](https://img.shields.io/badge/API-Render%20Cloud-1f2937?style=flat-square)](https://iotrex.onrender.com)
[![Firmware](https://img.shields.io/badge/Firmware-ESP32--S3-374151?style=flat-square)](code-esp/esp32.ino)
[![Frontend](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite%208-1e3a5f?style=flat-square)](FINAL-SIH-WEB/package.json)
[![Database](https://img.shields.io/badge/Data-MongoDB%20Atlas%20%2B%20Redis-14532d?style=flat-square)](FINAL-SIH-WEB/server/telemetryPipeline.js)
[![Vision AI](https://img.shields.io/badge/Vision-YOLO11%20Unified%203--Model-3f6212?style=flat-square)](FINAL-SIH-WEB/inference_server.py)
[![Languages](https://img.shields.io/badge/UI%20%26%20Voice-EN%20%7C%20HI%20%7C%20MR-4b5563?style=flat-square)](FINAL-SIH-WEB/src/locales/translations.js)

<p align="center">
  <strong>Smart Agriculture &amp; Controlled-Environment Telemetry Platform</strong><br/>
  ESP32-S3 Sensor Nodes &middot; Raspberry Pi Live Vision &middot; Unified 3-Model YOLO11 AI &middot; Multilingual Neural Voice &middot; Govt-Rate Kisan Khata
</p>

<p align="center">
  <a href="#overview">Overview</a> &middot;
  <a href="#architecture">Architecture</a> &middot;
  <a href="#hardware-pinout">Hardware Pinout</a> &middot;
  <a href="#vision-ai-engine">Vision AI</a> &middot;
  <a href="#platform-capabilities">Platform</a> &middot;
  <a href="#security">Security</a> &middot;
  <a href="#quick-start">Quick Start</a> &middot;
  <a href="#founders">Founders</a>
</p>

</div>

---

## Overview

**IOTREX** ([www.iotrex.in](https://www.iotrex.in)) is an end-to-end precision agriculture and greenhouse automation stack built for Indian farms. It connects physical field hardware (**ESP32-S3** + **ADS1115** + **Raspberry Pi Camera**) to a cloud-hosted web platform (**Vercel** + **Render** + **MongoDB Atlas** + **Redis**) and a local/tunneled **Unified 3-Model YOLO11** inference engine.

| Layer | Implementation |
| :--- | :--- |
| **Production Web App** | React 19 + Vite 8 deployed on Vercel at **[https://www.iotrex.in](https://www.iotrex.in)** with `/api/*` edge rewrites to Render (`CLOUD_MODE=true`). |
| **Edge Microcontroller** | ESP32-S3 reading 8 environmental/water/soil sensors via direct GPIO and a 16-bit ADS1115 ADC, driving 2 Active-LOW 5V relays (Irrigation Pump & Grow Light). |
| **Live Canopy Camera** | Raspberry Pi HD USB camera (`1280x720` MJPG-Streamer) with automated Cloudflare HTTPS tunnel sync into MongoDB Atlas so remote tablets and phones view live video with zero port forwarding. |
| **Unified 3-Model YOLO11** | FastAPI service (`inference_server.py`, port `8001`) running three custom-trained YOLO11 models: `plant.pt` (29 crop diseases), `endangered.pt` (12 IUCN endangered Indian flora + 6 disease symptoms), and `best.pt` (102 agricultural pests). |
| **Telemetry Persistence** | Sub-second USB Serial & HTTP ingestion persisted to Redis and MongoDB Atlas (`IOTrex`), with refresh-proof chart history (`GET /api/charts/history`) and graceful offline fallback. |
| **Interactive AI Copilot** | Floating **Ask IOTREX AI** voice and text assistant supporting English, Hindi, and Marathi — reads live sensors, executes authenticated relay commands, looks up Govt mandi rates, and speaks via sentence-streamed Neural Voice (`/api/tts`). |
| **Kisan Khata** | Multi-crop farm ledger (`/dashboard/kisan-hub`) integrated with AGMARKNET mandi benchmarks, Dept. of Fertilizers MRPs, optional custom farmer price overrides, and CSV/Excel export. |

---

## Field & Hardware Deployment

<table>
  <tr>
    <td align="center" width="33%">
      <img src="FINAL-SIH-WEB/public/Photos/hero.jpg" alt="Smart Greenhouse Field" width="100%" /><br/>
      <sub><b>Controlled Greenhouse &amp; Field Canopy</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="FINAL-SIH-WEB/public/Photos/Sensors1.jpg" alt="ESP32-S3 Sensor Array" width="100%" /><br/>
      <sub><b>ESP32-S3 + ADS1115 Multi-Sensor Node</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="FINAL-SIH-WEB/public/Photos/WaterPump.jpg" alt="Automated Irrigation Pump" width="100%" /><br/>
      <sub><b>Active-LOW Irrigation Pump (GPIO 17)</b></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="FINAL-SIH-WEB/public/Photos/Lighttube.jpg" alt="Grow Light Array" width="100%" /><br/>
      <sub><b>BH1750-Driven Grow Light Relay (GPIO 1)</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="FINAL-SIH-WEB/public/Photos/Leaf1.jpg" alt="Leaf Pathology Inspection" width="100%" /><br/>
      <sub><b>Crop Foliage &amp; Disease Diagnostics</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="FINAL-SIH-WEB/mealybugs-houseplant-pest.jpg" alt="YOLO11 Pest Detection" width="100%" /><br/>
      <sub><b>YOLO11 IP102 Pest Detection (102 Classes)</b></sub>
    </td>
  </tr>
</table>

---

## Architecture

<div align="center">
  <img src="docs/images/system-architecture.svg" alt="IOTREX System Architecture" width="100%" />
</div>

### End-to-End Cloud & Edge Data Flow

```mermaid
flowchart LR
    ESP["ESP32-S3 Node<br/>(USB Serial / Sensors / Relays)"] --> HOST["Edge Host<br/>Serial Bridge + YOLO11 (:8001)"]
    PI["Raspberry Pi Camera<br/>(MJPG-Streamer :8080)"] --> HOST
    HOST -->|Live Sensor Sync + Tunnel Config| ATLAS["MongoDB Atlas<br/>(IOTrex DB)"]
    HOST -->|Dual Cloudflare HTTPS Tunnels| RENDER["Render API Server<br/>(CLOUD_MODE=true)"]
    ATLAS <--> RENDER
    RENDER <-->|/api/* Rewrites| VERCEL["Vercel Edge<br/>(www.iotrex.in)"]
    VERCEL <--> CLIENT["Desktop / Tablet / Mobile<br/>(PWA + Neural Voice)"]

    style ESP fill:#1f2937,stroke:#4b5563,color:#f9fafb
    style PI fill:#1f2937,stroke:#4b5563,color:#f9fafb
    style HOST fill:#14532d,stroke:#22c55e,color:#f9fafb
    style ATLAS fill:#064e3b,stroke:#10b981,color:#f9fafb
    style RENDER fill:#111827,stroke:#6b7280,color:#f9fafb
    style VERCEL fill:#0f172a,stroke:#65b32e,color:#f9fafb
    style CLIENT fill:#14532d,stroke:#65b32e,color:#f9fafb
```

---

## Hardware Pinout

<div align="center">
  <img src="docs/images/esp32-s3-pinout.svg" alt="ESP32-S3 Pinout Reference" width="100%" />
</div>

### Direct ESP32-S3 GPIO Mapping (`code-esp/esp32.ino`)

| Module | Signal | ESP32-S3 Pin | Interface / Notes |
| :--- | :--- | :--- | :--- |
| **DHT22** (Temp & Humidity) | `DATA` | `GPIO 4` | Digital, 2 s sampling interval |
| **MQ-2** (Gas & Smoke) | `AOUT` | `GPIO 10` | Analog ADC baseline air monitoring |
| **Rain Sensor** | `DO / AO` | `GPIO 45` | Precipitation detection |
| **HC-SR04** (Tank Level) | `TRIG / ECHO` | `GPIO 5` / `GPIO 18` | Ultrasonic water tank safety interlock (`>= 5%` min) |
| **Water Pump Relay** | `IN` | `GPIO 17` | Active-LOW (`LOW = ON`, `HIGH = OFF`) |
| **Grow Light Relay** | `IN` | `GPIO 1` | Active-LOW (`LOW = ON`, `HIGH = OFF`) |
| **I2C Bus** (ADS1115 + BH1750) | `SDA / SCL` | `GPIO 40` / `GPIO 41` | Shared bus (`ADS1115: 0x48`, `BH1750: 0x23`) |

### ADS1115 16-Bit Analog Channels

| Channel | Sensor | Metric |
| :--- | :--- | :--- |
| `A0` | Water pH Probe (`PO`) | Water pH (`0 - 14`, neutral fallback guard on disconnected probe) |
| `A1` | TDS Sensor (`AOUT`) | Total Dissolved Solids (`ppm`, 25 C reference) |
| `A2` | Turbidity Sensor (`AOUT`) | Water clarity ADC |
| `A3` | Capacitive Soil Moisture | Root-zone moisture (`%`) |

---

## Vision AI Engine

The inference microservice (`FINAL-SIH-WEB/inference_server.py`) runs three dedicated YOLO11n weights with thread-safe locking (`anyio.to_thread.run_sync`), EXIF orientation normalization, `10 MB` payload limits, and `25 MP` Pillow decompression-bomb guards.

| Weight File | Domain | Classes | Validation mAP@50 | Validation mAP@50-95 | Inference Latency |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `plant.pt` | PlantDoc Crop & Leaf Pathology | 29 | 63.6% | 50.5% | ~22 ms |
| `endangered.pt` | IUCN Endangered Indian Flora + Symptoms | 18 | 74.1% | 64.3% | ~22 ms |
| `best.pt` | IP102 Agricultural Pest Detection | 102 | Production | Production | ~28 ms |

Plant health requests execute `plant.pt` and `endangered.pt` in a confidence-ranked unified pipeline with an OpenCV canopy health fallback when no bounding boxes are triggered. Pest requests run strictly on `best.pt` to prevent cross-domain false positives.

---

## Platform Capabilities

### Four Real-Time Monitoring Dashboards
- **Air & Pollution (`/dashboard/air`)**: Live temperature, humidity, lux, MQ-2 gas, rain status, Heat Index (Steadman formula), FAO-56 ET0 evapotranspiration loss, VPD & Dew Point charts, and authenticated Grow Light (`ON / OFF / AUTO`) controls.
- **Water Quality (`/dashboard/water`)**: Live water pH, TDS, turbidity, soil moisture interlocks, and authenticated Irrigation Pump (`ON / OFF / AUTO`) controls.
- **Plant Health & Growth (`/dashboard/plant`)**: Live Raspberry Pi camera + manual photo verification powered by `plant.pt` + `endangered.pt`, with agronomic remediation steps.
- **Pest Detection (`/dashboard/pest`)**: Live IP102 102-class pest detection with auto-scan backoff, manual specimen upload, and organic/IPM guidance.

### Ask IOTREX AI Copilot & Multilingual Neural Voice
- **Trilingual UI & Charts**: Instant switching between **English**, **Hindi**, and **Marathi** across pages, Chart.js axes/tooltips, and agronomic advisories.
- **Low-Latency Neural TTS (`/api/tts`)**: Sentence-streamed Microsoft Neural voices (`en-IN-NeerjaExpressiveNeural`, `hi-IN-SwaraNeural`, `mr-IN-AarohiNeural`) with parallel prefetch, hover pre-warming, and LRU audio caching.
- **Interactive AI Panel (`AskIotrexVoice.jsx`)**: Live sensor vitals strip with 0–100 Farm Health Score, real-time speech transcript, voice-triggered relay control (`POST /api/controls`), live Govt mandi rate lookup, and quick navigation chips.

### Multi-Crop Kisan Khata (`/dashboard/kisan-hub`)
- Unlimited crop ledgers with 1-tap **AGMARKNET** mandi benchmarks, **Dept. of Fertilizers** official MRPs, optional custom farmer price overrides, Cash/UPI/Udhar tracking, and CSV export.

---

## Security

- **Authentication & RBAC**: Salted `scrypt` password hashing, HMAC-SHA256 JWT tokens, timing-safe `X-API-Key` validation, and mandatory operator/admin authentication on actuator relays (`/api/controls`), notification dispatches, and camera/AI configuration routes.
- **SSRF & Injection Protection**: `isSafeOutboundUrl()` blocks cloud metadata endpoints; telemetry ingestion cannot overwrite stored camera URLs; `GET /api/data/:table` strips `$` NoSQL operators and clamps query limits.
- **Client & Transport Hardening**: HTML-escaped Blob-URL report rendering (eliminating `document.write` DOM XSS), strict CORS allowlist (`iotrex.in`, `www.iotrex.in`, `iotrex-web.vercel.app`), HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and scoped `Permissions-Policy`.

---

## Quick Start

### 1. Web Platform & Backend (`FINAL-SIH-WEB`)
```bash
cd FINAL-SIH-WEB
npm install
cp .env.example .env   # Configure MONGODB_URI, REDIS_URL, JWT_SECRET, ENVIROX_API_KEY
npm run dev            # Runs Vite frontend + Express/Node API bridge on http://localhost:5173
```

### 2. Unified 3-Model YOLO11 AI Server
```bash
cd FINAL-SIH-WEB
.venv-ai/bin/python inference_server.py   # Starts FastAPI on http://127.0.0.1:8001
```

### 3. Cloud Dual-Tunnel Bridge (Local Camera & AI to Render / Vercel)
```bash
cd FINAL-SIH-WEB
npm run bridge:cloud -- --render https://iotrex.onrender.com
```

### 4. Standalone Hardware Test Dashboard (Optional)
```bash
cd smart-farming-test-dashboard
npm install && npm run dev   # http://localhost:5174
```

---

## Repository Structure

```text
IOT/
├── code-esp/                     # ESP32-S3 firmware (esp32.ino & ESP-IDF sources)
├── docs/images/                  # Architecture & hardware pinout SVG diagrams
├── smart-farming-test-dashboard/ # Standalone hardware & relay verification UI (:5174)
└── FINAL-SIH-WEB/
    ├── inference_server.py       # Unified 3-Model YOLO11 FastAPI server (:8001)
    ├── public/                   # PWA sw.js, manifest.json, robots.txt, sitemap.xml, llms.txt, Photos/
    ├── scripts/                  # Cloud tunnel bridge & hardware utility scripts
    ├── server/                   # apiBridge.js, esp32SerialService.js, telemetryPipeline.js, ttsService.js
    └── src/                      # React 19 pages, 4 dashboards, AskIotrexVoice, KisanHub, trilingual utils
```

---

## Founders

<table>
  <tr>
    <td align="center" width="50%">
      <img src="FINAL-SIH-WEB/public/Photos/founder-oswaldo.jpg" alt="Oswaldo Peter Gracias — Founder, IOTREX" width="140" /><br/>
      <strong>Oswaldo Peter Gracias</strong><br/>
      <sub>Founder &mdash; Technical &amp; Business</sub><br/>
      <sub>ESP32-S3 IoT &middot; Unified YOLO11 AI &middot; Full-Stack Cloud &middot; Product Strategy</sub><br/>
      <a href="https://www.linkedin.com/in/oswaldo-gracias-875a64452/">LinkedIn</a>
    </td>
    <td align="center" width="50%">
      <img src="FINAL-SIH-WEB/public/Photos/founder-tarannum.jpg" alt="Tarannum Malik — Founder, IOTREX" width="140" /><br/>
      <strong>Tarannum Malik</strong><br/>
      <sub>Founder &mdash; Business Management &amp; Marketing</sub><br/>
      <sub>Business Management &middot; Brand &amp; Marketing &middot; IoT &amp; Embedded Systems &middot; Farmer Outreach</sub><br/>
      <a href="https://www.linkedin.com/in/tarannum-malik-819119363/">LinkedIn</a>
    </td>
  </tr>
</table>

<div align="center">
  <sub><strong>IOTREX</strong> &mdash; <a href="https://www.iotrex.in">www.iotrex.in</a> &middot; <a href="mailto:iotrex@gmail.com">iotrex@gmail.com</a></sub>
</div>
