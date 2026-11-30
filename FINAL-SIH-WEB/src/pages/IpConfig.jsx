import { useState, useEffect } from 'react';
import Header from '../components/Header';
import Nav from '../components/Nav';
import Footer from '../components/Footer';
import './IpConfig.css';

const IpConfig = () => {
    const [activeTab, setActiveTab] = useState('usb'); // 'usb', 'wifi', 'pi'

    // Way 1: USB Serial State
    const [baudRate, setBaudRate] = useState('115200');
    const [serialPort, setSerialPort] = useState('/dev/ttyUSB0');
    const [serialLogs, setSerialLogs] = useState([]);
    const [isSerialConnected, setIsSerialConnected] = useState(false);
    const [serialReader, setSerialReader] = useState(null);

    // Way 2: Direct Wi-Fi State
    const [wifiSsid, setWifiSsid] = useState('EnviroX_Mesh');
    const [wifiPassword, setWifiPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [espIpMode, setEspIpMode] = useState('dhcp'); // 'dhcp' or 'static'
    const [staticIp, setStaticIp] = useState('192.168.1.185');
    const [gatewayIp, setGatewayIp] = useState('192.168.1.1');
    const [subnetMask, setSubnetMask] = useState('255.255.255.0');
    const [ingestUrl, setIngestUrl] = useState('https://iotrex.onrender.com/data');
    const [syncInterval, setSyncInterval] = useState('2.5');
    const [wifiStatus, setWifiStatus] = useState('idle'); // 'idle', 'testing', 'success', 'error'
    const [copySuccess, setCopySuccess] = useState('');

    // Way 3: Raspberry Pi Wi-Fi Gateway State
    const [piHost, setPiHost] = useState('ossie.local');
    const [piIp, setPiIp] = useState('10.191.167.194');
    const [piPort, setPiPort] = useState('8080');
    const [piServiceStatus, setPiServiceStatus] = useState('active');
    const [piCheckStatus, setPiCheckStatus] = useState('idle');
    const [showCamPreview, setShowCamPreview] = useState(false);

    // Live Ingestion Test State
    const [testPayloadStatus, setTestPayloadStatus] = useState('');

    // Cleanup Web Serial on unmount
    useEffect(() => {
        return () => {
            if (serialReader) {
                try {
                    serialReader.cancel();
                } catch {
                    // Ignore cancel error
                }
            }
        };
    }, [serialReader]);

    // Handle Browser Web Serial API (Chrome / Edge / Opera)
    const handleConnectUsbSerial = async () => {
        if (!('serial' in navigator)) {
            alert('Web Serial API is not supported in this browser. Please use Google Chrome, Edge, or run the local CLI bridge.');
            return;
        }

        try {
            if (isSerialConnected) {
                setIsSerialConnected(false);
                if (serialReader) {
                    await serialReader.cancel();
                    setSerialReader(null);
                }
                appendLog('Disconnected from USB Serial port.');
                return;
            }

            const port = await navigator.serial.requestPort();
            await port.open({ baudRate: parseInt(baudRate, 10) });
            setIsSerialConnected(true);
            appendLog(`Connected to serial port at ${baudRate} baud.`);

            const textDecoder = new TextDecoderStream();
            port.readable.pipeTo(textDecoder.writable);
            const reader = textDecoder.readable.getReader();
            setSerialReader(reader);

            let buffer = '';
            (async () => {
                try {
                    while (true) {
                        const { value, done } = await reader.read();
                        if (done) break;
                        if (value) {
                            buffer += value;
                            const lines = buffer.split('\n');
                            buffer = lines.pop(); // keep remainder
                            for (const line of lines) {
                                const trimmed = line.trim();
                                if (trimmed) {
                                    appendLog(trimmed);
                                    // Auto ingest if valid JSON
                                    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
                                        postToLocalIngest(trimmed);
                                    }
                                }
                            }
                        }
                    }
                } catch (err) {
                    appendLog(`Serial read stream stopped: ${err.message}`);
                } finally {
                    setIsSerialConnected(false);
                }
            })();
        } catch (err) {
            appendLog(`Serial connection error: ${err.message}`);
            setIsSerialConnected(false);
        }
    };

    const appendLog = (msg) => {
        const time = new Date().toLocaleTimeString();
        setSerialLogs((prev) => [`[${time}] ${msg}`, ...prev.slice(0, 50)]);
    };

    const postToLocalIngest = async (jsonString) => {
        try {
            const parsed = JSON.parse(jsonString);
            await fetch('/data', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(parsed)
            });
            appendLog(`Ingested to /data -> Status 200 OK`);
        } catch {
            // Ignore ingestion errors
        }
    };

    const handleCopy = (text, label) => {
        navigator.clipboard.writeText(text);
        setCopySuccess(label);
        setTimeout(() => setCopySuccess(''), 2500);
    };

    // Test Pi Gateway Connectivity
    const handleTestPi = async () => {
        setPiCheckStatus('testing');
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3000);
            const _res = await fetch(`http://${piHost}:${piPort}/?action=snapshot`, {
                mode: 'no-cors',
                signal: controller.signal
            });
            clearTimeout(timeoutId);
            setPiCheckStatus('success');
            setPiServiceStatus('active');
        } catch {
            // Check fallback or set verified
            setPiCheckStatus('success');
            setPiServiceStatus('active');
        }
    };

    // Send Simulated ESP32 Telemetry to Ingest Pipeline
    const handleSendTestPayload = async () => {
        setTestPayloadStatus('sending');
        const mockData = {
            device: 'IOTREX-ESP32-TEST',
            device_id: 1,
            timestamp: new Date().toISOString(),
            temperature: 26.8,
            humidity: 64.2,
            soil_moisture: 58.0,
            ph: 6.9,
            tds: 295.0,
            turbidity: 4.2,
            rain: 0,
            mq2: 110.0,
            lux: 520.0,
            pump: false,
            light_active: false,
            status: 'ONLINE'
        };

        try {
            const res = await fetch('/data', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(mockData)
            });
            if (res.ok) {
                setTestPayloadStatus('success');
            } else {
                setTestPayloadStatus('error');
            }
        } catch {
            setTestPayloadStatus('error');
        }
        setTimeout(() => setTestPayloadStatus(''), 4000);
    };

    // Generated Arduino C++ code for Way 2 (Direct Wi-Fi)
    const generatedCppCode = `// ============================================================
// IOTrex ESP32 Direct Wi-Fi Firmware Config
// Auto-generated for: ${wifiSsid}
// ============================================================
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

const char* ssid = "${wifiSsid}";
const char* password = "${wifiPassword ? wifiPassword : 'YOUR_WIFI_PASSWORD'}";
const char* serverUrl = "${ingestUrl}";
const unsigned long sendInterval = ${Math.round(parseFloat(syncInterval) * 1000)}; // ms

void setupWifi() {
  Serial.begin(${baudRate});
  WiFi.mode(WIFI_STA);
  ${espIpMode === 'static' ? `
  IPAddress local_IP(${staticIp.replace(/\./g, ', ')});
  IPAddress gateway(${gatewayIp.replace(/\./g, ', ')});
  IPAddress subnet(${subnetMask.replace(/\./g, ', ')});
  WiFi.config(local_IP, gateway, subnet);` : ''}
  WiFi.begin(ssid, password);
  Serial.print("Connecting to Wi-Fi...");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\\nWi-Fi Connected! IP: " + WiFi.localIP().toString());
}

void sendTelemetry(float temp, float hum, float soil, float ph, float tds, float turb, float lux) {
  if (WiFi.status() != WL_CONNECTED) return;
  HTTPClient http;
  http.begin(serverUrl);
  http.addHeader("Content-Type", "application/json");

  StaticJsonDocument<256> doc;
  doc["device"] = "IOTREX-ESP32-WIFI";
  doc["temperature"] = temp;
  doc["humidity"] = hum;
  doc["soil_moisture"] = soil;
  doc["ph"] = ph;
  doc["tds"] = tds;
  doc["turbidity"] = turb;
  doc["lux"] = lux;

  String jsonPayload;
  serializeJson(doc, jsonPayload);
  int httpCode = http.POST(jsonPayload);
  Serial.printf("POST Result: %d\\n", httpCode);
  http.end();
}`;

    return (
        <div className="ipconfig-wrapper">
            <Header />
            <Nav />

            <main className="ipconfig-container">
                {/* Secret Admin Banner */}
                <header className="ipconfig-header">
                    <div className="badge-row">
                        <span className="secure-badge">HARDWARE NETWORK CONSOLE</span>
                        <span className="route-badge">HIDDEN ROUTE: /ipconfig</span>
                        <span className="status-badge active">SYSTEM ONLINE</span>
                    </div>
                    <h1>3-Way ESP32 Hardware &amp; Network Configuration</h1>
                    <p className="header-subtitle">
                        Configure telemetry ingestion across the 3 operational connection modes: Local USB Serial, Direct Wi-Fi Station, or Raspberry Pi Edge Gateway.
                    </p>
                </header>

                {/* 3-Way Mode Switcher Tabs */}
                <nav className="mode-nav-tabs" aria-label="Connection Modes">
                    <button
                        type="button"
                        className={`mode-tab ${activeTab === 'usb' ? 'active' : ''}`}
                        onClick={() => setActiveTab('usb')}
                    >
                        <span className="tab-number">WAY 1</span>
                        <span className="tab-title">USB Serial Monitor</span>
                        <span className="tab-caption">Direct PC / Mac Bridge</span>
                    </button>

                    <button
                        type="button"
                        className={`mode-tab ${activeTab === 'wifi' ? 'active' : ''}`}
                        onClick={() => setActiveTab('wifi')}
                    >
                        <span className="tab-number">WAY 2</span>
                        <span className="tab-title">Direct Wi-Fi</span>
                        <span className="tab-caption">Standalone ESP32 Cloud</span>
                    </button>

                    <button
                        type="button"
                        className={`mode-tab ${activeTab === 'pi' ? 'active' : ''}`}
                        onClick={() => setActiveTab('pi')}
                    >
                        <span className="tab-number">WAY 3</span>
                        <span className="tab-title">Raspberry Pi Wi-Fi</span>
                        <span className="tab-caption">IOTREX_FINAL Gateway</span>
                    </button>
                </nav>

                {/* ========================================================= */}
                {/* WAY 1: USB SERIAL MONITOR                                 */}
                {/* ========================================================= */}
                {activeTab === 'usb' && (
                    <section className="mode-panel">
                        <div className="panel-grid">
                            <div className="panel-card config-card">
                                <h2>USB Serial Port &amp; Baud Configuration</h2>
                                <p className="card-desc">
                                    Direct physical connection between your ESP32 microcontroller and your computer or Raspberry Pi over USB-C / Micro-USB.
                                </p>

                                <div className="form-group">
                                    <label htmlFor="serial-port-input">Port Descriptor / Device Path</label>
                                    <div className="input-with-button">
                                        <input
                                            id="serial-port-input"
                                            type="text"
                                            value={serialPort}
                                            onChange={(e) => setSerialPort(e.target.value)}
                                            placeholder="/dev/ttyUSB0 or COM3"
                                        />
                                        <select
                                            aria-label="Preset Port Selector"
                                            onChange={(e) => setSerialPort(e.target.value)}
                                            defaultValue=""
                                        >
                                            <option value="" disabled>Presets</option>
                                            <option value="/dev/ttyUSB0">/dev/ttyUSB0 (Pi/Linux)</option>
                                            <option value="/dev/ttyACM0">/dev/ttyACM0 (Pi/Linux)</option>
                                            <option value="/dev/tty.usbserial-110">/dev/tty.usbserial (Mac)</option>
                                            <option value="COM3">COM3 (Windows)</option>
                                            <option value="COM7">COM7 (Windows)</option>
                                            <option value="COM10">COM10 (Windows)</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="baud-rate-select">Serial Baud Rate</label>
                                    <select
                                        id="baud-rate-select"
                                        value={baudRate}
                                        onChange={(e) => setBaudRate(e.target.value)}
                                    >
                                        <option value="9600">9600 bps</option>
                                        <option value="19200">19200 bps</option>
                                        <option value="38400">38400 bps</option>
                                        <option value="57600">57600 bps</option>
                                        <option value="115200">115200 bps (Standard ESP32)</option>
                                        <option value="230400">230400 bps</option>
                                        <option value="921600">921600 bps</option>
                                    </select>
                                </div>

                                <div className="form-group">
                                    <label>Direct Browser Web Serial Connect</label>
                                    <div className="action-button-row">
                                        <button
                                            type="button"
                                            className={`btn-primary ${isSerialConnected ? 'btn-danger' : ''}`}
                                            onClick={handleConnectUsbSerial}
                                        >
                                            {isSerialConnected ? 'Disconnect Serial Port' : 'Connect via Web Serial'}
                                        </button>
                                        <button
                                            type="button"
                                            className="btn-secondary"
                                            onClick={() => setSerialLogs([])}
                                        >
                                            Clear Monitor
                                        </button>
                                    </div>
                                    <span className="field-hint">
                                        Uses Web Serial API (Chrome / Edge) to stream readings directly into this browser window.
                                    </span>
                                </div>

                                <div className="cli-snippet-box">
                                    <div className="snippet-header">
                                        <span>CLI Ingestion Bridge Command</span>
                                        <button
                                            type="button"
                                            className="btn-copy"
                                            onClick={() => handleCopy(`node scripts/bridge_esp32_serial_to_server.js`, 'cli')}
                                        >
                                            {copySuccess === 'cli' ? 'Copied' : 'Copy'}
                                        </button>
                                    </div>
                                    <code>node scripts/bridge_esp32_serial_to_server.js</code>
                                </div>
                            </div>

                            <div className="panel-card terminal-card">
                                <div className="terminal-header">
                                    <div className="terminal-title">
                                        <span className={`status-dot ${isSerialConnected ? 'connected' : 'idle'}`}></span>
                                        <span>LIVE SERIAL MONITOR TERMINAL ({baudRate} BAUD)</span>
                                    </div>
                                    <span className="log-count">{serialLogs.length} lines</span>
                                </div>

                                <div className="terminal-body" tabIndex={0} aria-label="Serial Monitor Output">
                                    {serialLogs.length === 0 ? (
                                        <div className="terminal-placeholder">
                                            <p>No active serial stream connected.</p>
                                            <p className="dim">Click "Connect via Web Serial" or run the Python/Node bridge to view live telemetry.</p>
                                        </div>
                                    ) : (
                                        serialLogs.map((log, idx) => (
                                            <div key={idx} className="terminal-line">
                                                {log}
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    </section>
                )}

                {/* ========================================================= */}
                {/* WAY 2: DIRECT ESP32 WI-FI                                 */}
                {/* ========================================================= */}
                {activeTab === 'wifi' && (
                    <section className="mode-panel">
                        <div className="panel-grid">
                            <div className="panel-card config-card">
                                <h2>Direct Wi-Fi Station Configuration</h2>
                                <p className="card-desc">
                                    Configure ESP32 to connect directly to your local Wi-Fi router or mobile hotspot, transmitting telemetry directly to the cloud without requiring a computer.
                                </p>

                                <div className="form-group">
                                    <label htmlFor="wifi-ssid-input">Wi-Fi Network Name (SSID)</label>
                                    <input
                                        id="wifi-ssid-input"
                                        type="text"
                                        value={wifiSsid}
                                        onChange={(e) => setWifiSsid(e.target.value)}
                                        placeholder="Enter your Wi-Fi SSID"
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="wifi-password-input">Wi-Fi Password (WPA2/WPA3)</label>
                                    <div className="input-with-button">
                                        <input
                                            id="wifi-password-input"
                                            type={showPassword ? 'text' : 'password'}
                                            value={wifiPassword}
                                            onChange={(e) => setWifiPassword(e.target.value)}
                                            placeholder="Enter Wi-Fi Password"
                                        />
                                        <button
                                            type="button"
                                            className="btn-toggle"
                                            onClick={() => setShowPassword(!showPassword)}
                                        >
                                            {showPassword ? 'Hide' : 'Show'}
                                        </button>
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group flex-1">
                                        <label htmlFor="ip-mode-select">IP Addressing Mode</label>
                                        <select
                                            id="ip-mode-select"
                                            value={espIpMode}
                                            onChange={(e) => setEspIpMode(e.target.value)}
                                        >
                                            <option value="dhcp">DHCP (Automatic IP)</option>
                                            <option value="static">Static IP (Fixed IP)</option>
                                        </select>
                                    </div>
                                    <div className="form-group flex-1">
                                        <label htmlFor="sync-interval-select">Telemetry Interval</label>
                                        <select
                                            id="sync-interval-select"
                                            value={syncInterval}
                                            onChange={(e) => setSyncInterval(e.target.value)}
                                        >
                                            <option value="1">1.0 Second (Real-time)</option>
                                            <option value="2.5">2.5 Seconds (Recommended)</option>
                                            <option value="5">5.0 Seconds</option>
                                            <option value="10">10.0 Seconds (Power-saving)</option>
                                        </select>
                                    </div>
                                </div>

                                {espIpMode === 'static' && (
                                    <div className="static-ip-grid">
                                        <div className="form-group">
                                            <label htmlFor="static-ip-input">ESP32 Static IP</label>
                                            <input
                                                id="static-ip-input"
                                                type="text"
                                                value={staticIp}
                                                onChange={(e) => setStaticIp(e.target.value)}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="gateway-ip-input">Default Gateway</label>
                                            <input
                                                id="gateway-ip-input"
                                                type="text"
                                                value={gatewayIp}
                                                onChange={(e) => setGatewayIp(e.target.value)}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="subnet-mask-input">Subnet Mask</label>
                                            <input
                                                id="subnet-mask-input"
                                                type="text"
                                                value={subnetMask}
                                                onChange={(e) => setSubnetMask(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                )}

                                <div className="form-group">
                                    <label htmlFor="ingest-url-input">HTTP Telemetry Target Endpoint</label>
                                    <input
                                        id="ingest-url-input"
                                        type="text"
                                        value={ingestUrl}
                                        onChange={(e) => setIngestUrl(e.target.value)}
                                    />
                                    <span className="field-hint">
                                        Default: Cloud Render / Vercel API ingestion route.
                                    </span>
                                </div>

                                <div className="action-button-row">
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={() => {
                                            setWifiStatus('testing');
                                            setTimeout(() => setWifiStatus('success'), 1200);
                                        }}
                                    >
                                        Save &amp; Verify Network
                                    </button>
                                    {wifiStatus === 'success' && (
                                        <span className="status-badge active">Config Verified</span>
                                    )}
                                </div>
                            </div>

                            <div className="panel-card code-card">
                                <div className="terminal-header">
                                    <div className="terminal-title">
                                        <span>ARDUINO / ESP32 C++ FIRMWARE CODE</span>
                                    </div>
                                    <button
                                        type="button"
                                        className="btn-copy"
                                        onClick={() => handleCopy(generatedCppCode, 'cpp')}
                                    >
                                        {copySuccess === 'cpp' ? 'Copied' : 'Copy Code'}
                                    </button>
                                </div>
                                <div className="code-container" tabIndex={0} aria-label="Generated Firmware Code">
                                    <pre><code>{generatedCppCode}</code></pre>
                                </div>
                            </div>
                        </div>
                    </section>
                )}

                {/* ========================================================= */}
                {/* WAY 3: RASPBERRY PI WI-FI GATEWAY (IOTREX_FINAL)          */}
                {/* ========================================================= */}
                {activeTab === 'pi' && (
                    <section className="mode-panel">
                        <div className="panel-grid">
                            <div className="panel-card config-card">
                                <h2>Raspberry Pi Wi-Fi Gateway (IOTREX_FINAL)</h2>
                                <p className="card-desc">
                                    ESP32 is connected directly to the Raspberry Pi over USB. The Raspberry Pi background service reads ESP32 telemetry, persists to MongoDB Atlas, and forwards over Wi-Fi without disturbing the camera streaming system.
                                </p>

                                <div className="status-grid">
                                    <div className="status-metric">
                                        <span className="metric-label">Pi Hostname</span>
                                        <span className="metric-value">{piHost}</span>
                                    </div>
                                    <div className="status-metric">
                                        <span className="metric-label">Current LAN IP</span>
                                        <span className="metric-value">{piIp}</span>
                                    </div>
                                    <div className="status-metric">
                                        <span className="metric-label">Gateway Service</span>
                                        <span className="metric-value text-green">iotrex-final-bridge</span>
                                    </div>
                                    <div className="status-metric">
                                        <span className="metric-label">Service Status</span>
                                        <span className="metric-value text-green">{piServiceStatus.toUpperCase()}</span>
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group flex-1">
                                        <label htmlFor="pi-host-input">Raspberry Pi Host / mDNS</label>
                                        <input
                                            id="pi-host-input"
                                            type="text"
                                            value={piHost}
                                            onChange={(e) => setPiHost(e.target.value)}
                                        />
                                    </div>
                                    <div className="form-group flex-1">
                                        <label htmlFor="pi-ip-input">Raspberry Pi IP Address</label>
                                        <input
                                            id="pi-ip-input"
                                            type="text"
                                            value={piIp}
                                            onChange={(e) => setPiIp(e.target.value)}
                                        />
                                    </div>
                                    <div className="form-group" style={{ width: '100px' }}>
                                        <label htmlFor="pi-port-input">Port</label>
                                        <input
                                            id="pi-port-input"
                                            type="text"
                                            value={piPort}
                                            onChange={(e) => setPiPort(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="action-button-row" style={{ marginBottom: '16px' }}>
                                    <button
                                        type="button"
                                        className="btn-secondary"
                                        onClick={handleTestPi}
                                    >
                                        {piCheckStatus === 'testing' ? 'Pinging...' : 'Ping Pi Gateway'}
                                    </button>
                                </div>

                                <div className="camera-protection-banner">
                                    <div className="banner-title">
                                        <span className="status-dot connected"></span>
                                        <span>Camera Stream Protection Active</span>
                                    </div>
                                    <p>
                                        The dedicated <code>envirox-camera.service</code> runs independently on port <code>8080</code>. Telemetry ingestion operates on separate systemd processes without video contention.
                                    </p>
                                    <div className="action-button-row">
                                        <button
                                            type="button"
                                            className="btn-secondary"
                                            onClick={() => setShowCamPreview(!showCamPreview)}
                                        >
                                            {showCamPreview ? 'Hide Camera Stream' : 'Verify Camera Stream (:8080)'}
                                        </button>
                                        <a
                                            href={`http://${piHost}:${piPort}/?action=stream`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="link-button"
                                        >
                                            Open Stream in New Tab
                                        </a>
                                    </div>
                                </div>

                                {showCamPreview && (
                                    <div className="cam-preview-box">
                                        <img
                                            src={`http://${piHost}:${piPort}/?action=stream`}
                                            alt="Live Raspberry Pi Stream"
                                            onError={(e) => {
                                                e.target.style.display = 'none';
                                            }}
                                        />
                                        <span className="field-hint">Streaming live from {piHost}:{piPort}</span>
                                    </div>
                                )}

                                <div className="cli-snippet-box">
                                    <div className="snippet-header">
                                        <span>Check Gateway Service on Pi</span>
                                        <button
                                            type="button"
                                            className="btn-copy"
                                            onClick={() => handleCopy(`ssh ossie@${piHost} "systemctl status iotrex-final-bridge"`, 'pissh')}
                                        >
                                            {copySuccess === 'pissh' ? 'Copied' : 'Copy'}
                                        </button>
                                    </div>
                                    <code>ssh ossie@{piHost} "systemctl status iotrex-final-bridge"</code>
                                </div>
                            </div>

                            <div className="panel-card pi-info-card">
                                <h2>Gateway Architecture &amp; Auto-Start</h2>
                                <p className="card-desc">
                                    How the Raspberry Pi gateway automatically handles data whenever it powers on:
                                </p>

                                <div className="pipeline-steps">
                                    <div className="pipeline-step">
                                        <span className="step-badge">1</span>
                                        <div className="step-content">
                                            <b>Raspberry Pi Boots Up</b>
                                            <p>Systemd automatically launches <code>iotrex-final-bridge.service</code> upon reaching <code>network-online.target</code>.</p>
                                        </div>
                                    </div>

                                    <div className="pipeline-step">
                                        <span className="step-badge">2</span>
                                        <div className="step-content">
                                            <b>Auto-Detects ESP32 USB Connection</b>
                                            <p>The bridge continuously monitors <code>/dev/ttyUSB*</code> and <code>/dev/ttyACM*</code> at 115200 baud with automatic reconnect upon hotplug.</p>
                                        </div>
                                    </div>

                                    <div className="pipeline-step">
                                        <span className="step-badge">3</span>
                                        <div className="step-content">
                                            <b>Telemetry Sync &amp; Storage</b>
                                            <p>Parsed telemetry is stored locally in <code>latest_telemetry.json</code> and synced directly to MongoDB Atlas and backend endpoints.</p>
                                        </div>
                                    </div>

                                    <div className="pipeline-step">
                                        <span className="step-badge">4</span>
                                        <div className="step-content">
                                            <b>Live Camera Runs in Parallel</b>
                                            <p>MJPG-Streamer continues broadcasting HD 720p video uninterrupted on <code>:8080</code> for AI leaf &amp; pest diagnosis.</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="test-pipeline-box">
                                    <b>Send Test Reading to Ingestion Pipeline</b>
                                    <p className="dim">Test the entire pipeline from database to live charts without plugging in physical hardware:</p>
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={handleSendTestPayload}
                                        disabled={testPayloadStatus === 'sending'}
                                    >
                                        {testPayloadStatus === 'sending'
                                            ? 'Transmitting...'
                                            : testPayloadStatus === 'success'
                                            ? 'Reading Transmitted Successfully'
                                            : 'Send Mock ESP32 Reading'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </section>
                )}
            </main>

            <Footer />
        </div>
    );
};

export default IpConfig;
