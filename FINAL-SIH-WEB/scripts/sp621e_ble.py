#!/usr/bin/env python3
"""
IOTREX — SP621E (BanlanX v2) Mini Bluetooth LED Controller Driver
Works on Raspberry Pi (Linux/BlueZ) and macOS via `bleak`.

Protocol (BanlanX v2 / SP621E):
- Service UUID:        0000ffe0-0000-1000-8000-00805f9b34fb
- Write Char UUID:     0000ffe1-0000-1000-8000-00805f9b34fb
- Power ON / OFF:      A0 62 01 [01|00]
- Solid Color Mode:    A0 63 01 BE
- RGB + Brightness:    A0 69 04 [R] [G] [B] [Level]
- Brightness Only:     A0 66 01 [Level]
- State Query:         A0 70 00

NOTE: SP621E only allows ONE active BLE connection at a time.
Close the BanlanX phone app before connecting from Raspberry Pi.
"""

import asyncio
import argparse
import json
import os
import sys

try:
    from bleak import BleakClient, BleakScanner
except ImportError:
    print(json.dumps({
        "success": False,
        "error": "bleak is not installed. Run: pip install bleak"
    }))
    sys.exit(1)

WRITE_CHAR_UUID = "0000ffe1-0000-1000-8000-00805f9b34fb"
DEFAULT_SP621E_ADDR = "FF:FF:11:62:37:F2"
CACHE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sp621e_cache.json")

PRESETS = {
    "grow": (255, 0, 180, 255),      # Full-spectrum Magenta/Purple grow light (Red + Blue)
    "veg": (80, 100, 255, 255),      # Blue-dominant vegetative growth spectrum
    "bloom": (255, 30, 60, 255),     # Red-dominant flowering/fruiting spectrum
    "white": (255, 255, 255, 255),   # Bright daylight white
    "warm": (255, 180, 90, 220),     # Warm white
    "red": (255, 0, 0, 255),
    "green": (0, 255, 0, 255),
    "blue": (0, 0, 255, 255),
}


def load_cached_address():
    try:
        if os.path.exists(CACHE_FILE):
            with open(CACHE_FILE, "r") as f:
                data = json.load(f)
                return data.get("address")
    except Exception:
        pass
    return None


def save_cache(data: dict):
    try:
        existing = {}
        if os.path.exists(CACHE_FILE):
            with open(CACHE_FILE, "r") as f:
                existing = json.load(f)
        existing.update(data)
        with open(CACHE_FILE, "w") as f:
            json.dump(existing, f, indent=2)
    except Exception:
        pass


async def scan_sp621e(timeout: float = 6.0):
    devices = await BleakScanner.discover(timeout=timeout)
    matches = []
    for d in devices:
        name = (d.name or "").strip()
        if "SP621" in name.upper() or "SP611" in name.upper() or "SP6" in name.upper() or "BANLAN" in name.upper():
            matches.append({"name": name, "address": d.address})
    if matches:
        save_cache({"address": matches[0]["address"], "name": matches[0]["name"]})
    return matches


async def resolve_address(explicit_address: str | None = None):
    if explicit_address:
        return explicit_address
    cached = load_cached_address()
    if cached:
        return cached
    matches = await scan_sp621e(timeout=6.0)
    if matches:
        return matches[0]["address"]
    return DEFAULT_SP621E_ADDR


async def send_commands(address: str, payloads: list[bytearray], retries: int = 3):
    last_err = None
    for attempt in range(1, retries + 1):
        try:
            dev = await BleakScanner.find_device_by_address(address, timeout=5.0)
            target = dev if dev is not None else address
            async with BleakClient(target, timeout=12.0) as client:
                for pkt in payloads:
                    await client.write_gatt_char(WRITE_CHAR_UUID, pkt, response=False)
                    await asyncio.sleep(0.1)
            return
        except Exception as e:
            last_err = e
            if attempt < retries:
                await asyncio.sleep(1.5)
    raise last_err


async def control_sp621e(
    power: bool | None = None,
    rgb: tuple[int, int, int] | None = None,
    brightness: int | None = None,
    preset: str | None = None,
    address: str | None = None,
):
    target = await resolve_address(address)
    if not target:
        return {
            "success": False,
            "error": "SP621E controller not found via Bluetooth. Ensure it is powered on and BanlanX phone app is closed."
        }

    payloads = []
    state_update = {"address": target}

    if preset and preset.lower() in PRESETS:
        r, g, b, lvl = PRESETS[preset.lower()]
        power = True
        rgb = (r, g, b)
        if brightness is None:
            brightness = lvl
        state_update["preset"] = preset.lower()

    if power is not None:
        payloads.append(bytearray([0xA0, 0x62, 0x01, 0x01 if power else 0x00]))
        state_update["power"] = power

    if rgb is not None:
        r, g, b = [max(0, min(255, int(c))) for c in rgb]
        lvl = max(0, min(255, int(brightness if brightness is not None else 255)))
        payloads.append(bytearray([0xA0, 0x63, 0x01, 0xBE]))  # Solid color mode
        # Strip chip order is RBG (Green & Blue swapped), so write (r, b, g)
        payloads.append(bytearray([0xA0, 0x69, 0x04, r, b, g, lvl]))
        state_update["rgb"] = [r, g, b]
        state_update["brightness"] = lvl
    elif brightness is not None:
        lvl = max(0, min(255, int(brightness)))
        payloads.append(bytearray([0xA0, 0x66, 0x01, lvl]))
        state_update["brightness"] = lvl

    if not payloads:
        return {"success": False, "error": "No command specified"}

    try:
        await send_commands(target, payloads)
        save_cache(state_update)
        return {
            "success": True,
            "address": target,
            "state": state_update,
            "message": f"SP621E updated ({target})"
        }
    except Exception as e:
        # Clear stale cache if address failed
        if not address and load_cached_address() == target:
            matches = await scan_sp621e(timeout=6.0)
            if matches and matches[0]["address"] != target:
                new_addr = matches[0]["address"]
                await send_commands(new_addr, payloads)
                state_update["address"] = new_addr
                save_cache(state_update)
                return {
                    "success": True,
                    "address": new_addr,
                    "state": state_update,
                    "message": f"SP621E updated ({new_addr})"
                }
        return {"success": False, "address": target, "error": str(e)}


def main():
    parser = argparse.ArgumentParser(description="IOTREX SP621E BLE LED Controller")
    parser.add_argument("--scan", action="store_true", help="Scan for SP621E Bluetooth devices")
    parser.add_argument("--address", type=str, default=None, help="Explicit BLE MAC/UUID address")
    parser.add_argument("--on", action="store_true", help="Turn LED strip ON")
    parser.add_argument("--off", action="store_true", help="Turn LED strip OFF")
    parser.add_argument("--color", type=str, default=None, help="RGB color as R,G,B (e.g. 255,0,180)")
    parser.add_argument("--brightness", type=int, default=None, help="Brightness 0-255")
    parser.add_argument("--preset", type=str, default=None, help=f"Preset: {', '.join(PRESETS.keys())}")
    args = parser.parse_args()

    if args.scan:
        found = asyncio.run(scan_sp621e(timeout=6.0))
        print(json.dumps({"success": True, "devices": found}))
        return

    power = True if args.on else (False if args.off else None)
    rgb = None
    if args.color:
        parts = [int(x.strip()) for x in args.color.split(",")]
        if len(parts) == 3:
            rgb = (parts[0], parts[1], parts[2])

    res = asyncio.run(
        control_sp621e(
            power=power,
            rgb=rgb,
            brightness=args.brightness,
            preset=args.preset,
            address=args.address,
        )
    )
    print(json.dumps(res))


if __name__ == "__main__":
    main()
