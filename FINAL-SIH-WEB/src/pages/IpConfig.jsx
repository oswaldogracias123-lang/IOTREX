import { useState, useEffect } from 'react';
import Header from '../components/Header';
import Nav from '../components/Nav';
import Footer from '../components/Footer';
import './IpConfig.css';

const IpConfig = () => {
    // Backend Auto-Detected Mode State
    const [systemMode, setSystemMode] = useState(null);

    // Raspberry Pi Wi-Fi State
    const [wifiStatus, setWifiStatus] = useState({
        is_connected: true,
        ssid: 'ossie',
        ip: '10.191.167.194',
        signal: 75,
        security: 'WPA2',
        available_networks: []
    });
    const [loadingWifi, setLoadingWifi] = useState(true);

    // Wi-Fi Configuration Inputs
    const [newSsid, setNewSsid] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [connectFeedback, setConnectFeedback] = useState(null); // { type: 'success'|'error', message: '' }

    // Camera Stream Verification State
    const [showCamPreview, setShowCamPreview] = useState(false);

    // Pipeline Test State
    const [testStatus, setTestStatus] = useState('');

    // SP621E Bluetooth LED Controller State
    const [ledBusy, setLedBusy] = useState(false);
    const [ledColor, setLedColor] = useState('#ff00b4');
    const [ledBrightness, setLedBrightness] = useState(255);
    const [ledAddress, setLedAddress] = useState('');
    const [ledFeedback, setLedFeedback] = useState(null);

    // Fetch initial status from backend on mount
    useEffect(() => {
        let isMounted = true;

        const loadData = async () => {
            try {
                const resMode = await fetch('/api/system/mode');
                if (resMode.ok && isMounted) {
                    const data = await resMode.json();
                    setSystemMode(data);
                }
            } catch {
                // Ignore transient network errors
            }

            try {
                const resWifi = await fetch('/api/pi/wifi/status');
                if (resWifi.ok && isMounted) {
                    const data = await resWifi.json();
                    setWifiStatus(data);
                    setNewSsid(prev => prev || data.ssid || '');
                    setLoadingWifi(false);
                }
            } catch {
                // Ignore transient network errors
            }
        };

        loadData();

        const timer = setInterval(loadData, 15000);
        return () => {
            isMounted = false;
            clearInterval(timer);
        };
    }, []);

    const refreshStatus = async () => {
        setLoadingWifi(true);
        try {
            const resWifi = await fetch('/api/pi/wifi/status');
            if (resWifi.ok) {
                const data = await resWifi.json();
                setWifiStatus(data);
            }
        } catch {
            // Ignore transient errors
        } finally {
            setLoadingWifi(false);
        }

        try {
            const resMode = await fetch('/api/system/mode');
            if (resMode.ok) {
                const data = await resMode.json();
                setSystemMode(data);
            }
        } catch {
            // Ignore transient errors
        }
    };

    // Handle Changing Raspberry Pi Wi-Fi from Website
    const handleApplyPiWifi = async (e) => {
        e.preventDefault();
        if (!newSsid.trim()) {
            setConnectFeedback({ type: 'error', message: 'Please enter or select a Wi-Fi SSID network name.' });
            return;
        }

        setIsConnecting(true);
        setConnectFeedback(null);

        try {
            const res = await fetch('/api/pi/wifi/connect', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ssid: newSsid.trim(),
                    password: newPassword
                })
            });

            const result = await res.json();
            if (res.ok && result.success) {
                setConnectFeedback({
                    type: 'success',
                    message: `Success: Raspberry Pi connected to "${newSsid}". IP: ${result.ip || wifiStatus.ip}`
                });
                setNewPassword('');
                // Refresh Wi-Fi status after switch
                setTimeout(() => {
                    refreshStatus();
                }, 3000);
            } else {
                setConnectFeedback({
                    type: 'error',
                    message: result.message || 'Failed to connect. Please check the Wi-Fi password and try again.'
                });
            }
        } catch (err) {
            setConnectFeedback({
                type: 'error',
                message: `Connection error: ${err.message}. Ensure the Pi is powered on.`
            });
        } finally {
            setIsConnecting(false);
        }
    };

    // Test Ingestion Pipeline with mock ESP32 reading
    const handleSendTestReading = async () => {
        setTestStatus('sending');
        try {
            const mockData = {
                device: 'IOTREX-ESP32-TEST',
                device_id: 1,
                timestamp: new Date().toISOString(),
                temperature: 27.2,
                humidity: 62.5,
                soil_moisture: 54.0,
                ph: 6.8,
                tds: 310.0,
                turbidity: 4.0,
                rain: 0,
                mq2: 95.0,
                lux: 480.0,
                pump: false,
                light_active: false,
                status: 'ONLINE'
            };

            const res = await fetch('/data', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(mockData)
            });

            if (res.ok) {
                setTestStatus('success');
            } else {
                setTestStatus('error');
            }
        } catch {
            setTestStatus('error');
        }
        setTimeout(() => setTestStatus(''), 4000);
    };

    // Scan for SP621E Bluetooth LED controller via Cloud MongoDB Atlas
    const handleScanLed = async () => {
        setLedBusy(true);
        setLedFeedback(null);
        try {
            const res = await fetch('/api/pi/led/scan');
            const data = await res.json();
            if (res.ok && data.success) {
                setLedFeedback({
                    type: 'success',
                    message: data.message || 'BLE scan queued via MongoDB Atlas. Checking results...'
                });
                // Poll MongoDB status after 7s to pick up discovered MAC address
                setTimeout(async () => {
                    try {
                        const stRes = await fetch('/api/pi/led/status');
                        const stData = await stRes.json();
                        if (stData?.state?.address) {
                            setLedAddress(stData.state.address);
                            setLedFeedback({
                                type: 'success',
                                message: `Found SP621E via Cloud Sync: ${stData.state.address}`
                            });
                        }
                    } catch {
                        // Ignore transient error
                    }
                }, 7000);
            } else {
                setLedFeedback({
                    type: 'error',
                    message: data.message || data.error || 'Could not queue BLE scan.'
                });
            }
        } catch (err) {
            setLedFeedback({ type: 'error', message: `BLE scan error: ${err.message}` });
        } finally {
            setLedBusy(false);
        }
    };

    // Send BLE control payload to SP621E via Cloud MongoDB Atlas (works from ANY Wi-Fi)
    const handleLedCommand = async (payload) => {
        setLedBusy(true);
        setLedFeedback(null);
        try {
            const body = { ...payload };
            if (ledAddress.trim()) body.address = ledAddress.trim();
            const res = await fetch('/api/pi/led/control', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setLedFeedback({
                    type: 'success',
                    message: data.message || 'Command queued via Cloud MongoDB — Pi will apply in ~2s.'
                });
            } else {
                setLedFeedback({
                    type: 'error',
                    message: data.message || data.error || 'SP621E command failed.'
                });
            }
        } catch (err) {
            setLedFeedback({ type: 'error', message: `BLE control error: ${err.message}` });
        } finally {
            setLedBusy(false);
        }
    };

    const hexToRgbArray = (hex) => {
        const clean = hex.replace('#', '');
        return [
            parseInt(clean.slice(0, 2), 16),
            parseInt(clean.slice(2, 4), 16),
            parseInt(clean.slice(4, 6), 16)
        ];
    };

    const activeModeId = systemMode?.activeMode || 'MODE_3_RASPBERRY_PI_WIFI';

    return (
        <div className="ipconfig-page">
            <Header />
            <Nav />

            <div className="ipconfig-wrapper">
                {/* Header */}
                <header className="ipconfig-hero">
                    <div className="badge-row">
                        <span className="badge-item route-badge">HIDDEN ROUTE: /ipconfig</span>
                        <span className="badge-item host-badge">TARGET: RASPBERRY PI (OSSIE.LOCAL)</span>
                        <span className="badge-item status-badge">SYSTEM ONLINE</span>
                    </div>
                    <h1>Raspberry Pi &amp; ESP32 Hardware Network Configuration</h1>
                    <p className="ipconfig-lead">
                        Manage Raspberry Pi Wi-Fi credentials directly from the web interface, monitor edge gateway connectivity, and view the active operational mode automatically resolved by backend routing.
                    </p>
                </header>

                {/* 3 Operational Modes (Evaluated via Backend If-Else) */}
                <section className="modes-overview-card">
                    <div className="modes-header">
                        <h2>3 Operational Modes (Backend Auto-Resolved)</h2>
                        <span className="active-pill">
                            ACTIVE: {systemMode?.modeName || 'Raspberry Pi Wi-Fi Gateway'}
                        </span>
                    </div>

                    <div className="modes-grid">
                        {/* Mode 1 */}
                        <div className={`mode-box ${activeModeId === 'MODE_1_USB_SERIAL' ? 'active' : ''}`}>
                            <div className="mode-tag">MODE 1</div>
                            <h3>USB Serial Monitor</h3>
                            <p>Direct USB serial bridge between ESP32 and workstation or Pi on 115200 baud.</p>
                            <span className="mode-status-text">
                                {activeModeId === 'MODE_1_USB_SERIAL' ? 'ACTIVE & STREAMING' : 'STANDBY'}
                            </span>
                        </div>

                        {/* Mode 2 */}
                        <div className={`mode-box ${activeModeId === 'MODE_2_DIRECT_WIFI' ? 'active' : ''}`}>
                            <div className="mode-tag">MODE 2</div>
                            <h3>Direct ESP32 Wi-Fi</h3>
                            <p>ESP32 connects directly to Wi-Fi station and posts JSON telemetry straight to cloud API.</p>
                            <span className="mode-status-text">
                                {activeModeId === 'MODE_2_DIRECT_WIFI' ? 'ACTIVE & STREAMING' : 'STANDBY'}
                            </span>
                        </div>

                        {/* Mode 3 */}
                        <div className={`mode-box ${activeModeId === 'MODE_3_RASPBERRY_PI_WIFI' ? 'active' : ''}`}>
                            <div className="mode-tag">MODE 3</div>
                            <h3>Raspberry Pi Wi-Fi Gateway</h3>
                            <p>ESP32 connected to Raspberry Pi USB; Pi persists to MongoDB Atlas &amp; syncs over Wi-Fi.</p>
                            <span className="mode-status-text">
                                {activeModeId === 'MODE_3_RASPBERRY_PI_WIFI' ? 'ACTIVE & STREAMING' : 'STANDBY'}
                            </span>
                        </div>
                    </div>

                    <div className="backend-logic-note">
                        <b>Backend Evaluation:</b> {systemMode?.modeDetails || 'Auto-monitoring serial ports (/dev/ttyUSB*), Wi-Fi station connectivity, and Raspberry Pi gateway link in real time.'}
                    </div>
                </section>

                {/* Main 2-Column Hardware Configuration Grid */}
                <div className="config-columns">

                    {/* Column 1: Change Raspberry Pi Wi-Fi */}
                    <section className="config-card">
                        <div className="card-top">
                            <h2>Change Raspberry Pi Wi-Fi &amp; Password</h2>
                            <button
                                type="button"
                                className="btn-refresh"
                                onClick={refreshStatus}
                                disabled={loadingWifi}
                            >
                                {loadingWifi ? 'Scanning...' : 'Refresh Status'}
                            </button>
                        </div>
                        <p className="card-desc">
                            Update the Wi-Fi credentials of your Raspberry Pi directly from this browser window without needing an SSH terminal.
                        </p>

                        {/* Current Wi-Fi Status Bar */}
                        <div className="current-wifi-banner">
                            <div className="status-indicator-dot"></div>
                            <div className="wifi-info-item">
                                <span className="label">Connected SSID</span>
                                <span className="value">{wifiStatus.ssid || 'Disconnected'}</span>
                            </div>
                            <div className="wifi-info-item">
                                <span className="label">Raspberry Pi IP</span>
                                <span className="value">{wifiStatus.ip || '10.191.167.194'}</span>
                            </div>
                            <div className="wifi-info-item">
                                <span className="label">Signal</span>
                                <span className="value">{wifiStatus.signal || 75}%</span>
                            </div>
                        </div>

                        {/* Feedback Banner */}
                        {connectFeedback && (
                            <div className={`feedback-alert ${connectFeedback.type}`}>
                                {connectFeedback.message}
                            </div>
                        )}

                        {/* Change Wi-Fi Form */}
                        <form onSubmit={handleApplyPiWifi} className="wifi-form">
                            <div className="form-field">
                                <label htmlFor="new-ssid-input">Wi-Fi Network Name (SSID)</label>
                                <div className="input-group">
                                    <input
                                        id="new-ssid-input"
                                        type="text"
                                        value={newSsid}
                                        onChange={(e) => setNewSsid(e.target.value)}
                                        placeholder="Enter or select Wi-Fi SSID"
                                        disabled={isConnecting}
                                        required
                                    />
                                    {wifiStatus.available_networks && wifiStatus.available_networks.length > 0 && (
                                        <select
                                            aria-label="Available Wi-Fi Networks"
                                            onChange={(e) => setNewSsid(e.target.value)}
                                            defaultValue=""
                                            disabled={isConnecting}
                                        >
                                            <option value="" disabled>Nearby SSIDs</option>
                                            {wifiStatus.available_networks.map((net, i) => (
                                                <option key={i} value={net.ssid}>
                                                    {net.ssid} ({net.signal}%)
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                </div>
                            </div>

                            <div className="form-field">
                                <label htmlFor="new-password-input">Wi-Fi Password</label>
                                <div className="input-group">
                                    <input
                                        id="new-password-input"
                                        type={showPassword ? 'text' : 'password'}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="Enter WPA2 / WPA3 Password"
                                        disabled={isConnecting}
                                    />
                                    <button
                                        type="button"
                                        className="btn-toggle-pw"
                                        onClick={() => setShowPassword(!showPassword)}
                                    >
                                        {showPassword ? 'Hide' : 'Show'}
                                    </button>
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="btn-primary-action"
                                disabled={isConnecting}
                            >
                                {isConnecting ? 'Connecting Raspberry Pi to Wi-Fi...' : 'Apply & Connect Raspberry Pi Wi-Fi'}
                            </button>
                            <span className="form-help-text">
                                The Raspberry Pi will execute NetworkManager nmcli to connect to the selected network and renew its IP lease.
                            </span>
                        </form>
                    </section>

                    {/* Column 2: Edge Gateway & Diagnostics */}
                    <section className="config-card">
                        <div className="card-top">
                            <h2>IOTREX_FINAL Gateway Services</h2>
                            <span className="service-tag active">ACTIVE &amp; AUTO-START</span>
                        </div>
                        <p className="card-desc">
                            Background services running on the Raspberry Pi that auto-start on boot and synchronize data without interfering with the camera stream.
                        </p>

                        <div className="service-list">
                            <div className="service-row">
                                <div className="service-info">
                                    <b>iotrex-final-bridge.service</b>
                                    <p>ESP32 USB serial reader, MongoDB Atlas direct sync &amp; Wi-Fi configuration API (:8091).</p>
                                </div>
                                <span className="status-label green">ACTIVE</span>
                            </div>

                            <div className="service-row">
                                <div className="service-info">
                                    <b>envirox-camera.service</b>
                                    <p>MJPG-Streamer HD camera server streaming continuously on port 8080.</p>
                                </div>
                                <span className="status-label green">ACTIVE</span>
                            </div>
                        </div>

                        {/* Live Camera Stream Verification */}
                        <div className="camera-box">
                            <div className="camera-box-header">
                                <b>Camera Stream Verification (:8080)</b>
                                <button
                                    type="button"
                                    className="btn-link"
                                    onClick={() => setShowCamPreview(!showCamPreview)}
                                >
                                    {showCamPreview ? 'Hide Feed' : 'Preview Live Stream'}
                                </button>
                            </div>
                            {showCamPreview && (
                                <div className="live-feed-viewport">
                                    <img
                                        src={`http://${wifiStatus.ip || 'ossie.local'}:8080/?action=stream`}
                                        alt="Raspberry Pi Camera Stream"
                                        onError={(e) => { e.target.style.display = 'none'; }}
                                    />
                                    <span className="feed-caption">
                                        Broadcasting from http://{wifiStatus.ip || 'ossie.local'}:8080/?action=stream
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Test Sensor Telemetry Pipeline */}
                        <div className="test-pipeline-box">
                            <b>Test End-to-End Telemetry Ingestion</b>
                            <p>Send a simulated ESP32 reading to the backend pipeline to test chart updates and database sync:</p>
                            <button
                                type="button"
                                className="btn-secondary-action"
                                onClick={handleSendTestReading}
                                disabled={testStatus === 'sending'}
                            >
                                {testStatus === 'sending'
                                    ? 'Transmitting Reading...'
                                    : testStatus === 'success'
                                    ? 'Reading Ingested Successfully'
                                    : 'Send Test ESP32 Reading to /data'}
                            </button>
                        </div>
                    </section>

                </div>

                {/* SP621E Bluetooth LED Grow Light Controller (Raspberry Pi BLE) */}
                <section className="config-card" style={{ marginTop: '30px' }}>
                    <div className="card-top">
                        <h2>SP621E Bluetooth Grow Light Control (Raspberry Pi BLE)</h2>
                        <button
                            type="button"
                            className="btn-refresh"
                            onClick={handleScanLed}
                            disabled={ledBusy}
                        >
                            {ledBusy ? 'Working...' : 'Scan BLE for SP621E'}
                        </button>
                    </div>
                    <p className="card-desc">
                        Controls your SP621E Mini Bluetooth LED Controller directly from the Raspberry Pi over BLE (no rewiring). Close the BanlanX phone app before connecting.
                    </p>

                    {ledFeedback && (
                        <div className={`feedback-alert ${ledFeedback.type}`}>
                            {ledFeedback.message}
                        </div>
                    )}

                    <div className="wifi-form">
                        <div className="form-field">
                            <label htmlFor="sp621e-address-input">SP621E BLE Address (Auto-Detected on Scan)</label>
                            <input
                                id="sp621e-address-input"
                                type="text"
                                value={ledAddress}
                                onChange={(e) => setLedAddress(e.target.value)}
                                placeholder="Leave blank for auto-scan or enter MAC e.g. AA:BB:CC:DD:EE:FF"
                                disabled={ledBusy}
                                style={{ padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 0 }}
                            />
                        </div>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                            <button
                                type="button"
                                className="btn-primary-action"
                                disabled={ledBusy}
                                onClick={() => handleLedCommand({ power: true })}
                            >
                                Power ON
                            </button>
                            <button
                                type="button"
                                className="btn-secondary-action"
                                disabled={ledBusy}
                                onClick={() => handleLedCommand({ power: false })}
                            >
                                Power OFF
                            </button>
                            <button
                                type="button"
                                className="btn-refresh"
                                disabled={ledBusy}
                                onClick={() => handleLedCommand({ preset: 'grow' })}
                            >
                                Grow Spectrum (Purple)
                            </button>
                            <button
                                type="button"
                                className="btn-refresh"
                                disabled={ledBusy}
                                onClick={() => handleLedCommand({ preset: 'veg' })}
                            >
                                Veg Spectrum (Blue)
                            </button>
                            <button
                                type="button"
                                className="btn-refresh"
                                disabled={ledBusy}
                                onClick={() => handleLedCommand({ preset: 'bloom' })}
                            >
                                Bloom Spectrum (Red)
                            </button>
                            <button
                                type="button"
                                className="btn-refresh"
                                disabled={ledBusy}
                                onClick={() => handleLedCommand({ preset: 'white' })}
                            >
                                Daylight White
                            </button>
                        </div>

                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px', marginTop: '6px' }}>
                            <label htmlFor="led-color-picker" style={{ fontSize: '13px', fontWeight: 700 }}>
                                Custom Color:
                            </label>
                            <input
                                id="led-color-picker"
                                type="color"
                                value={ledColor}
                                onChange={(e) => setLedColor(e.target.value)}
                                style={{ width: '48px', height: '36px', border: '1px solid #cbd5e1', padding: '2px', cursor: 'pointer' }}
                            />
                            <label htmlFor="led-brightness-slider" style={{ fontSize: '13px', fontWeight: 700 }}>
                                Brightness ({Math.round((ledBrightness / 255) * 100)}%):
                            </label>
                            <input
                                id="led-brightness-slider"
                                type="range"
                                min="10"
                                max="255"
                                value={ledBrightness}
                                onChange={(e) => setLedBrightness(Number(e.target.value))}
                            />
                            <button
                                type="button"
                                className="btn-primary-action"
                                disabled={ledBusy}
                                onClick={() =>
                                    handleLedCommand({
                                        power: true,
                                        rgb: hexToRgbArray(ledColor),
                                        brightness: ledBrightness
                                    })
                                }
                            >
                                Apply Color &amp; Brightness
                            </button>
                        </div>
                    </div>
                </section>
            </div>

            <Footer />
        </div>
    );
};

export default IpConfig;
