import { useState, useEffect, useRef } from 'react';
import Header from '../components/Header';
import Nav from '../components/Nav';
import Footer from '../components/Footer';
import { fetchCalibrationConfig, saveCalibrationConfig, fetchLatestSensorData } from '../api/dataService';
import './IpConfig.css';

const IpConfig = () => {
    // Backend Auto-Detected Mode State
    const [systemMode, setSystemMode] = useState(null);

    // Raspberry Pi Wi-Fi State
    const [wifiStatus, setWifiStatus] = useState({
        is_connected: false,
        ssid: '',
        ip: '',
        signal: 0,
        security: '',
        available_networks: []
    });
    const [loadingWifi, setLoadingWifi] = useState(true);
    const [scanningWifi, setScanningWifi] = useState(false);
    const passwordInputRef = useRef(null);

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

    // SP621E Grow Light State (ON / OFF / AUTO + Blue only on /ipconfig)
    const [ledBusy, setLedBusy] = useState(false);
    const [ledMode, setLedMode] = useState('AUTO');
    const [ledFeedback, setLedFeedback] = useState(null);

    // Free Android Push Alerts (ntfy.sh) State
    const [ntfyTopic, setNtfyTopic] = useState('iotrex-farm-alerts');
    const [ntfyBusy, setNtfyBusy] = useState(false);
    const [ntfyFeedback, setNtfyFeedback] = useState(null);

    // Automated 2-Point Sensor Calibration Wizard State
    const DEFAULT_CAL = { phOffset: 0, phSlope: 1, soilDryRaw: 4095, soilWetRaw: 1400, tdsFactor: 1, luxMultiplier: 1 };
    const [calConfig, setCalConfig] = useState(DEFAULT_CAL);
    const [liveSensors, setLiveSensors] = useState(null);
    const [calBusy, setCalBusy] = useState(false);
    const [calFeedback, setCalFeedback] = useState(null);

    useEffect(() => {
        let mounted = true;
        const loadCalibration = async () => {
            const [cfg, latest] = await Promise.all([
                fetchCalibrationConfig(),
                fetchLatestSensorData().catch(() => null)
            ]);
            if (!mounted) return;
            if (cfg) setCalConfig({ ...DEFAULT_CAL, ...cfg });
            if (latest) setLiveSensors(latest);
        };
        loadCalibration();
        const t = setInterval(async () => {
            const latest = await fetchLatestSensorData().catch(() => null);
            if (mounted && latest) setLiveSensors(latest);
        }, 5000);
        return () => {
            mounted = false;
            clearInterval(t);
        };
    }, []);

    const persistCalibration = async (nextConfig, successMsg) => {
        setCalBusy(true);
        setCalFeedback(null);
        try {
            const saved = await saveCalibrationConfig(nextConfig);
            setCalConfig({ ...DEFAULT_CAL, ...saved });
            setCalFeedback({ type: 'success', message: successMsg || 'Calibration saved & synced to Raspberry Pi bridge.' });
        } catch (err) {
            setCalFeedback({ type: 'error', message: err.message || 'Could not save calibration.' });
        } finally {
            setCalBusy(false);
        }
    };

    const handleCalibratePh7 = () => {
        const currentPh = Number(liveSensors?.node2?.ph ?? liveSensors?.ph);
        if (!Number.isFinite(currentPh) || currentPh <= 0) {
            setCalFeedback({ type: 'error', message: 'Live pH reading unavailable. Dip probe in pH 7.0 buffer and wait for telemetry.' });
            return;
        }
        const rawPh = currentPh - Number(calConfig.phOffset || 0);
        const newOffset = Number((7.0 - rawPh).toFixed(3));
        persistCalibration({ ...calConfig, phOffset: newOffset }, `pH 7.0 zero-point calibrated (offset ${newOffset >= 0 ? '+' : ''}${newOffset}).`);
    };

    const handleCalibratePh4 = () => {
        const currentPh = Number(liveSensors?.node2?.ph ?? liveSensors?.ph);
        if (!Number.isFinite(currentPh) || currentPh <= 0) {
            setCalFeedback({ type: 'error', message: 'Live pH reading unavailable. Dip probe in pH 4.0 buffer first.' });
            return;
        }
        const deltaMeasured = Math.abs(7.0 - currentPh);
        if (deltaMeasured < 0.5) {
            setCalFeedback({ type: 'error', message: 'Probe still reads near pH 7.0. Rinse and dip into pH 4.0 buffer first.' });
            return;
        }
        const newSlope = Number(Math.min(1.5, Math.max(0.5, 3.0 / deltaMeasured)).toFixed(3));
        persistCalibration({ ...calConfig, phSlope: newSlope }, `pH 4.0 slope calibrated (slope factor ${newSlope}x).`);
    };

    const handleCalibrateTds = () => {
        const currentTds = Number(liveSensors?.node2?.tds_ppm ?? liveSensors?.tds_ppm);
        if (!Number.isFinite(currentTds) || currentTds <= 10) {
            setCalFeedback({ type: 'error', message: 'Live TDS reading too low. Place probe in 120 ppm reference solution.' });
            return;
        }
        const rawTds = currentTds / (Number(calConfig.tdsFactor) || 1);
        const newFactor = Number(Math.min(3.0, Math.max(0.2, 120 / rawTds)).toFixed(3));
        persistCalibration({ ...calConfig, tdsFactor: newFactor }, `TDS calibrated against 120 ppm standard (factor ${newFactor}x).`);
    };

    const handleResetCalibration = () => {
        persistCalibration(DEFAULT_CAL, 'All sensor calibration offsets reset to factory defaults.');
    };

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
                }
            } catch {
                // Ignore transient network errors
            } finally {
                if (isMounted) setLoadingWifi(false);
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

    // Active Live Wi-Fi Scanner on Raspberry Pi
    const handleScanPiWifi = async () => {
        setScanningWifi(true);
        setConnectFeedback(null);
        try {
            const res = await fetch('/api/pi/wifi/scan');
            const data = await res.json();
            if (res.ok && data.success) {
                setWifiStatus(data);
                const count = (data.available_networks || []).length;
                setConnectFeedback({
                    type: 'success',
                    message: `Scan complete: found ${count} Wi-Fi network${count === 1 ? '' : 's'}. Click any network below to enter its password.`
                });
            } else {
                setConnectFeedback({
                    type: 'error',
                    message: data.message || 'Could not scan Wi-Fi networks on Raspberry Pi.'
                });
            }
        } catch (err) {
            setConnectFeedback({ type: 'error', message: `Wi-Fi scan error: ${err.message}` });
        } finally {
            setScanningWifi(false);
        }
    };

    // Select a scanned Wi-Fi network and focus password field
    const handleSelectScannedWifi = (ssid) => {
        setNewSsid(ssid);
        setNewPassword('');
        setConnectFeedback(null);
        setTimeout(() => {
            if (passwordInputRef.current) {
                passwordInputRef.current.focus();
            }
        }, 50);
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

    // Send Grow Light ON / OFF / AUTO command (AUTO turns ON automatically if lux < 300)
    const handleGrowLightMode = async (action) => {
        setLedBusy(true);
        setLedFeedback(null);
        try {
            const res = await fetch('/api/pi/led/control', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setLedMode(action);
                setLedFeedback({
                    type: 'success',
                    message:
                        action === 'AUTO'
                            ? 'Grow Light set to AUTO (turns ON automatically when lux < 300).'
                            : `Grow Light turned ${action}.`
                });
            } else {
                setLedFeedback({
                    type: 'error',
                    message: data.message || data.error || 'Failed to update Grow Light.'
                });
            }
        } catch (err) {
            setLedFeedback({ type: 'error', message: `Control error: ${err.message}` });
        } finally {
            setLedBusy(false);
        }
    };

    const handleLedBlue = async () => {
        setLedBusy(true);
        setLedFeedback(null);
        try {
            const res = await fetch('/api/pi/led/control', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ preset: 'blue' })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setLedMode('ON');
                setLedFeedback({ type: 'success', message: 'Grow Light set to Blue.' });
            } else {
                setLedFeedback({ type: 'error', message: data.message || data.error || 'Failed to set Blue.' });
            }
        } catch (err) {
            setLedFeedback({ type: 'error', message: `Color error: ${err.message}` });
        } finally {
            setLedBusy(false);
        }
    };

    const handleSendNtfyTest = async () => {
        setNtfyBusy(true);
        setNtfyFeedback(null);
        try {
            const res = await fetch('/api/pi/ntfy/test', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    topic: ntfyTopic.trim() || 'iotrex-farm-alerts',
                    title: 'IOTREX Free Android Alert',
                    message: 'Live lock-screen alert from IOTREX — zero SMS cost, works on any Android phone!'
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setNtfyFeedback({
                    type: 'success',
                    message: `Alert delivered to ntfy.sh/${data.topic}! Open the free ntfy app on Android and subscribe to "${data.topic}".`
                });
            } else {
                setNtfyFeedback({ type: 'error', message: data.error || 'Failed to send ntfy alert.' });
            }
        } catch (err) {
            setNtfyFeedback({ type: 'error', message: `Alert error: ${err.message}` });
        } finally {
            setNtfyBusy(false);
        }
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
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <button
                                    type="button"
                                    className="btn-primary-action"
                                    style={{ padding: '6px 12px', fontSize: '12px' }}
                                    onClick={handleScanPiWifi}
                                    disabled={scanningWifi || isConnecting}
                                >
                                    {scanningWifi ? 'Scanning Wi-Fi...' : 'Scan Pi Wi-Fi'}
                                </button>
                                <button
                                    type="button"
                                    className="btn-refresh"
                                    onClick={refreshStatus}
                                    disabled={loadingWifi}
                                >
                                    {loadingWifi ? 'Refreshing...' : 'Refresh'}
                                </button>
                            </div>
                        </div>
                        <p className="card-desc">
                            Scan nearby Wi-Fi networks directly from your Raspberry Pi, click any network below, enter its password, and connect.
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
                                <span className="value">{wifiStatus.ip || 'Not available'}</span>
                            </div>
                            <div className="wifi-info-item">
                                <span className="label">Signal</span>
                                <span className="value">{wifiStatus.signal ?? 0}%</span>
                            </div>
                        </div>

                        {/* Clickable Scanned Wi-Fi Networks List */}
                        {wifiStatus.available_networks && wifiStatus.available_networks.length > 0 && (
                            <div style={{ marginBottom: '20px' }}>
                                <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '8px' }}>
                                    Scanned Wi-Fi Networks (Click to Select &amp; Enter Password)
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '190px', overflowY: 'auto', border: '1px solid #e2e8f0', padding: '6px', background: '#f8fafc' }}>
                                    {wifiStatus.available_networks.map((net, i) => {
                                        const isSelected = newSsid === net.ssid;
                                        const isCurrent = wifiStatus.ssid === net.ssid;
                                        return (
                                            <button
                                                key={`${net.ssid}-${i}`}
                                                type="button"
                                                onClick={() => handleSelectScannedWifi(net.ssid)}
                                                disabled={isConnecting}
                                                style={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    width: '100%',
                                                    textAlign: 'left',
                                                    padding: '10px 12px',
                                                    background: isSelected ? '#e6f4ea' : '#ffffff',
                                                    border: isSelected ? '2px solid #65b32e' : '1px solid #e2e8f0',
                                                    borderRadius: 0,
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                <span style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>
                                                    {net.ssid}
                                                    {isCurrent && (
                                                        <span style={{ marginLeft: '8px', fontSize: '11px', color: '#16a34a', fontWeight: 800 }}>
                                                            CONNECTED
                                                        </span>
                                                    )}
                                                </span>
                                                <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>
                                                    {net.signal}% · {net.security || 'WPA2'}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Feedback Banner */}
                        {connectFeedback && (
                            <div className={`feedback-alert ${connectFeedback.type}`}>
                                {connectFeedback.message}
                            </div>
                        )}

                        {/* Change Wi-Fi Form */}
                        <form onSubmit={handleApplyPiWifi} className="wifi-form">
                            <div className="form-field">
                                <label htmlFor="new-ssid-input">Selected Wi-Fi Network Name (SSID)</label>
                                <div className="input-group">
                                    <input
                                        id="new-ssid-input"
                                        type="text"
                                        value={newSsid}
                                        onChange={(e) => setNewSsid(e.target.value)}
                                        placeholder="Click a scanned Wi-Fi above or type SSID"
                                        disabled={isConnecting}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="form-field">
                                <label htmlFor="new-password-input">Wi-Fi Password</label>
                                <div className="input-group">
                                    <input
                                        ref={passwordInputRef}
                                        id="new-password-input"
                                        type={showPassword ? 'text' : 'password'}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder={newSsid ? `Enter password for ${newSsid}` : 'Enter WPA2 / WPA3 Password'}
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

                {/* Grow Light Control (ON / OFF / AUTO + Blue Only) */}
                <section className="config-card" style={{ marginTop: '30px' }}>
                    <div className="card-top">
                        <h2>Grow Light Control (ON / OFF / AUTO)</h2>
                        <span className="service-tag active">MODE: {ledMode}</span>
                    </div>
                    <p className="card-desc">
                        Controls your SP621E Grow Light via Raspberry Pi Bluetooth from any Wi-Fi or mobile network (0.2s sync). In AUTO mode, the light turns ON automatically when ambient lux drops below 300.
                    </p>

                    {ledFeedback && (
                        <div className={`feedback-alert ${ledFeedback.type}`}>
                            {ledFeedback.message}
                        </div>
                    )}

                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            className="btn-primary-action"
                            disabled={ledBusy}
                            onClick={() => handleGrowLightMode('ON')}
                            style={{ minWidth: '130px' }}
                        >
                            Turn ON
                        </button>
                        <button
                            type="button"
                            className="btn-secondary-action"
                            disabled={ledBusy}
                            onClick={() => handleGrowLightMode('OFF')}
                            style={{ minWidth: '130px' }}
                        >
                            Turn OFF
                        </button>
                        <button
                            type="button"
                            className="btn-refresh"
                            disabled={ledBusy}
                            onClick={() => handleGrowLightMode('AUTO')}
                            style={{ minWidth: '160px', padding: '12px 18px', fontWeight: 700 }}
                        >
                            AUTO (Low Lux &lt; 300)
                        </button>
                        <button
                            type="button"
                            disabled={ledBusy}
                            onClick={handleLedBlue}
                            style={{
                                background: '#1d4ed8',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: 0,
                                padding: '12px 20px',
                                fontSize: '14px',
                                fontWeight: 700,
                                minWidth: '130px',
                                cursor: 'pointer'
                            }}
                        >
                            Blue
                        </button>
                    </div>
                </section>

                {/* Automated 2-Point Sensor Calibration Wizard */}
                <section className="config-card" style={{ marginTop: '30px' }}>
                    <div className="card-top">
                        <h2>Automated 2-Point Sensor Calibration Wizard</h2>
                        <span className="service-tag active">LIVE HARDWARE SYNC</span>
                    </div>
                    <p className="card-desc">
                        Correct analog probe drift on your ESP32-S3 sensors without reflashing firmware. Saved offsets sync automatically to the Raspberry Pi bridge within 30 seconds.
                    </p>

                    {calFeedback && (
                        <div className={`feedback-alert ${calFeedback.type}`}>
                            {calFeedback.message}
                        </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', marginBottom: '16px', padding: '12px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div>
                            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700 }}>LIVE pH</div>
                            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
                                {liveSensors?.node2?.ph ?? liveSensors?.ph ?? '--'}
                            </div>
                        </div>
                        <div>
                            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700 }}>LIVE TDS</div>
                            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
                                {liveSensors?.node2?.tds_ppm ?? liveSensors?.tds_ppm ?? '--'} ppm
                            </div>
                        </div>
                        <div>
                            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700 }}>SOIL MOISTURE</div>
                            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
                                {liveSensors?.node2?.soil_moisture ?? liveSensors?.soil_moisture ?? '--'}%
                            </div>
                        </div>
                        <div>
                            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700 }}>LIGHT (LUX)</div>
                            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
                                {liveSensors?.node1?.lux ?? liveSensors?.lux ?? '--'}
                            </div>
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '18px' }}>
                        <button type="button" className="btn-primary-action" disabled={calBusy} onClick={handleCalibratePh7}>
                            1-Click Calibrate pH 7.0
                        </button>
                        <button type="button" className="btn-secondary-action" disabled={calBusy} onClick={handleCalibratePh4}>
                            2-Point Slope pH 4.0
                        </button>
                        <button type="button" className="btn-secondary-action" disabled={calBusy} onClick={handleCalibrateTds}>
                            Calibrate TDS (120 ppm)
                        </button>
                        <button type="button" className="btn-refresh" disabled={calBusy} onClick={handleResetCalibration}>
                            Reset Factory Defaults
                        </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                        <div className="form-field">
                            <label htmlFor="cal-ph-offset">pH Offset (-4 to +4)</label>
                            <input
                                id="cal-ph-offset"
                                type="number"
                                step="0.05"
                                value={calConfig.phOffset}
                                onChange={(e) => setCalConfig(prev => ({ ...prev, phOffset: Number(e.target.value) }))}
                            />
                        </div>
                        <div className="form-field">
                            <label htmlFor="cal-ph-slope">pH Slope (0.5 - 1.5)</label>
                            <input
                                id="cal-ph-slope"
                                type="number"
                                step="0.02"
                                value={calConfig.phSlope}
                                onChange={(e) => setCalConfig(prev => ({ ...prev, phSlope: Number(e.target.value) }))}
                            />
                        </div>
                        <div className="form-field">
                            <label htmlFor="cal-tds-factor">TDS Factor (0.2 - 3.0)</label>
                            <input
                                id="cal-tds-factor"
                                type="number"
                                step="0.05"
                                value={calConfig.tdsFactor}
                                onChange={(e) => setCalConfig(prev => ({ ...prev, tdsFactor: Number(e.target.value) }))}
                            />
                        </div>
                        <div className="form-field">
                            <label htmlFor="cal-lux-mult">Lux Multiplier (0.2 - 3.0)</label>
                            <input
                                id="cal-lux-mult"
                                type="number"
                                step="0.05"
                                value={calConfig.luxMultiplier}
                                onChange={(e) => setCalConfig(prev => ({ ...prev, luxMultiplier: Number(e.target.value) }))}
                            />
                        </div>
                        <div className="form-field">
                            <label htmlFor="cal-soil-dry">Soil Dry ADC (0%)</label>
                            <input
                                id="cal-soil-dry"
                                type="number"
                                step="10"
                                value={calConfig.soilDryRaw}
                                onChange={(e) => setCalConfig(prev => ({ ...prev, soilDryRaw: Number(e.target.value) }))}
                            />
                        </div>
                        <div className="form-field">
                            <label htmlFor="cal-soil-wet">Soil Wet ADC (100%)</label>
                            <input
                                id="cal-soil-wet"
                                type="number"
                                step="10"
                                value={calConfig.soilWetRaw}
                                onChange={(e) => setCalConfig(prev => ({ ...prev, soilWetRaw: Number(e.target.value) }))}
                            />
                        </div>
                    </div>

                    <button
                        type="button"
                        className="btn-primary-action"
                        disabled={calBusy}
                        onClick={() => persistCalibration(calConfig, 'Manual sensor calibration parameters saved to cloud & Pi.')}
                    >
                        {calBusy ? 'Saving...' : 'Save Calibration Offsets'}
                    </button>
                </section>

                {/* Free Farmer Alerts: Telegram (@IOTrex_bot) + ntfy.sh Android Lock-Screen Push */}
                <section className="config-card" style={{ marginTop: '30px' }}>
                    <div className="card-top">
                        <h2>Free Farmer Alerts (Telegram + Android ntfy.sh)</h2>
                        <span className="service-tag active">100% FREE · ZERO SMS COST</span>
                    </div>
                    <p className="card-desc">
                        Two-way farmer control in English, Hindi, and Marathi via <b>@IOTrex_bot</b> on Telegram, plus free Android lock-screen alerts via the <b>ntfy</b> app (no WhatsApp Business or SMS credits required).
                    </p>

                    {ntfyFeedback && (
                        <div className={`feedback-alert ${ntfyFeedback.type}`}>
                            {ntfyFeedback.message}
                        </div>
                    )}

                    <div className="wifi-form">
                        <div className="form-field">
                            <label htmlFor="ntfy-topic-input">Android ntfy.sh Topic Name</label>
                            <div className="input-group">
                                <input
                                    id="ntfy-topic-input"
                                    type="text"
                                    value={ntfyTopic}
                                    onChange={(e) => setNtfyTopic(e.target.value)}
                                    placeholder="iotrex-farm-alerts"
                                    disabled={ntfyBusy}
                                />
                                <button
                                    type="button"
                                    className="btn-primary-action"
                                    onClick={handleSendNtfyTest}
                                    disabled={ntfyBusy}
                                >
                                    {ntfyBusy ? 'Sending...' : 'Send Test Android Alert'}
                                </button>
                            </div>
                            <span className="form-help-text">
                                Install the free &quot;ntfy&quot; app from Play Store, tap +, and enter topic: <b>{ntfyTopic || 'iotrex-farm-alerts'}</b>
                            </span>
                        </div>

                        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                            <a
                                href="https://t.me/IOTrex_bot"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn-secondary-action"
                                style={{ textDecoration: 'none', display: 'inline-block' }}
                            >
                                Open @IOTrex_bot on Telegram
                            </a>
                            <a
                                href={`https://ntfy.sh/${encodeURIComponent(ntfyTopic || 'iotrex-farm-alerts')}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn-refresh"
                                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', padding: '10px 16px' }}
                            >
                                View Live ntfy.sh Feed
                            </a>
                        </div>
                    </div>
                </section>
            </div>

            <Footer />
        </div>
    );
};

export default IpConfig;
