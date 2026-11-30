#!/usr/bin/env python3
"""
IOTREX Autonomous Raspberry Pi Camera Cloudflare Tunnel
Runs directly on the Raspberry Pi (systemd service) so the live camera works
on ANY Wi-Fi or mobile hotspot — even when the Mac/phone is on a different network.

Automatically:
1. Launches `cloudflared tunnel --url http://127.0.0.1:8080`
2. Extracts the live `https://<subdomain>.trycloudflare.com` URL
3. Updates MongoDB Atlas `IOTrex.system_runtime_config` (`_id: "cloud_tunnels"`)
4. Registers the stream URL with Render (`POST /api/camera/stream-url`)
5. Auto-restarts if Wi-Fi drops or the tunnel exits
"""

import os
import re
import sys
import time
import shutil
import subprocess
from datetime import datetime, timezone

import certifi
import requests
from pymongo import MongoClient

CAMERA_LOCAL_URL = os.getenv("CAMERA_LOCAL_URL", "http://127.0.0.1:8080").rstrip("/")
MONGODB_URI = os.getenv("MONGODB_URI", "").strip()
MONGODB_DB = os.getenv("MONGODB_DB", "IOTrex").strip() or "IOTrex"
RENDER_API_URL = os.getenv("RENDER_API_URL", "https://iotrex.onrender.com").rstrip("/")
ENVIROX_API_KEY = os.getenv("ENVIROX_API_KEY", "").strip()

URL_RE = re.compile(r"https://[a-zA-Z0-9-]+\.trycloudflare\.com")


def sync_camera_url(tunnel_base_url: str) -> None:
    stream_url = f"{tunnel_base_url}/?action=stream"
    now_iso = datetime.now(timezone.utc).isoformat()
    print(f"[PI-TUNNEL] Live Camera Stream URL: {stream_url}", flush=True)

    # 1. Update MongoDB Atlas (only cameraStreamUrl — never overwrite aiServerUrl!)
    if MONGODB_URI:
        try:
            client = MongoClient(
                MONGODB_URI,
                tlsCAFile=certifi.where(),
                serverSelectionTimeoutMS=8000,
            )
            db = client[MONGODB_DB]
            db["system_runtime_config"].update_one(
                {"_id": "cloud_tunnels"},
                {"$set": {"cameraStreamUrl": stream_url, "updatedAt": now_iso}},
                upsert=True,
            )
            client.close()
            print("[PI-TUNNEL] Synced cameraStreamUrl to MongoDB Atlas!", flush=True)
        except Exception as exc:
            print(f"[PI-TUNNEL] MongoDB sync warning: {exc}", flush=True)

    # 2. Notify Render cloud API directly
    if RENDER_API_URL:
        headers = {"Content-Type": "application/json"}
        if ENVIROX_API_KEY:
            headers["X-API-Key"] = ENVIROX_API_KEY
        try:
            resp = requests.post(
                f"{RENDER_API_URL}/api/camera/stream-url",
                json={"streamUrl": stream_url},
                headers=headers,
                timeout=12,
            )
            print(f"[PI-TUNNEL] Render sync HTTP {resp.status_code}", flush=True)
        except Exception as exc:
            print(f"[PI-TUNNEL] Render sync warning: {exc}", flush=True)


def run_once() -> int:
    cf_bin = shutil.which("cloudflared") or "/usr/local/bin/cloudflared"
    if not os.path.exists(cf_bin):
        print("[PI-TUNNEL] ERROR: cloudflared binary not found! Run install_pi_camera_tunnel.sh", flush=True)
        return 1

    cmd = [cf_bin, "tunnel", "--no-autoupdate", "--url", CAMERA_LOCAL_URL]
    print(f"[PI-TUNNEL] Starting: {' '.join(cmd)}", flush=True)
    proc = subprocess.Popen(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )

    registered_url = None
    assert proc.stdout is not None
    for line in proc.stdout:
        line_str = line.strip()
        if line_str:
            m = URL_RE.search(line_str)
            if m and m.group(0) != registered_url:
                registered_url = m.group(0)
                sync_camera_url(registered_url)

    return proc.wait()


def main() -> None:
    while True:
        code = run_once()
        print(f"[PI-TUNNEL] cloudflared exited (code={code}); restarting in 5s...", flush=True)
        time.sleep(5)


if __name__ == "__main__":
    main()
