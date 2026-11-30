# IOTREX — Hardware Bill of Materials & Costing (`INR`)

> **Project:** IOTREX — Transforming Farm Signals into Smart Decisions  
> **Total Prototype Cost:** **₹14,600** *(15 components across Edge Compute, Vision, Sensors, Actuation & Structure)*

---

## 1. Itemized Hardware Costing

| # | Component | Category | Qty | Unit Cost (₹) | Total (₹) | % of Total |
| :-: | :--- | :--- | :-: | --: | --: | --: |
| 1 | **Raspberry Pi 4** | Edge AI & Camera Host | 1 | 7,000 | 7,000 | 47.9% |
| 2 | **Logitech USB Camera** | Crop & Pest Vision | 1 | 2,000 | 2,000 | 13.7% |
| 3 | **pH Level Sensor** | Water Quality Sensor | 1 | 1,500 | 1,500 | 10.3% |
| 4 | **Greenhouse Structure / Frame** | Mechanical Enclosure | 1 | 1,500 | 1,500 | 10.3% |
| 5 | **ESP32-S3** | Edge Microcontroller | 1 | 750 | 750 | 5.1% |
| 6 | **Turbidity Sensor** | Water Quality Sensor | 1 | 500 | 500 | 3.4% |
| 7 | **TDS Sensor** | Water Quality Sensor | 1 | 400 | 400 | 2.7% |
| 8 | **Grow Light** | Lighting Actuator | 1 | 250 | 250 | 1.7% |
| 9 | **BH1750** | Ambient Light Sensor | 1 | 150 | 150 | 1.0% |
| 10 | **DHT22** | Temp & Humidity Sensor | 1 | 100 | 100 | 0.7% |
| 11 | **Soil Moisture Sensor** | Soil Sensor | 1 | 100 | 100 | 0.7% |
| 12 | **MQ-2** | Gas / Smoke Sensor | 1 | 100 | 100 | 0.7% |
| 13 | **Rain Sensor** | Weather Sensor | 1 | 100 | 100 | 0.7% |
| 14 | **Relays (2-Channel)** | Switching Hardware | 2 | 50 | 100 | 0.7% |
| 15 | **Water Pump** | Irrigation Actuator | 1 | 50 | 50 | 0.3% |
| | **TOTAL PROTOTYPE BOM** | | **16 units** | | **₹14,600** | **100.0%** |

---

## 2. Category-Wise Breakdown

| Category | Components Included | Subtotal (₹) | Share |
| :--- | :--- | --: | --: |
| **Edge Compute & Vision** | Raspberry Pi 4 (₹7,000), Logitech USB Cam (₹2,000), ESP32-S3 (₹750) | **₹9,750** | 66.8% |
| **Sensing Suite (8 Sensors)** | pH (₹1,500), Turbidity (₹500), TDS (₹400), BH1750 (₹150), DHT22 (₹100), Soil Moisture (₹100), MQ-2 (₹100), Rain Sensor (₹100) | **₹2,950** | 20.2% |
| **Actuation & Structure** | Structure (₹1,500), Grow Light (₹250), Relays 2 × ₹50 (₹100), Water Pump (₹50) | **₹1,900** | 13.0% |
| **Grand Total** | | **₹14,600** | **100.0%** |

---

## 3. Low-Cost "No ESP32-CAM" Production Options (`₹5,800` or `₹3,850` — Keeps ALL 8 Readings & Relays)

To keep **100% of all 8 sensor readings, automation relays, and AI crop/pest detection** *without* touching unreliable ESP32-CAM boards:

### Option A: Real USB Camera + Pi Zero 2 W Hub (**₹5,800 Total** — *60% OFF `₹14,600`*)
Swap the expensive `Pi 4 + Logitech Cam` (`₹9,000`) for a **Raspberry Pi Zero 2 W (`₹1,500`) + Generic 720p/1080p USB Webcam (`₹450`)**:

| Component | Prototype Cost (₹) | Cost-Optimized Replacement | New Cost (₹) | Savings (₹) |
| :--- | --: | :--- | --: | --: |
| **Raspberry Pi 4** | 7,000 | **Raspberry Pi Zero 2 W** (runs MJPG-Streamer + sensor bridge cleanly) | **1,500** | **5,500** |
| **Logitech USB Camera** | 2,000 | **Generic 720p/1080p UVC USB Webcam** (sharp focus, no brownouts) | **450** | **1,550** |
| **ESP32-S3** | 750 | Kept **100% unchanged** | **750** | 0 |
| **pH Level Sensor** | 1,500 | **Standard pH-4502C + BNC Probe** (bulk/direct sourcing) | **900** | **600** |
| **Turbidity + TDS** | 900 | **Generic Optical Turbidity (`₹400`) + TDS (`₹350`)** | **750** | **150** |
| **Greenhouse Structure** | 1,500 | **Local UPVC Agricultural Pipes + Elbows** | **500** | **1,000** |
| **DHT22 + Soil + MQ-2 + BH1750 + Rain** | 550 | Kept **100% unchanged** (all 5 sensors retained) | **550** | 0 |
| **Relays (2×) + Grow Light + Water Pump** | 400 | Kept **100% unchanged** (full automation retained) | **400** | 0 |
| **TOTAL** | **₹14,600** | **Full Linux USB Cam + All 8 Sensors + AI** | **₹5,800** | **₹8,800 (60% OFF)** |

### Option B: Core IoT + Repurposed Android / Farmer's Phone Camera (**₹2,860 – ₹3,850 Total** — *74% to 80% OFF*)
- **Swap ESP32-S3 (`₹750`) → Standard ESP32 DevKit (`₹350`)**: Saves `₹400` while keeping Wi-Fi + all 8 sensor & 2 relay pins.
- **Swap Raspberry Pi + Webcam (`₹1,950–₹9,000`) → Any Old / Farmer's Android Phone (`₹0`)**: Mount an unused phone running an MJPEG IP-camera app (plugs straight into IOTREX's existing stream URL!) or snap photos directly from the browser. Better **12 MP+** focus than a webcam, built-in battery backup, and **zero ESP32-CAM headaches**.
- **Swap BH1750 (`₹150`) → LDR Light Module (`₹30`)**: Saves `₹120` while still tracking low-light vs. bright daylight to trigger the grow light.
- **Wholesale / Lamington Road Sourcing (`pH ₹850`, `TDS ₹320`, `Turbidity ₹350`, `Soil/MQ-2/Rain ₹70–80`, `UPVC ₹300`)**: Brings the **complete all-8-readings + relays + live HD camera system** down to **~₹2,860**!

---

## 4. Cost & Scaling Insights

- **Core Edge Sensing + Actuation Node (Without Vision Host):** `ESP32-S3 + All 8 Sensors + Relays + Pump + Grow Light + Structure` costs only **₹5,600** (`₹14,600 - ₹9,000`), making multi-zone field expansion highly affordable.
- **Low-Cost USB Camera Kit (`Pi Zero 2 W + UVC Webcam`):** Drops the complete all-readings + live camera + AI unit to **₹5,800** (**~₹2,860** using a standard ESP32 + repurposed Android phone camera).
- **Software & Cloud Cost:** **₹0** recurring license cost for core stack (open-source ESP-IDF/Arduino firmware, YOLO11n inference, React + Node.js, free-tier Vercel/Render/MongoDB Atlas).
