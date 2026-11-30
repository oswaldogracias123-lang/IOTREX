# IOTREX — Transforming Farm Signals into Smart Decisions
### Deep Technical & Research Project Overview (`Aavishkar` Inter-Collegiate Research Reference)

> **Official Website:** [https://www.iotrex.in](https://www.iotrex.in)  
> **Research Category:** Agriculture | **Level:** UG | **Competition / Showcase:** Aavishkar Inter-Collegiate / Institute / Department Research  
> **Founders:** **Oswaldo Peter Gracias** *(Founder — Technical & Business)* & **Tarannum Malik** *(Founder — Business Management & Marketing)*

---

## 1. Executive Abstract

**IOTREX – Transforming Farm Signals into Smart Decisions** is an integrated smart farming and controlled-environment agriculture (CEA) platform built to help farmers continuously monitor field conditions, detect biological and environmental risks early, and take timely, data-backed action.

Traditional agriculture relies heavily on periodic manual inspection, which delays the detection of crop diseases, pest infestations, soil moisture deficits, water contamination, and sudden microclimate shifts until yield loss has already begun. **IOTREX** closes this gap by unifying:
1. **Multi-Sensor IoT Edge Nodes (`ESP32-S3` + `ADS1115`)** capturing air, light, rain, gas, soil, and water-quality telemetry.
2. **Edge Computer Vision (`Raspberry Pi` + `USB Cameras` + `YOLO11` + `OpenCV`)** for real-time leaf pathology, endangered flora, and pest identification.
3. **Automated Farm Actuation (`Active-LOW Relays`)** controlling irrigation water pumps and grow lights in both `AUTO` and `MANUAL` modes with hardware safety interlocks.
4. **Multilingual Web Dashboard & AI Voice Copilot (`React 19 + Vite 8 + Node.js + MongoDB + Redis`)** featuring real-time Chart.js analytics, agronomic recommendations, voice interaction, **Kisan Khata** financial tracking, and **WhatsApp / Email** alerting—engineered to operate reliably even under limited or intermittent internet connectivity.

---

## 2. Research Problem, Rationale & Objectives (From Poster & Field Study)

### 2.1 Core Problem Statement
Farmers routinely face four compounding operational challenges:
- **Delayed Disease & Pest Detection:** Visual symptoms of foliar disease or pest outbreaks often spread across a canopy before manual scouting catches them.
- **Unmonitored Water & Root-Zone Quality:** Irrigation water with drifted `pH`, high `TDS` (salinity/dissolved solids), or high turbidity damages nutrient uptake and clogs drip lines.
- **Microclimate & Weather Volatility:** Sudden temperature spikes, high humidity (fungal trigger), combustion/gas hazards, low light intensity, or unexpected rainfall go unlogged without continuous telemetry.
- **Connectivity & Accessibility Barriers:** Most cloud-only agritech tools fail in rural zones with weak internet and assume English literacy rather than native Indian languages and voice-first UX.

### 2.2 Research Objectives
1. **AI-Powered Vision Diagnostics:** Detect crop diseases and agricultural pest attacks automatically using USB cameras and custom-trained YOLO11 deep-learning models.
2. **Precision Irrigation & Soil Monitoring:** Measure soil moisture continuously to determine exact crop water requirements and prevent both drought stress and root waterlogging.
3. **Atmospheric & Microclimate Tracking:** Monitor ambient temperature, relative humidity, and derived metrics (Heat Index, Dew Point, VPD, and FAO-56 ET0 evapotranspiration loss).
4. **Hazard & Weather Sensing:** Detect combustible gas/smoke (`MQ-2`), ambient light (`BH1750` lux), and active rainfall (`Rain Sensor`).
5. **Comprehensive Water Quality Assessment:** Evaluate irrigation water suitability using `pH`, `TDS`, and `Turbidity` probes alongside ultrasonic tank-level safety (`HC-SR04`).
6. **Actionable Intelligence & Alerting:** Analyze combined sensor + AI outputs to generate prioritized agronomic risk assessments, bio-remedies, and instant alerts via **WhatsApp** and **Email**.
7. **Automated Farm Actuation:** Enable safe `AUTO` and `MANUAL` control of the **Water Pump** (`GPIO 17`) and **Grow Light** (`GPIO 1`).
8. **Offline-Resilient, Multilingual Access:** Support reliable operation with limited internet connectivity, paired with multilingual UI (`English`, `Hindi`, `Marathi`) and interactive voice assistance.

---

## 3. Deep Architectural Analysis: Poster Blueprint vs. Production Implementation

The Aavishkar research poster defines a **7-layer Farm Monitoring Infrastructure** pipeline from physical environment to farmer response. Below is the deep technical mapping of each layer in the actual IOTREX codebase.

```mermaid
flowchart TB
    ENV["1. FARMING ENVIRONMENT<br/>Crops · Soil · Water Tank · Greenhouse Canopy"]
    NODES["2. EDGE SENSING & ACTUATION<br/>ESP32-S3 Nodes + ADS1115 (16-bit ADC) + Relays (Pump & Light)"]
    VISION["3. CAMERA & VISION ACQUISITION<br/>Raspberry Pi + USB Cameras (Crop & Pest) · MJPG-Streamer (:8080)"]
    AI["4. AI & COMPUTER VISION LAYER<br/>FastAPI (:8001) + Ultralytics YOLO11 (plant.pt · endangered.pt · best.pt) + OpenCV"]
    INTEL["5. INTELLIGENCE & AGGREGATION LAYER<br/>Thresholds + Heat Index / VPD / ET0 + Agronomic Advisor + Telemetry Pipeline"]
    BACKEND["6. BACKEND API, CACHE & PERSISTENCE<br/>Node.js / Express + MongoDB Atlas (IOTrex) + Redis + Dual Cloud Tunnels"]
    CLIENT["7. FARMER INTERFACE & RESPONSE<br/>React 19 + Vite 8 + Chart.js + Ask IOTREX Voice + Kisan Khata + WhatsApp/Email"]

    ENV --> NODES
    ENV --> VISION
    NODES -->|USB Serial / HTTP REST| BACKEND
    VISION -->|JPEG / Base64 / Stream| AI
    AI -->|Bounding Boxes + Confidence + Severity| INTEL
    BACKEND <--> INTEL
    INTEL --> CLIENT
    CLIENT -->|Manual / Auto Relay Commands| NODES
```

### 3.1 Layer 1 & 2 — Edge Sensor Nodes & Hardware Pinout
The poster architecture splits sensing logically into **Environmental/Atmospheric (Node 1)** and **Water/Soil/Tank (Node 2)**, consolidated in production firmware (`code-esp/esp32.ino` and ESP-IDF `code-esp/main/main.c`):

| Domain | Sensor / Actuator | Interface / Pin | Sampling / Safety Behavior |
| :--- | :--- | :--- | :--- |
| **Atmosphere** | **DHT22** (Temperature & Humidity) | `GPIO 4` (Digital) | 2 s read interval; feeds Heat Index, Dew Point, VPD & ET0 |
| **Light** | **BH1750** (Ambient Light Intensity) | `I2C` (`GPIO 40` SDA / `41` SCL, `0x23`) | 500 ms interval; drives automated Grow Light cycle |
| **Gas / Smoke** | **MQ-2** (Combustible Gas & Smoke) | `GPIO 10` (ADC) | Baseline air safety monitoring; triggers critical hazard alerts |
| **Weather** | **Rain Sensor** | `GPIO 45` | Detects active precipitation to pause irrigation & spraying |
| **Water Quality** | **Water pH (`PO`)** | `ADS1115 A0` (`0x48`) | 0–14 pH scale; server-side disconnected-probe guard (`7.0 NEUTRAL` fallback) |
| **Water Quality** | **TDS Sensor (`AOUT`)** | `ADS1115 A1` (`0x48`) | Dissolved solids (`ppm`, 25 °C reference); dry-probe guard |
| **Water Quality** | **Turbidity Sensor (`AOUT`)** | `ADS1115 A2` (`0x48`) | Optical clarity ADC -> NTU conversion |
| **Soil** | **Capacitive Soil Moisture** | `ADS1115 A3` (`0x48`) | Root-zone moisture % + raw ADC for irrigation interlock |
| **Tank Safety** | **HC-SR04** (Ultrasonic Level) | `GPIO 5` (`TRIG`) / `GPIO 18` (`ECHO`) | Dry-run protection: pump locks out if tank level `< 5.0%` |
| **Actuator 1** | **Water Pump Relay** | `GPIO 17` (`Active-LOW`) | `LOW = ON`, `HIGH = OFF`; supports `AUTO` & `MANUAL` |
| **Actuator 2** | **Grow Light Relay** | `GPIO 1` (`Active-LOW`) | `LOW = ON`, `HIGH = OFF`; supports `AUTO` & `MANUAL` |

### 3.2 Layer 3 & 4 — Raspberry Pi Camera & Unified 3-Model YOLO11 Vision Engine
In the poster, USB cameras feed crop and pest frames into a **Raspberry Pi + FastAPI + Ultralytics YOLO11 + OpenCV** pipeline (`FINAL-SIH-WEB/inference_server.py`, port `8001`). Deep inspection of the deployed engine shows three specialized custom weights:

| Model Weight | Dataset / Domain | Classes | Validation Accuracy | Role in IOTREX |
| :--- | :--- | :---: | :---: | :--- |
| **`plant.pt`** | PlantDoc Crop & Leaf Disease | 29 | `63.6%` mAP@50 (`50.5%` mAP@50-95) | Identifies foliar diseases across 13 Indian crops |
| **`endangered.pt`** | IUCN Endangered Indian Flora + Symptoms | 18 | `74.1%` mAP@50 (`64.3%` mAP@50-95) | Protects 12 rare medicinal plants + detects 6 universal leaf symptoms |
| **`best.pt`** | IP102 Agricultural Pests | 102 | Production | Dedicated pest classification isolated from plant disease to eliminate cross-domain false positives |

- **OpenCV Canopy Fallback:** When no disease/pest bounding box triggers, an HSV green-canopy analyzer verifies live leaf presence and health status.
- **Production Hardening:** Thread-safe inference (`INFERENCE_LOCK` via `anyio.to_thread.run_sync`), `10 MB` upload cap, `25 MP` Pillow decompression-bomb guard, EXIF auto-orientation, and bounding-box annotation returned as Base64 JPEG.

### 3.3 Layer 5 — Intelligence, Derived Agronomy & Risk Assessment
Rather than displaying raw numbers alone, IOTREX's intelligence layer (`src/utils/agronomicAdvisor.js`, `src/dashboard/mainfunction.js`) fuses **Sensor Data + AI Predictions + Thresholds + Historical Logs** into:
- **Steadman Heat Index (`°C`)** & **Dew Point (`°C`)** for fungal/condensation forecasting.
- **Vapor Pressure Deficit (`VPD`, kPa)** to optimize stomatal opening and transpiration.
- **FAO-56 Reference Evapotranspiration (`ET0`, mm/day)** prescribing exact irrigation volume (`L/m²`) and drip duration (minutes), paired with a Drought Risk badge (`LOW / MODERATE / SEVERE`).
- **Waterlogging Risk Evaluator:** Cross-checks active rainfall with soil moisture (`> 80%`) to suspend irrigation automatically.
- **Prioritized Multilingual Advisories:** Generates concrete Indian agricultural remedies (e.g., *2% Neem oil after 5 PM*, *Trichoderma 5 g/L*, *yellow sticky traps*) in **English, Hindi, and Marathi**.

### 3.4 Layer 6 — Backend API, Database, Cache & Offline-Resilient Telemetry
- **Telemetry Fallback Hierarchy (`telemetryPipeline.js`):**  
  `Live USB Serial / Fresh Atlas (< 30 s)` → `Redis / In-Memory Cache (5 s TTL)` → `Latest MongoDB Atlas Snapshot (IOTrex DB)` → `Safe Null`.  
  This directly satisfies the poster's **offline & limited-connectivity** goal: local field stations run completely offline over USB Serial + local FastAPI + Redis/MongoDB, while cloud deployments (`Vercel` + `Render` in `CLOUD_MODE=true`) seamlessly mirror live data and Cloudflare HTTPS camera/AI tunnels via `IOTrex.system_runtime_config`.
- **Refresh-Proof Chart Persistence (`chartHistoryService.js`):** Server-side ring buffer + `localStorage` ensures historical trend graphs never reset to blank when a farmer refreshes the browser.

### 3.5 Layer 7 — Farmer Dashboard, Interactive AI Copilot & Kisan Khata
Expanding on the 8 core dashboard features shown on the poster:
1. **Real-Time Environmental & Water Monitoring:** Dedicated dashboards for **Air & Pollution** (`/dashboard/air`), **Water Quality** (`/dashboard/water`), **Plant Health & Growth** (`/dashboard/plant`), and **Pest Detection** (`/dashboard/pest`).
2. **Interactive Graphs & Executive Reports:** 7+ live Chart.js trend graphs (`Temperature`, `Humidity`, `Lux`, `Climate Dynamics`, `Heat Index`, `Dew Point`, `VPD`, `pH`, `TDS`, `Soil Moisture`) with `Daily / Weekly / Monthly` filters and printable HTML/PDF executive audit reports.
3. **AI Crop & Pest Diagnostics:** Dual-mode **Auto-Scan (Live Pi Camera)** + **Manual Specimen Photo Upload** with bounding-box overlays and severity levels.
4. **Ask IOTREX AI Copilot (Voice + Text):** Upgraded two-way voice assistant (`AskIotrexVoice.jsx`) with live speech-to-text, real-time Farm Health Score (`0–100`) vitals strip, **voice-triggered hardware relay control (`Grow Light` & `Water Pump`)**, live **Govt Mandi rate lookup**, and one-tap dashboard navigation.
5. **Trilingual UI & Instant Neural Human Voice:** Evolved beyond the poster's initial Hindi + English goal to full **English | हिन्दी | मराठी** translation + sentence-streamed Microsoft Neural voices (`en-IN-NeerjaExpressiveNeural`, `hi-IN-SwaraNeural`, `mr-IN-AarohiNeural`) via `/api/tts`.
6. **Multi-Crop Govt-Rate Kisan Khata (`/dashboard/kisan-hub`):** Farmer expense/profit ledger synced with AGMARKNET mandi rates, Dept. of Fertilizers official MRPs, and custom farmer price overrides.
7. **Alerts & Notifications:** Real-time threshold alerts dispatched via **WhatsApp** (including automated **7:00 AM Daily Krishi Brief**) and **Email (SendGrid)**, with SMS/MSG91 support.
8. **Smart Farm Controls:** Authenticated `ON / OFF / AUTO` relay control with tank safety interlocks.

---

## 4. Research Validation & Benchmark Summary (Observed System Metrics)

As illustrated in the poster's **Research Validation and Benchmark Results** section and verified in production:
- **Hardware Telemetry Stability:** Sub-2-second ESP32-S3 serial streaming (`115200 baud`) with continuous DHT22 (`~23.5 °C`, `~55% RH`), BH1750 lux response to grow-light actuation (`64 lux` ambient -> `189+ lux` illuminated), MQ-2 clean-air baseline, and ADS1115 16-bit ADC channel stability.
- **Vision AI Latency & Accuracy:** Combined `plant.pt` (`63.6%` mAP@50) + `endangered.pt` (`74.1%` mAP@50) inference executes in `~44 ms` warm on edge/host hardware, while `best.pt` classifies `102` pest species in `~28 ms`.
- **Cloud & Security Verification:** Production Vite 8 build (`~230 ms`), zero ESLint errors across `src/`, authenticated RBAC on all physical actuator and notification routes, SSRF/NoSQL/XSS protections, and live global HTTPS deployment at **[https://www.iotrex.in](https://www.iotrex.in)**.

---

## 5. Uniqueness & Competitive Advantage

| Dimension | Conventional Solutions | IOTREX |
| :--- | :--- | :--- |
| **System Scope** | Separate apps for weather, soil, or leaf photos | **Single unified platform**: 8+ sensors, 2 relays, 3 YOLO11 AI models, and farm accounting in one place |
| **Offline Capability** | Breaks completely without cloud internet | **Offline-first edge stack** (local USB serial, local FastAPI AI, local PWA cache) + seamless cloud sync when online |
| **Language & Literacy** | English-only dashboards | **Full EN / HI / MR UI + Chart.js translation + Instant Neural Human Voice** + interactive voice commands |
| **Hardware Safety** | Basic timer relays | **Sensor-interlocked automation** (ultrasonic tank dry-run guard, rain lockout, I2C fault protection) |
| **Economic Integration** | No financial context | **Kisan Khata** links field telemetry directly to Govt mandi prices, fertilizer MRPs, and crop profitability |

---

## 6. Conclusion & Future Scope

### Conclusion
**IOTREX** demonstrates that affordable edge hardware (`ESP32-S3` + `Raspberry Pi`), custom lightweight deep learning (`YOLO11n`), and farmer-centric multilingual voice design can work together as one cohesive, field-ready agricultural platform. By uniting environmental sensing, water quality monitoring, automated actuation, computer-vision pathology, and financial tracking into a single offline-resilient interface, IOTREX turns raw farm signals into timely, actionable decisions that conserve water, protect crop health, and improve farm productivity.

### Future Scope (Poster Roadmap & Next Milestones)
1. **SMS-First Offline Alerting:** Expand cellular GSM/SMS alert fallback for ultra-low-connectivity zones where WhatsApp/data are unavailable.
2. **Low-Cost Custom PCB & Solar Power:** Consolidate the ESP32-S3, ADS1115, and relay drivers onto a weatherproof solar-powered field PCB to cut per-acre hardware cost.
3. **Direct Edge-to-Cloud Sync:** Enable direct **ESP32-S3 -> Raspberry Pi -> MongoDB Atlas** telemetry pipelining without requiring an intermediate laptop host.
4. **Expanded Crop & Regional Coverage:** Train additional regional Indian crop disease datasets, integrate soil NPK sensing, and support multi-zone greenhouse/open-field deployments.
