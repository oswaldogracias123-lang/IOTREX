#!/usr/bin/env python3
"""
IOTrex Final — ESP32 to Raspberry Pi Serial Gateway, Cloud Forwarder & Wi-Fi Management Server
Folder: /home/ossie/IOTREX_FINAL/esp32_pi_bridge.py

Functions:
1. Operational Mode 1 (USB Serial): Auto-detects ESP32 on /dev/ttyUSB* or /dev/ttyACM*.
2. Operational Mode 3 (Pi Wi-Fi Gateway): Bridges telemetry to MongoDB Atlas & cloud endpoints.
3. Wi-Fi Management API (Port 8091):
   - GET  /api/wifi/status  -> Returns connected SSID, IP, signal strength, available networks.
   - POST /api/wifi/connect -> Connects Raspberry Pi to a new Wi-Fi network and password.
   - GET  /api/mode         -> Returns current auto-detected operational mode.
   - GET  /api/telemetry    -> Returns latest cached sensor reading.
4. Independent execution: NEVER interferes with mjpg_streamer camera stream on :8080.
"""

import os
import sys
import time
import json
import glob
import re
import logging
import threading
import subprocess
from http.server import HTTPServer, BaseHTTPRequestHandler
from datetime import datetime, timezone
import urllib.request
import urllib.error

# Logging setup
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s',
    handlers=[logging.StreamHandler(sys.stdout)]
)
logger = logging.getLogger("ESP32_PI_BRIDGE")

# Serial import
try:
    import serial
except ImportError:
    serial = None

# MongoDB import
try:
    from pymongo import MongoClient
    import certifi
    MONGO_AVAILABLE = True
except ImportError:
    MONGO_AVAILABLE = False

# Configuration
BAUD_RATE = 115200
DEVICE_ID = "IOTREX-ESP32-PI-GATEWAY"
CACHE_FILE = "/home/ossie/IOTREX_FINAL/latest_telemetry.json"
HTTP_PORT = 8091

MONGODB_URI = os.getenv(
    "MONGODB_URI",
    "mongodb+srv://oswaldogracias123_db_user:3iZm9jUCHxwcTsXy@apps.jw1yxra.mongodb.net/IOTrex?retryWrites=true&w=majority"
)

HTTP_ENDPOINTS = [
    "http://127.0.0.1:5173/data",
    "http://127.0.0.1:8090/data",
    "https://iotrex.onrender.com/data"
]

mongo_client = None
mongo_db = None
latest_payload_cache = {}
current_connected_serial_port = None

# ==============================================================================
# 1. WI-FI MANAGEMENT FUNCTIONS (Raspberry Pi NetworkManager / nmcli)
# ==============================================================================
def get_pi_wifi_status(rescan=False):
    """Scans and retrieves Raspberry Pi Wi-Fi status via nmcli."""
    if rescan:
        try:
            subprocess.run(['nmcli', 'dev', 'wifi', 'rescan'], capture_output=True, timeout=8)
        except Exception:
            pass

    connected_ssid = "Disconnected"
    signal_strength = 0
    security_type = "None"

    try:
        out = subprocess.check_output(
            ['nmcli', '-t', '-f', 'ACTIVE,SSID,SIGNAL,SECURITY', 'dev', 'wifi'],
            text=True, timeout=5
        )
        for line in out.strip().split('\n'):
            parts = line.split(':')
            if len(parts) >= 2 and parts[0] == 'yes':
                connected_ssid = parts[1].strip()
                signal_strength = int(parts[2]) if len(parts) > 2 and parts[2].isdigit() else 0
                security_type = parts[3].strip() if len(parts) > 3 else "WPA2"
                break
    except Exception as e:
        logger.warning(f"Error getting active Wi-Fi: {e}")

    # Get primary IP address
    ip_addr = "127.0.0.1"
    try:
        ip_out = subprocess.check_output(['hostname', '-I'], text=True, timeout=3).strip().split()
        if ip_out:
            ip_addr = ip_out[0]
    except Exception:
        pass

    # Scan available Wi-Fi SSIDs
    available_ssids = []
    try:
        scan_out = subprocess.check_output(
            ['nmcli', '-t', '-f', 'SSID,SIGNAL,SECURITY', 'dev', 'wifi', 'list'],
            text=True, timeout=8
        )
        seen = set()
        for line in scan_out.strip().split('\n'):
            parts = line.split(':')
            if parts and parts[0].strip():
                s_name = parts[0].strip()
                if s_name not in seen:
                    seen.add(s_name)
                    sig = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else 50
                    sec = parts[2] if len(parts) > 2 else "WPA2"
                    available_ssids.append({"ssid": s_name, "signal": sig, "security": sec})
    except Exception as e:
        logger.warning(f"Error scanning Wi-Fi: {e}")

    # Determine 3 Operational Modes
    # Backend IF-ELSE logic:
    if current_connected_serial_port is not None:
        operational_mode = "MODE_1_USB_SERIAL"
    elif connected_ssid != "Disconnected":
        operational_mode = "MODE_3_RASPBERRY_PI_WIFI"
    else:
        operational_mode = "MODE_2_DIRECT_WIFI"

    return {
        "success": True,
        "operational_mode": operational_mode,
        "is_connected": connected_ssid != "Disconnected",
        "ssid": connected_ssid,
        "ip": ip_addr,
        "signal": signal_strength,
        "security": security_type,
        "available_networks": available_ssids[:20],
        "serial_port": current_connected_serial_port,
        "camera_url": "http://ossie.local:8080/?action=stream",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

def connect_pi_to_wifi(ssid, password):
    """Connects Raspberry Pi to a new Wi-Fi network using nmcli."""
    logger.info(f"Connecting Raspberry Pi to Wi-Fi SSID: '{ssid}'...")
    if not ssid:
        return {"success": False, "message": "SSID cannot be empty"}

    cmd = ['nmcli', 'dev', 'wifi', 'connect', ssid]
    if password:
        cmd.extend(['password', password])

    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=25)
        if res.returncode == 0:
            logger.info(f"Successfully connected to {ssid}")
            # Get updated IP
            time.sleep(1.0)
            status = get_pi_wifi_status()
            return {
                "success": True,
                "message": f"Successfully connected to '{ssid}'",
                "ssid": ssid,
                "ip": status.get("ip", "Unknown")
            }
        else:
            err_msg = (res.stderr or res.stdout).strip()
            logger.warning(f"nmcli connection failed: {err_msg}. Retrying with sudo...")
            # Sudo retry
            sudo_cmd = f"echo ossie123 | sudo -S nmcli dev wifi connect '{ssid}'"
            if password:
                sudo_cmd += f" password '{password}'"
            sudo_res = subprocess.run(sudo_cmd, shell=True, capture_output=True, text=True, timeout=25)
            if sudo_res.returncode == 0:
                time.sleep(1.0)
                status = get_pi_wifi_status()
                return {
                    "success": True,
                    "message": f"Successfully connected to '{ssid}' (via elevated netdev)",
                    "ssid": ssid,
                    "ip": status.get("ip", "Unknown")
                }
            else:
                return {
                    "success": False,
                    "message": (sudo_res.stderr or sudo_res.stdout or err_msg).strip()
                }
    except subprocess.TimeoutExpired:
        return {"success": False, "message": "Connection attempt timed out after 25 seconds"}
    except Exception as e:
        return {"success": False, "message": str(e)}

# ==============================================================================
# 1B. SP621E BLUETOOTH LED CONTROLLER (BanlanX v2 via sp621e_ble.py)
# ==============================================================================
SP621E_SCRIPT = "/home/ossie/IOTREX_FINAL/sp621e_ble.py"
SP621E_CACHE = "/home/ossie/IOTREX_FINAL/sp621e_cache.json"
VENV_PYTHON = "/home/ossie/IOTREX_FINAL/venv/bin/python"

def run_sp621e_cmd(args_list):
    py_bin = VENV_PYTHON if os.path.exists(VENV_PYTHON) else sys.executable
    if not os.path.exists(SP621E_SCRIPT):
        return {"success": False, "error": "sp621e_ble.py not found in /home/ossie/IOTREX_FINAL/"}
    try:
        res = subprocess.run(
            [py_bin, SP621E_SCRIPT] + args_list,
            capture_output=True, text=True, timeout=20
        )
        out = (res.stdout or "").strip()
        if out:
            return json.loads(out.splitlines()[-1])
        return {"success": False, "error": (res.stderr or "Empty BLE response").strip()}
    except Exception as e:
        return {"success": False, "error": str(e)}

def get_sp621e_status():
    if os.path.exists(SP621E_CACHE):
        try:
            with open(SP621E_CACHE, "r") as f:
                return {"success": True, "cached": True, "state": json.load(f)}
        except Exception:
            pass
    return {"success": True, "cached": False, "state": {}}

# ==============================================================================
# 2. EMBEDDED HTTP SERVER FOR IPCONFIG WEBSITE API (Port 8091)
# ==============================================================================
class PiApiHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        # Quiet standard logging to keep systemd journal clean
        pass

    def send_cors_json(self, status_code, data):
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode('utf-8'))

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.end_headers()

    def do_GET(self):
        if self.path == '/api/wifi/status' or self.path == '/api/status':
            status = get_pi_wifi_status()
            self.send_cors_json(200, status)
        elif self.path == '/api/mode':
            status = get_pi_wifi_status()
            self.send_cors_json(200, {
                "success": True,
                "operational_mode": status["operational_mode"],
                "serial_port": current_connected_serial_port,
                "wifi_connected": status["is_connected"],
                "wifi_ssid": status["ssid"],
                "ip": status["ip"]
            })
        elif self.path == '/api/telemetry':
            self.send_cors_json(200, {
                "success": True,
                "latest_telemetry": latest_payload_cache
            })
        elif self.path == '/api/wifi/scan':
            status = get_pi_wifi_status(rescan=True)
            self.send_cors_json(200, status)
        elif self.path == '/api/led/scan':
            res = run_sp621e_cmd(["--scan"])
            self.send_cors_json(200 if res.get("success") else 500, res)
        elif self.path == '/api/led/status':
            self.send_cors_json(200, get_sp621e_status())
        else:
            self.send_cors_json(404, {"error": "Not Found"})

    def do_POST(self):
        if self.path == '/api/wifi/connect' or self.path == '/api/wifi/configure':
            try:
                content_length = int(self.headers.get('Content-Length', 0))
                body = self.rfile.read(content_length).decode('utf-8')
                data = json.loads(body) if body else {}
                ssid = data.get('ssid', '').strip()
                password = data.get('password', '').strip()
                result = connect_pi_to_wifi(ssid, password)
                self.send_cors_json(200 if result.get('success') else 400, result)
            except Exception as e:
                self.send_cors_json(500, {"success": False, "error": str(e)})
        elif self.path == '/api/led/control':
            try:
                content_length = int(self.headers.get('Content-Length', 0))
                body = self.rfile.read(content_length).decode('utf-8')
                data = json.loads(body) if body else {}
                cli_args = []
                if data.get("address"):
                    cli_args.extend(["--address", str(data["address"])])
                if data.get("preset"):
                    cli_args.extend(["--preset", str(data["preset"])])
                if data.get("power") is True:
                    cli_args.append("--on")
                elif data.get("power") is False:
                    cli_args.append("--off")
                if isinstance(data.get("rgb"), list) and len(data["rgb"]) == 3:
                    r, g, b = data["rgb"]
                    cli_args.extend(["--color", f"{int(r)},{int(g)},{int(b)}"])
                if data.get("brightness") is not None:
                    cli_args.extend(["--brightness", str(int(data["brightness"]))])
                result = run_sp621e_cmd(cli_args)
                self.send_cors_json(200 if result.get("success") else 400, result)
            except Exception as e:
                self.send_cors_json(500, {"success": False, "error": str(e)})
        else:
            self.send_cors_json(404, {"error": "Not Found"})

def start_http_server():
    server = HTTPServer(('0.0.0.0', HTTP_PORT), PiApiHandler)
    logger.info(f"Pi Web Configuration API Server running on port {HTTP_PORT}...")
    server.serve_forever()

# ==============================================================================
# 3. TELEMETRY SERIAL BRIDGE & MONGODB SYNC
# ==============================================================================
def init_mongo():
    global mongo_client, mongo_db
    if not MONGO_AVAILABLE:
        return
    try:
        mongo_client = MongoClient(
            MONGODB_URI,
            tlsCAFile=certifi.where() if 'certifi' in sys.modules else None,
            serverSelectionTimeoutMS=4000
        )
        mongo_db = mongo_client["IOTrex"]
        logger.info("Connected to MongoDB Atlas [IOTrex database]")
    except Exception as e:
        logger.warning(f"MongoDB connection failed: {e}")
        mongo_client = None
        mongo_db = None

def find_serial_ports():
    patterns = ['/dev/ttyUSB*', '/dev/ttyACM*', '/dev/serial/by-id/*']
    ports = []
    for pat in patterns:
        ports.extend(glob.glob(pat))
    return sorted(list(set(ports)))

def parse_line(line):
    line = line.strip()
    if not line:
        return None
    if line.startswith("Payload:"):
        line = line[len("Payload:"):].strip()

    if (line.startswith('{') and line.endswith('}')) or ('{' in line and '}' in line):
        try:
            start_idx = line.find('{')
            end_idx = line.rfind('}') + 1
            data = json.loads(line[start_idx:end_idx])
            if isinstance(data, dict):
                return normalize_payload(data)
        except Exception:
            pass

    data = {}
    tokens = re.split(r'[,;\s]+', line)
    for tok in tokens:
        if ':' in tok or '=' in tok:
            sep = ':' if ':' in tok else '='
            k, v = tok.split(sep, 1)
            k = k.strip().upper()
            v = v.strip()
            try:
                num = float(v)
                if k in ['TEMP', 'TEMPERATURE']:
                    data['temperature'] = num
                elif k in ['HUM', 'HUMIDITY']:
                    data['humidity'] = num
                elif k in ['SOIL', 'MOISTURE']:
                    data['soil_moisture'] = num
                elif k == 'PH':
                    data['ph'] = num
                elif k == 'TDS':
                    data['tds'] = num
                elif k in ['TURB', 'TURBIDITY']:
                    data['turbidity'] = num
                elif k in ['LUX', 'LIGHT']:
                    data['lux'] = num
                elif k in ['MQ2', 'GAS', 'AIR', 'CO2']:
                    data['mq2'] = num
                elif k == 'RAIN':
                    data['rain'] = num
            except ValueError:
                pass

    if data:
        return normalize_payload(data)
    return None

def normalize_payload(data):
    now = datetime.now(timezone.utc).isoformat()
    norm = {
        "device": data.get("device", data.get("device_id", DEVICE_ID)),
        "device_id": data.get("device_id", 1),
        "timestamp": data.get("timestamp", now),
        "gateway": "RaspberryPi-Gateway",
        "temperature": data.get("temperature", data.get("temp")),
        "humidity": data.get("humidity", data.get("hum")),
        "soil_moisture": data.get("soil_moisture", data.get("soil")),
        "ph": data.get("ph"),
        "tds": data.get("tds"),
        "turbidity": data.get("turbidity", data.get("turb")),
        "rain": data.get("rain"),
        "mq2": data.get("mq2", data.get("gas", data.get("co2"))),
        "lux": data.get("lux", data.get("light")),
        "pump": bool(data.get("pump", False)),
        "light_active": bool(data.get("light_active", data.get("light", False))),
        "status": "ONLINE"
    }
    return {k: v for k, v in norm.items() if v is not None}

def write_cache(payload):
    global latest_payload_cache
    latest_payload_cache = payload
    try:
        with open(CACHE_FILE, 'w') as f:
            json.dump(payload, f, indent=2)
    except Exception as e:
        logger.warning(f"Cache write error: {e}")

def forward_http(payload):
    json_bytes = json.dumps(payload).encode('utf-8')
    headers = {"Content-Type": "application/json"}
    for url in HTTP_ENDPOINTS:
        try:
            req = urllib.request.Request(url, data=json_bytes, headers=headers, method="POST")
            with urllib.request.urlopen(req, timeout=1.5) as resp:
                logger.info(f"Forwarded to {url} -> HTTP {resp.status}")
                return
        except Exception:
            pass

def sync_mongodb(payload):
    global mongo_db
    if mongo_db is None:
        init_mongo()
    if mongo_db is None:
        return

    now_iso = datetime.now(timezone.utc).isoformat()
    dev_id = payload.get("device_id", 1)

    try:
        mongo_db["devices"].update_one(
            {"device_uid": payload.get("device", DEVICE_ID)},
            {"$set": {
                "device_uid": payload.get("device", DEVICE_ID),
                "last_seen": now_iso,
                "status": "online",
                "ip_address": "ossie.local",
                "latest_telemetry": payload
            }},
            upsert=True
        )

        if "soil_moisture" in payload:
            sm = float(payload["soil_moisture"])
            mongo_db["soil_moisture_logs"].insert_one({
                "device_id": dev_id,
                "moisture_percentage": sm,
                "moisture_category": "Dry (<40%)" if sm < 40 else ("Moderate (40-70%)" if sm <= 70 else "Wet (>70%)"),
                "soil_temperature_celsius": float(payload.get("temperature", 25.0)),
                "relay_pump_active": bool(payload.get("pump", sm < 40)),
                "recorded_at": now_iso
            })

        if "temperature" in payload or "humidity" in payload or "mq2" in payload:
            temp = float(payload.get("temperature", 25.0))
            hum = float(payload.get("humidity", 50.0))
            mongo_db["air_quality_logs"].insert_one({
                "device_id": dev_id,
                "temperature_celsius": temp,
                "humidity_percentage": hum,
                "heat_index_celsius": temp + (hum * 0.05),
                "recorded_at": now_iso
            })

        if "ph" in payload or "tds" in payload or "turbidity" in payload:
            mongo_db["water_quality_logs"].insert_one({
                "device_id": dev_id,
                "ph_level": float(payload.get("ph", 7.0)),
                "tds_ppm": float(payload.get("tds", 250.0)),
                "turbidity_ntu": float(payload.get("turbidity", 5.0)),
                "water_temperature_celsius": float(payload.get("temperature", 24.0)),
                "recorded_at": now_iso
            })

        if "lux" in payload:
            lux = float(payload["lux"])
            mongo_db["light_intensity_logs"].insert_one({
                "device_id": dev_id,
                "lux_value": lux,
                "grow_lights_active": bool(payload.get("light_active", lux < 300)),
                "recorded_at": now_iso
            })
            # AUTO Grow Light Mode: turn SP621E ON when lux < 300, OFF when lux >= 300
            ctrl = mongo_db["device_controls"].find_one({"actuator_type": "grow_lights"})
            if not ctrl or ctrl.get("control_mode", "AUTOMATIC") == "AUTOMATIC":
                should_be_on = lux < 300
                target_state = "ON" if should_be_on else "OFF"
                if (ctrl or {}).get("current_state") != target_state:
                    mongo_db["device_controls"].update_one(
                        {"actuator_type": "grow_lights"},
                        {"$set": {"current_state": target_state, "control_mode": "AUTOMATIC", "updated_at": now_iso}},
                        upsert=True
                    )
                    mongo_db["led_commands"].insert_one({
                        "device_uid": "IOTREX-SP621E-01",
                        "action": "control",
                        "payload": {"power": True, "preset": "grow"} if should_be_on else {"power": False},
                        "status": "pending",
                        "created_at": now_iso
                    })
                    logger.info(f"[AUTO Grow Light] Lux={lux} -> SP621E {target_state}")
    except Exception as e:
        logger.warning(f"MongoDB insert error: {e}")

def run_serial_loop():
    global current_connected_serial_port
    ser = None

    while True:
        if ser is None or not ser.is_open:
            current_connected_serial_port = None
            ports = find_serial_ports()
            if not ports:
                time.sleep(3.0)
                continue

            for p in ports:
                try:
                    logger.info(f"Opening ESP32 serial on {p} at {BAUD_RATE}...")
                    ser = serial.Serial(p, BAUD_RATE, timeout=2.0)
                    current_connected_serial_port = p
                    logger.info(f"Connected to ESP32 on {p}!")
                    break
                except Exception as e:
                    ser = None

            if ser is None:
                time.sleep(3.0)
                continue

        try:
            raw_line = ser.readline().decode('utf-8', errors='replace').strip()
            if raw_line:
                payload = parse_line(raw_line)
                if payload:
                    write_cache(payload)
                    forward_http(payload)
                    sync_mongodb(payload)
        except Exception:
            try:
                ser.close()
            except Exception:
                pass
            ser = None
            current_connected_serial_port = None
            time.sleep(2.0)

def run_led_cloud_poller():
    """
    Persistent BLE + Cloud MongoDB Atlas poller for SP621E.
    - Raspberry Pi automatically scans & maintains a persistent BLE connection to SP621E.
    - Website only needs to send simple ON / OFF signals to MongoDB Atlas `led_commands`.
    - Instant response (<50ms BLE write) and zero BlueZ reconnect errors.
    """
    import asyncio
    try:
        from bleak import BleakClient, BleakScanner
    except ImportError:
        logger.warning("bleak not installed; SP621E BLE poller disabled.")
        return

    WRITE_CHAR_UUID = "0000ffe1-0000-1000-8000-00805f9b34fb"
    DEFAULT_ADDR = "FF:FF:11:62:37:F2"
    LED_PRESETS = {
        "grow": (255, 0, 180, 255),
        "veg": (80, 100, 255, 255),
        "bloom": (255, 30, 60, 255),
        "white": (255, 255, 255, 255),
        "warm": (255, 180, 90, 220),
        "red": (255, 0, 0, 255),
        "green": (0, 255, 0, 255),
        "blue": (0, 0, 255, 255),
    }

    async def _loop():
        logger.info("Starting Persistent SP621E BLE + Cloud MongoDB Poller (0.2s)...")
        target_addr = DEFAULT_ADDR

        while True:
            try:
                if mongo_db is None:
                    init_mongo()

                # Auto-discover SP621E if needed
                dev = await BleakScanner.find_device_by_address(target_addr, timeout=5.0)
                if dev is None:
                    found = await BleakScanner.discover(timeout=5.0)
                    for d in found:
                        if d.name and "SP621" in d.name.upper():
                            dev = d
                            target_addr = d.address
                            break

                if dev is None:
                    logger.info("SP621E not advertising yet — retrying in 5s...")
                    await asyncio.sleep(5.0)
                    continue

                logger.info(f"Connecting persistent BLE link to SP621E ({target_addr})...")
                async with BleakClient(dev, timeout=15.0) as client:
                    logger.info(f"SP621E BLE Connected persistently ({target_addr})!")
                    if mongo_db is not None:
                        mongo_db["led_state"].update_one(
                            {"device_uid": "IOTREX-SP621E-01"},
                            {"$set": {
                                "device_uid": "IOTREX-SP621E-01",
                                "address": target_addr,
                                "ble_connected": True,
                                "last_updated": datetime.now(timezone.utc).isoformat()
                            }},
                            upsert=True
                        )

                    while client.is_connected:
                        if mongo_db is None:
                            init_mongo()
                        if mongo_db is not None:
                            cmd_col = mongo_db["led_commands"]
                            state_col = mongo_db["led_state"]
                            job = cmd_col.find_one_and_update(
                                {"device_uid": "IOTREX-SP621E-01", "status": "pending"},
                                {"$set": {"status": "processing", "started_at": datetime.now(timezone.utc).isoformat()}},
                                sort=[("created_at", 1)]
                            )
                            if job:
                                payload = job.get("payload") or {}
                                power = payload.get("power")
                                preset = str(payload.get("preset", "")).lower()
                                rgb = payload.get("rgb")
                                brightness = payload.get("brightness")
                                now_iso = datetime.now(timezone.utc).isoformat()
                                state_patch = {"ble_connected": True, "last_updated": now_iso}

                                if preset in LED_PRESETS:
                                    r, g, b, lvl = LED_PRESETS[preset]
                                    power = True
                                    rgb = [r, g, b]
                                    if brightness is None:
                                        brightness = lvl
                                    state_patch["preset"] = preset

                                try:
                                    if power is True:
                                        await client.write_gatt_char(WRITE_CHAR_UUID, bytearray([0xA0, 0x62, 0x01, 0x01]), response=False)
                                        state_patch["power"] = True
                                        await asyncio.sleep(0.04)
                                    elif power is False:
                                        await client.write_gatt_char(WRITE_CHAR_UUID, bytearray([0xA0, 0x62, 0x01, 0x00]), response=False)
                                        state_patch["power"] = False
                                        await asyncio.sleep(0.04)

                                    if isinstance(rgb, list) and len(rgb) == 3:
                                        r = max(0, min(255, int(rgb[0])))
                                        g = max(0, min(255, int(rgb[1])))
                                        b = max(0, min(255, int(rgb[2])))
                                        lvl = max(0, min(255, int(brightness if brightness is not None else 255)))
                                        await client.write_gatt_char(WRITE_CHAR_UUID, bytearray([0xA0, 0x63, 0x01, 0xBE]), response=False)
                                        await asyncio.sleep(0.04)
                                        # Strip chip order is RBG (Green & Blue swapped), so write (r, b, g)
                                        await client.write_gatt_char(WRITE_CHAR_UUID, bytearray([0xA0, 0x69, 0x04, r, b, g, lvl]), response=False)
                                        state_patch["rgb"] = [r, g, b]
                                        state_patch["brightness"] = lvl
                                    elif brightness is not None:
                                        lvl = max(0, min(255, int(brightness)))
                                        await client.write_gatt_char(WRITE_CHAR_UUID, bytearray([0xA0, 0x66, 0x01, lvl]), response=False)
                                        state_patch["brightness"] = lvl

                                    logger.info(f"[SP621E BLE] Applied {state_patch} instantaneously!")
                                    cmd_col.update_one(
                                        {"_id": job["_id"]},
                                        {"$set": {"status": "completed", "completed_at": now_iso}}
                                    )
                                    state_col.update_one(
                                        {"device_uid": "IOTREX-SP621E-01"},
                                        {"$set": state_patch},
                                        upsert=True
                                    )
                                except Exception as we:
                                    logger.warning(f"[SP621E BLE Write Error]: {we}")
                                    cmd_col.update_one(
                                        {"_id": job["_id"]},
                                        {"$set": {"status": "failed", "error": str(we), "completed_at": now_iso}}
                                    )
                                    break
                        await asyncio.sleep(0.2)
            except Exception as e:
                logger.warning(f"[SP621E Persistent BLE Loop]: {e}")
                await asyncio.sleep(3.0)

    asyncio.run(_loop())


def main():
    logger.info("Initializing IOTREX_FINAL Service...")
    init_mongo()

    # Start HTTP server for Wi-Fi management in background thread
    http_thread = threading.Thread(target=start_http_server, daemon=True)
    http_thread.start()

    # Start Cloud MongoDB SP621E BLE command poller in background thread
    led_thread = threading.Thread(target=run_led_cloud_poller, daemon=True)
    led_thread.start()

    # Start serial reader in main thread
    run_serial_loop()

if __name__ == "__main__":
    main()
