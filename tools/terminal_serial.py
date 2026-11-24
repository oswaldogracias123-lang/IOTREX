#!/usr/bin/env python3
"""
Interactive Antigravity Serial Terminal for ESP32-S3 Smart Farming Node
========================================================================
Features:
- Auto-detects ESP32-S3 USB CDC / UART port (/dev/cu.usbmodem*, /dev/cu.usbserial*)
- Real-time colored telemetry logging (ANSI styling)
- Interactive CLI prompt for sending commands (PUMP ON, PUMP OFF, LIGHT ON, STATUS, etc.)
- Auto-reconnect on disconnect / re-plug
- Clean terminal handling with readline support and history
"""

import sys
import os
import time
import glob
import threading
import readline
import argparse

try:
    import serial
    import serial.tools.list_ports
except ImportError:
    print("\033[91m[ERROR] pyserial is not installed in current Python environment.\033[0m")
    print("Please run using: ./run_serial_terminal.sh")
    sys.exit(1)

# ANSI Colors
C_RESET   = "\033[0m"
C_BOLD    = "\033[1m"
C_DIM     = "\033[2m"
C_GREEN   = "\033[92m"
C_CYAN    = "\033[96m"
C_BLUE    = "\033[94m"
C_YELLOW  = "\033[93m"
C_RED     = "\033[91m"
C_MAGENTA = "\033[95m"
C_WHITE   = "\033[97m"
C_BG_DARK = "\033[40m"

running = True
ser_conn = None
serial_lock = threading.Lock()

def format_simple_line(line: str):
    """Format incoming ESP32 lines into a clean, simple, easy-to-read layout.
    Returns None to hide noisy internal ESP-IDF debug spam from the screen."""
    stripped = line.strip()
    if not stripped:
        return None

    # Hide noisy internal ESP-IDF boot/reconnect spam (still saved to live_serial.log)
    if (
        stripped.startswith("I (")
        or stripped.startswith("D (")
        or "Reconnect attempt" in stripped
        or "Wi-Fi disconnected." in stripped
        or "==================================" in stripped
    ):
        return None

    # Clean timestamped section header
    if "SMART FARMING SENSOR READINGS" in stripped:
        ts = time.strftime("%H:%M:%S")
        return f"\n{C_BOLD}{C_CYAN}── SMART FARMING LIVE ({ts}) ─────────────────────────{C_RESET}"

    # Clean aligned key-value sensor rows
    sensor_map = [
        ("BH1750:",    "Light     ", C_GREEN),
        ("TEMP:",      "Temp      ", C_GREEN),
        ("HUMIDITY:",  "Humidity  ", C_GREEN),
        ("MQ2:",       "Gas (MQ2) ", C_GREEN),
        ("RAIN:",      "Rain      ", C_GREEN),
        ("SOIL:",      "Soil      ", C_GREEN),
        ("PH:",        "Water pH  ", C_CYAN),
        ("TDS:",       "Water TDS ", C_CYAN),
        ("TURBIDITY:", "Turbidity ", C_CYAN),
        ("PUMP:",      "Pump      ", C_BLUE),
        ("LIGHT:",     "Grow Light", C_BLUE),
        ("WIFI:",      "Wi-Fi     ", C_YELLOW),
    ]

    for prefix, label, default_color in sensor_map:
        if stripped.startswith(prefix):
            val = stripped[len(prefix):].strip()
            color = default_color
            if "DANGER" in val or "ERROR" in val:
                color = f"{C_BOLD}{C_RED}"
            elif "PREVIOUS MONGO DB" in val or "WARNING" in val or "DRY" in val:
                color = C_YELLOW
            elif prefix in ("PUMP:", "LIGHT:") and val.startswith("ON"):
                color = f"{C_BOLD}{C_MAGENTA}"
            elif prefix == "WIFI:" and "CONNECTED" in val:
                color = f"{C_BOLD}{C_GREEN}"
            return f"  {C_DIM}{label}:{C_RESET} {color}{val}{C_RESET}"

    # Highlight CLI confirmations, Wi-Fi scan results, and errors
    if stripped.startswith("[CLI]") or stripped.startswith("OK:") or "WIFI CONNECTED" in stripped:
        return f"{C_BOLD}{C_GREEN}✔ {stripped}{C_RESET}"
    if stripped.startswith("ERROR:") or stripped.startswith("E ("):
        return f"{C_BOLD}{C_RED}✖ {stripped}{C_RESET}"
    if stripped.startswith("[WIFI") or stripped.startswith("DISCOVERED") or stripped.startswith("[0") or stripped.startswith("[1"):
        return f"{C_CYAN}{stripped}{C_RESET}"

    return f"{C_DIM}{stripped}{C_RESET}"

def find_esp_ports():
    """Find candidate ESP32 USB ports on macOS / Linux"""
    ports = []
    # Direct USB modem / serial patterns on macOS
    patterns = ['/dev/cu.usbmodem*', '/dev/cu.usbserial*', '/dev/ttyACM*', '/dev/ttyUSB*']
    for pat in patterns:
        ports.extend(glob.glob(pat))
    
    # Also query pyserial list_ports
    for p in serial.tools.list_ports.comports():
        if p.device not in ports:
            if "usbmodem" in p.device.lower() or "usbserial" in p.device.lower() or "ch340" in p.description.lower() or "cp210" in p.description.lower() or "espressif" in p.description.lower():
                ports.append(p.device)
    
    return sorted(list(set(ports)))

LOG_FILE = "/Users/oswaldo/Documents/IOT/tools/live_serial.log"

def serial_reader_thread(port_name, baud):
    global running, ser_conn
    
    while running:
        if ser_conn is None or not ser_conn.is_open:
            time.sleep(0.5)
            continue
        try:
            raw = ser_conn.readline()
            if raw:
                try:
                    line = raw.decode('utf-8', errors='replace').rstrip('\r\n')
                    if line:
                        with open(LOG_FILE, "a") as f:
                            f.write(line + "\n")
                        formatted = format_simple_line(line)
                        if formatted is not None:
                            # Print without overwriting user input prompt
                            sys.stdout.write(f"\r\033[K{formatted}\n")
                            sys.stdout.write(f"{C_BOLD}{C_CYAN}[ESP32] > {C_RESET}{readline.get_line_buffer()}")
                            sys.stdout.flush()
                except Exception as e:
                    pass
        except serial.SerialException:
            sys.stdout.write(f"\r\033[K{C_YELLOW}[!] ESP32 Disconnected on {port_name}. Reconnecting when available...{C_RESET}\n")
            with serial_lock:
                if ser_conn:
                    try:
                        ser_conn.close()
                    except Exception:
                        pass
                    ser_conn = None
            time.sleep(1.0)
        except Exception:
            time.sleep(0.1)

def print_banner(port, baud):
    print(f"{C_BOLD}{C_GREEN}================================================================={C_RESET}")
    print(f"{C_BOLD}{C_GREEN}     ESP32-S3 SMART FARMING INTERACTIVE SERIAL TERMINAL          {C_RESET}")
    print(f"{C_BOLD}{C_GREEN}================================================================={C_RESET}")
    print(f"  {C_CYAN}Port:{C_RESET} {port}   |   {C_CYAN}Baud Rate:{C_RESET} {baud}   |   {C_CYAN}Host:{C_RESET} Antigravity Terminal")
    print(f"  {C_DIM}Type commands below. Examples: PUMP ON, PUMP OFF, LIGHT ON, STATUS{C_RESET}")
    print(f"  {C_DIM}Type HELP for full command list, or QUIT/EXIT to leave.{C_RESET}")
    print(f"{C_BOLD}{C_GREEN}-----------------------------------------------------------------{C_RESET}\n")

def print_help():
    print(f"\n{C_BOLD}COMMANDS:{C_RESET}")
    print(f"  {C_GREEN}PUMP ON / OFF / AUTO{C_RESET}   - Control Water Pump (GPIO 17)")
    print(f"  {C_GREEN}LIGHT ON / OFF / AUTO{C_RESET}  - Control Grow Light (GPIO 1)")
    print(f"  {C_GREEN}STATUS{C_RESET}                 - Show live sensor readings")
    print(f"  {C_CYAN}WIFI SCAN{C_RESET}              - Scan 2.4GHz Wi-Fi networks")
    print(f"  {C_CYAN}WIFI <ssid> <pass>{C_RESET}     - Connect to a 2.4GHz Wi-Fi network")
    print(f"  {C_YELLOW}CLEAR{C_RESET}                  - Clear screen")
    print(f"  {C_RED}QUIT / EXIT{C_RESET}            - Exit terminal\n")

def main():
    global running, ser_conn
    parser = argparse.ArgumentParser(description="Antigravity ESP32-S3 Serial Terminal")
    parser.add_argument("--port", "-p", help="Serial port device path (e.g. /dev/cu.usbmodem1101)")
    parser.add_argument("--baud", "-b", type=int, default=115200, help="Baud rate (default: 115200)")
    args = parser.parse_args()

    selected_port = args.port

    # Auto-detect if not provided
    if not selected_port:
        available = find_esp_ports()
        if len(available) == 1:
            selected_port = available[0]
        elif len(available) > 1:
            print(f"{C_BOLD}Multiple USB ports detected:{C_RESET}")
            for idx, p in enumerate(available, 1):
                print(f"  [{idx}] {p}")
            try:
                choice = input(f"Select port [1-{len(available)}] (default 1): ").strip()
                choice_idx = int(choice) - 1 if choice else 0
                selected_port = available[choice_idx]
            except Exception:
                selected_port = available[0]
        else:
            print(f"{C_YELLOW}[!] No ESP32 USB ports (/dev/cu.usbmodem* or /dev/cu.usbserial*) currently detected.{C_RESET}")
            print("Plug in your ESP32-S3 board via USB. Waiting for connection...")
            while not selected_port and running:
                ports = find_esp_ports()
                if ports:
                    selected_port = ports[0]
                    print(f"{C_GREEN}[+] Detected device: {selected_port}{C_RESET}")
                    break
                time.sleep(1.0)

    print_banner(selected_port, args.baud)

    # Start reader background thread
    reader = threading.Thread(target=serial_reader_thread, args=(selected_port, args.baud), daemon=True)
    reader.start()

    # Connection attempt loop
    def ensure_connected():
        global ser_conn
        while running:
            with serial_lock:
                if ser_conn is None or not ser_conn.is_open:
                    if os.path.exists(selected_port):
                        try:
                            # Open port without toggling DTR/RTS to avoid unintended resets
                            s = serial.Serial(
                                port=selected_port,
                                baudrate=args.baud,
                                timeout=0.1,
                                dsrdtr=False,
                                rtscts=False
                            )
                            s.dtr = False
                            s.rts = False
                            ser_conn = s
                            sys.stdout.write(f"\r\033[K{C_GREEN}[CONNECTED] Attached to {selected_port} at {args.baud} baud.{C_RESET}\n")
                            sys.stdout.flush()
                        except Exception as e:
                            time.sleep(1.0)
                    else:
                        time.sleep(1.0)
            time.sleep(1.0)

    conn_monitor = threading.Thread(target=ensure_connected, daemon=True)
    conn_monitor.start()

    # Watch web command queue file (allows websites 5173 & 5174 to toggle relays with ZERO ESP32 resets)
    cmd_queue_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "serial_cmd_queue.txt")
    def web_cmd_watcher():
        while running:
            try:
                if os.path.exists(cmd_queue_path) and os.path.getsize(cmd_queue_path) > 0:
                    with open(cmd_queue_path, "r+", encoding="utf-8") as qf:
                        lines = [l.strip() for l in qf.readlines() if l.strip()]
                        qf.seek(0)
                        qf.truncate()
                    if lines:
                        with serial_lock:
                            if ser_conn and ser_conn.is_open:
                                for c in lines:
                                    ser_conn.write((c + "\n").encode("utf-8"))
                                ser_conn.flush()
            except Exception:
                pass
            time.sleep(0.05)

    cmd_watcher = threading.Thread(target=web_cmd_watcher, daemon=True)
    cmd_watcher.start()

    # Interactive Command Loop
    try:
        while running:
            try:
                cmd = input(f"{C_BOLD}{C_CYAN}[ESP32] > {C_RESET}").strip()
            except EOFError:
                break
            except KeyboardInterrupt:
                print(f"\n{C_YELLOW}Exiting Serial Terminal...{C_RESET}")
                break

            if not cmd:
                continue

            upper_cmd = cmd.upper()
            if upper_cmd in ["QUIT", "EXIT", "Q"]:
                break
            elif upper_cmd == "CLEAR":
                os.system("clear")
                print_banner(selected_port, args.baud)
            elif upper_cmd == "PORTS":
                current_ports = find_esp_ports()
                print(f"Connected ports: {', '.join(current_ports) if current_ports else 'None'}")
            elif upper_cmd == "HELP":
                print_help()
            else:
                # Transmit over serial to ESP32
                with serial_lock:
                    if ser_conn and ser_conn.is_open:
                        try:
                            ser_conn.write((cmd + "\n").encode('utf-8'))
                            ser_conn.flush()
                            sys.stdout.write(f"{C_DIM}>>> Sent: {cmd}{C_RESET}\n")
                        except Exception as e:
                            print(f"{C_RED}[ERROR] Failed to send command: {e}{C_RESET}")
                    else:
                        print(f"{C_YELLOW}[!] Serial port is not currently connected. Plug in ESP32.{C_RESET}")

    finally:
        running = False
        with serial_lock:
            if ser_conn:
                try:
                    ser_conn.close()
                except Exception:
                    pass
        print(f"\n{C_GREEN}Serial Terminal closed cleanly. Have a great day!{C_RESET}")

if __name__ == "__main__":
    main()
