import React, { useState, useEffect, useRef } from 'react';
import {
  Activity,
  Wifi,
  WifiOff,
  RefreshCw,
  Power,
  Sliders,
  Droplet,
  Sun,
  Flame,
  CloudRain,
  Thermometer,
  Cpu,
  Terminal,
  ShieldCheck,
  AlertTriangle,
  Radio,
  Send,
  Trash2
} from 'lucide-react';

export default function App() {
  const [dataSource, setDataSource] = useState('AUTO');
  const [connected, setConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  
  // Real-time sensor state
  const [telemetry, setTelemetry] = useState({
    water: { ph: null, ph_voltage: null, ph_status: 'UNKNOWN', tds_ppm: null, tds_voltage: null, turbidity_adc: 0, turbidity_status: 'UNKNOWN' },
    soil: { raw_adc: 0, moisture_percent: 0, status: 'UNKNOWN' },
    atmosphere: { temperature_c: null, humidity_percent: null, temperature_status: 'INVALID', dht_valid: false, mq2_raw: 0, mq2_status: 'UNKNOWN', rain_raw: 0, rain_status: 'UNKNOWN', light_lux: -1, light_valid: false },
    controls: { pump_mode: 'AUTO', pump_state: false, pump_safety: 'OK', light_mode: 'AUTO', light_state: false, light_cycle_active: false, light_cycle_completed: false },
    system: { ads_valid: false, wifi_connected: false, ip_address: '0.0.0.0', uptime_seconds: 0 }
  });

  // Historical trend (local, max 20 points)
  const [history, setHistory] = useState([]);

  // Live Serial Monitor State (automatically populated from USB/Wi-Fi Bridge)
  const [serialLogs, setSerialLogs] = useState([]);
  const [serialCmd, setSerialCmd] = useState('');
  const [logFilter, setLogFilter] = useState('ALL');
  const logContainerRef = useRef(null);

  const BRIDGE_BASE = `http://${window.location.hostname || 'localhost'}:5173`;

  const fetchLiveBridge = async () => {
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/hardware/live`, { method: 'GET' });
      if (res.ok) {
        const data = await res.json();
        handleIncomingTelemetry(data);
        setConnected(Boolean(data.connected));
        setDataSource(data.source || 'AUTO');
        setErrorMsg('');
        if (Array.isArray(data.serial_logs) && data.serial_logs.length > 0) {
          setSerialLogs(data.serial_logs);
        }
      }
    } catch (e) {
      setConnected(false);
      setErrorMsg('Waiting for hardware bridge on port 5173...');
    }
  };

  // Automatic 1-second live polling (USB Serial / Wi-Fi / Redis / MongoDB) — zero toggle required
  useEffect(() => {
    fetchLiveBridge();
    const pollInterval = setInterval(fetchLiveBridge, 1000);
    return () => clearInterval(pollInterval);
  }, []);

  const handleIncomingTelemetry = (data) => {
    if (!data || !data.water) return;
    setTelemetry(data);
    setLastUpdate(new Date().toLocaleTimeString());

    setHistory((prev) => {
      const next = [
        ...prev,
        {
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          temp: data.atmosphere?.temperature_c || 0,
          soil: data.soil?.moisture_percent || 0,
          humidity: data.atmosphere?.humidity_percent || 0,
          ph: data.water?.ph || 7.0
        }
      ];
      return next.slice(-20);
    });
  };

  const addLog = (level, text) => {
    const timestamp = new Date().toLocaleTimeString();
    setSerialLogs((prev) => [...prev.slice(-300), { id: Date.now() + Math.random(), timestamp, level, text }]);
  };

  const sendSerialCommand = async (cmd) => {
    const commandToSend = (cmd || serialCmd).trim();
    if (!commandToSend) return;

    addLog('CMD_OUT', `> ${commandToSend}`);
    try {
      const parts = commandToSend.toUpperCase().split(' ');
      if (parts[0] === 'PUMP') {
        if (parts[1] === 'AUTO') await sendControl('pump', 'AUTO');
        else if (parts[1] === 'MANUAL') await sendControl('pump', 'MANUAL');
        else if (parts[1] === 'ON') await sendControl('pump', null, true);
        else if (parts[1] === 'OFF') await sendControl('pump', null, false);
      } else if (parts[0] === 'LIGHT') {
        if (parts[1] === 'AUTO') await sendControl('light', 'AUTO');
        else if (parts[1] === 'MANUAL') await sendControl('light', 'MANUAL');
        else if (parts[1] === 'ON') await sendControl('light', null, true);
        else if (parts[1] === 'OFF') await sendControl('light', null, false);
      } else {
        await fetch(`${BRIDGE_BASE}/api/esp32/command`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ command: commandToSend })
        });
      }
      setSerialCmd('');
    } catch (e) {
      addLog('ERROR', `Command failed: ${e.message}`);
    }
  };

  const sendControl = async (target, mode = null, state = null) => {
    try {
      const payload = { target };
      if (mode !== null) payload.mode = mode;
      if (state !== null) payload.state = state;

      const res = await fetch(`${BRIDGE_BASE}/api/hardware/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const data = await res.json();
        handleIncomingTelemetry(data);
      }
    } catch (e) {
      setErrorMsg(`Control failed: ${e.message}`);
    }
  };

  const filteredLogs = serialLogs.filter((l) => {
    if (logFilter === 'ALL') return true;
    return l.level === logFilter;
  });

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 p-4 md:p-6">
      {/* Header */}
      <header className="max-w-7xl mx-auto mb-6 flex flex-col md:flex-row md:items-center md:justify-between bg-white p-5 rounded-2xl shadow-sm border border-slate-200 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500 text-white rounded-xl shadow-md">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
                ESP32-S3 Smart Farming Assistant
              </h1>
              <p className="text-sm font-medium text-slate-500">
                Native ESP-IDF Hardware Verification & Diagnostics Dashboard
              </p>
            </div>
          </div>
        </div>

        {/* Live Status Bar (Auto USB Serial + Wi-Fi + Redis/DB) */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-mono">
            <span className="font-semibold text-slate-500">Link:</span>
            <span className="font-bold text-emerald-700">{dataSource}</span>
            {telemetry.system?.ip_address && telemetry.system.ip_address !== '0.0.0.0' && (
              <span className="text-slate-500">({telemetry.system.ip_address})</span>
            )}
          </div>

          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
            connected
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-rose-50 text-rose-700 border-rose-200'
          }`}>
            {connected ? <Wifi className="w-4 h-4 text-emerald-600 animate-pulse" /> : <WifiOff className="w-4 h-4 text-rose-500" />}
            <span>{connected ? 'LIVE STREAMING' : 'WAITING FOR ESP32'}</span>
          </div>

          <button
            onClick={fetchLiveBridge}
            className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {/* Main Grid */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Columns: Sensors, Controls & History */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Controls Bar */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Pump Control Card */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Droplet className="w-5 h-5 text-sky-500" />
                  <h3 className="font-bold text-slate-800">Water Pump (GPIO 17)</h3>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  telemetry.controls.pump_state ? 'bg-sky-500 text-white animate-pulse' : 'bg-slate-100 text-slate-600'
                }`}>
                  {telemetry.controls.pump_state ? 'ACTIVE (LOW)' : 'IDLE (OFF)'}
                </span>
              </div>

              <div className="flex items-center justify-between mb-3 text-xs">
                <span className="text-slate-500">Mode:</span>
                <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                  <button
                    onClick={() => sendControl('pump', 'AUTO')}
                    className={`px-3 py-1 rounded-md font-semibold transition ${
                      telemetry.controls.pump_mode === 'AUTO' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    AUTO
                  </button>
                  <button
                    onClick={() => sendControl('pump', 'MANUAL')}
                    className={`px-3 py-1 rounded-md font-semibold transition ${
                      telemetry.controls.pump_mode === 'MANUAL' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    MANUAL
                  </button>
                </div>
              </div>

              {telemetry.controls.pump_mode === 'MANUAL' && (
                <div className="flex gap-2 mb-3">
                  <button
                    onClick={() => sendControl('pump', null, true)}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-1.5 rounded-lg text-xs transition"
                  >
                    Force ON
                  </button>
                  <button
                    onClick={() => sendControl('pump', null, false)}
                    className="flex-1 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold py-1.5 rounded-lg text-xs transition"
                  >
                    Force OFF
                  </button>
                </div>
              )}

              <div className="text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex items-center justify-between">
                <span className="text-slate-500">Safety Interlock:</span>
                <span className={`font-mono font-bold ${
                  telemetry.controls.pump_safety === 'OK' ? 'text-emerald-600' : 'text-rose-600'
                }`}>
                  {telemetry.controls.pump_safety}
                </span>
              </div>
            </div>

            {/* Light Control Card */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Sun className="w-5 h-5 text-amber-500" />
                  <h3 className="font-bold text-slate-800">Light Relay (GPIO 1)</h3>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  telemetry.controls.light_state ? 'bg-amber-500 text-white animate-pulse' : 'bg-slate-100 text-slate-600'
                }`}>
                  {telemetry.controls.light_state ? 'ACTIVE (LOW)' : 'IDLE (OFF)'}
                </span>
              </div>

              <div className="flex items-center justify-between mb-3 text-xs">
                <span className="text-slate-500">Mode:</span>
                <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                  <button
                    onClick={() => sendControl('light', 'AUTO')}
                    className={`px-3 py-1 rounded-md font-semibold transition ${
                      telemetry.controls.light_mode === 'AUTO' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    AUTO
                  </button>
                  <button
                    onClick={() => sendControl('light', 'MANUAL')}
                    className={`px-3 py-1 rounded-md font-semibold transition ${
                      telemetry.controls.light_mode === 'MANUAL' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    MANUAL
                  </button>
                </div>
              </div>

              {telemetry.controls.light_mode === 'MANUAL' && (
                <div className="flex gap-2 mb-3">
                  <button
                    onClick={() => sendControl('light', null, true)}
                    className="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-semibold py-1.5 rounded-lg text-xs transition"
                  >
                    Force ON
                  </button>
                  <button
                    onClick={() => sendControl('light', null, false)}
                    className="flex-1 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold py-1.5 rounded-lg text-xs transition"
                  >
                    Force OFF
                  </button>
                </div>
              )}

              <div className="text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex items-center justify-between">
                <span className="text-slate-500">Auto Cycle:</span>
                <span className="font-mono font-bold text-slate-700">
                  {telemetry.controls.light_cycle_active ? 'ACTIVE (0 lux ON)' : telemetry.controls.light_cycle_completed ? 'COMPLETE (Waiting 0 lux)' : 'ARMED'}
                </span>
              </div>
            </div>

          </div>

          {/* Sensor Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            
            {/* pH */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold text-slate-400">WATER pH</span>
              <div className="mt-1 text-2xl font-black text-slate-800">
                {telemetry.water.ph !== null ? telemetry.water.ph.toFixed(2) : '--'}
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="font-mono text-slate-500">{telemetry.water.ph_voltage?.toFixed(3)}V</span>
                <span className="font-bold text-sky-600">{telemetry.water.ph_status}</span>
              </div>
            </div>

            {/* TDS */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold text-slate-400">WATER TDS</span>
              <div className="mt-1 text-2xl font-black text-slate-800">
                {telemetry.water.tds_ppm !== null ? Math.round(telemetry.water.tds_ppm) : '--'}
                <span className="text-xs font-normal text-slate-500 ml-1">ppm</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="font-mono text-slate-500">{telemetry.water.tds_voltage?.toFixed(3)}V</span>
                <span className="font-bold text-indigo-600">ADS1115 A1</span>
              </div>
            </div>

            {/* Soil Moisture */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold text-slate-400">SOIL MOISTURE</span>
              <div className="mt-1 text-2xl font-black text-slate-800">
                {telemetry.soil?.moisture_percent != null ? `${Number(telemetry.soil.moisture_percent).toFixed(0)}%` : '--'}
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="font-mono text-slate-500">ADC {telemetry.soil.raw_adc}</span>
                <span className={`font-bold ${
                  telemetry.soil.status === 'DRY' ? 'text-amber-600' : 'text-emerald-600'
                }`}>{telemetry.soil.status}</span>
              </div>
            </div>


            {/* Temperature & Humidity */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold text-slate-400">TEMP & HUMIDITY</span>
              <div className="mt-1 text-2xl font-black text-slate-800">
                {telemetry.atmosphere.temperature_c !== null ? telemetry.atmosphere.temperature_c.toFixed(1) : '--'}°C
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Hum: {telemetry.atmosphere.humidity_percent?.toFixed(0)}%</span>
                <span className="font-bold text-amber-600">{telemetry.atmosphere.temperature_status}</span>
              </div>
            </div>

            {/* MQ-2 Gas */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold text-slate-400">MQ-2 GAS / SMOKE</span>
              <div className="mt-1 text-2xl font-black text-slate-800">
                {telemetry.atmosphere.mq2_raw}
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">GPIO 10</span>
                <span className="font-bold text-emerald-600">{telemetry.atmosphere.mq2_status}</span>
              </div>
            </div>

            {/* Rain */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold text-slate-400">RAIN SENSOR</span>
              <div className="mt-1 text-2xl font-black text-slate-800">
                {telemetry.atmosphere.rain_raw}
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">GPIO 45</span>
                <span className="font-bold text-sky-600">{telemetry.atmosphere.rain_status}</span>
              </div>
            </div>

            {/* BH1750 Lux */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold text-slate-400">BH1750 AMBIENT</span>
              <div className="mt-1 text-2xl font-black text-slate-800">
                {telemetry.atmosphere.light_lux >= 0 ? telemetry.atmosphere.light_lux.toFixed(0) : '--'}
                <span className="text-xs font-normal text-slate-500 ml-1">lux</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">I2C 0x23</span>
                <span className={`font-bold ${telemetry.atmosphere.light_valid ? 'text-emerald-600' : 'text-slate-400'}`}>
                  {telemetry.atmosphere.light_valid ? 'VALID' : 'OFFLINE'}
                </span>
              </div>
            </div>

          </div>

          {/* Local Historical Chart (SVG) */}
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
            <h3 className="font-bold text-slate-800 mb-3 text-sm flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              Real-time Sensor History (Local Rolling Telemetry)
            </h3>
            
            {history.length > 1 ? (
              <div className="h-40 w-full flex items-end gap-1.5 pt-4">
                {history.map((pt, idx) => (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative">
                    <div className="w-full flex items-end justify-center gap-0.5 h-32">
                      {/* Soil Bar */}
                      <div
                        style={{ height: `${Math.min(100, pt.soil)}%` }}
                        className="w-2 bg-emerald-500 rounded-t"
                        title={`Soil: ${pt.soil}%`}
                      />
                      {/* Humidity Bar */}
                      <div
                        style={{ height: `${Math.min(100, pt.humidity || 0)}%` }}
                        className="w-2 bg-sky-500 rounded-t"
                        title={`Humidity: ${pt.humidity || 0}%`}
                      />
                    </div>
                    <span className="text-[9px] text-slate-400 truncate w-full text-center">
                      {pt.time.split(':')[2]}s
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-32 flex items-center justify-center text-slate-400 text-xs italic">
                Awaiting continuous telemetry points from ESP32-S3...
              </div>
            )}
            <div className="flex gap-4 mt-2 text-[11px] text-slate-500 justify-center">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-emerald-500 rounded-sm"></span> Soil Moisture %</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-sky-500 rounded-sm"></span> Air Humidity %</span>
            </div>
          </div>

        </div>

        {/* Right Column: GPIO Pin Monitor & Serial Console */}
        <div className="space-y-6">

          {/* GPIO PIN MONITOR */}
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Cpu className="w-5 h-5 text-indigo-500" />
                <h3 className="font-bold text-slate-800 text-sm">ESP32-S3 Hardware Pinout</h3>
              </div>
              <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">3.3V SAFE</span>
            </div>

            <div className="overflow-x-auto text-xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 text-[10px] uppercase font-bold">
                    <th className="py-1.5">Pin / Bus</th>
                    <th className="py-1.5">Device</th>
                    <th className="py-1.5">Function</th>
                    <th className="py-1.5 text-right">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  <tr>
                    <td className="py-1 text-indigo-600 font-semibold">GPIO 1</td>
                    <td className="py-1 text-slate-700">Light Relay</td>
                    <td className="py-1 text-slate-500">Output (Active LOW)</td>
                    <td className="py-1 text-right font-bold">{telemetry.controls.light_state ? 'LOW (ON)' : 'HIGH (OFF)'}</td>
                  </tr>
                  <tr>
                    <td className="py-1 text-indigo-600 font-semibold">GPIO 4</td>
                    <td className="py-1 text-slate-700">DHT22</td>
                    <td className="py-1 text-slate-500">1-Wire Digital</td>
                    <td className="py-1 text-right">{telemetry.atmosphere.temperature_c?.toFixed(1) || '--'}°C</td>
                  </tr>
                  <tr>
                    <td className="py-1 text-indigo-600 font-semibold">GPIO 8/9</td>
                    <td className="py-1 text-slate-700">I2C0 ADS1115</td>
                    <td className="py-1 text-slate-500">SDA=8, SCL=9 (0x48)</td>
                    <td className="py-1 text-right">100 kHz</td>
                  </tr>
                  <tr>
                    <td className="py-1 text-indigo-600 font-semibold">GPIO 10</td>
                    <td className="py-1 text-slate-700">MQ-2 Gas</td>
                    <td className="py-1 text-slate-500">ADC1_CH9</td>
                    <td className="py-1 text-right">{telemetry.atmosphere.mq2_raw}</td>
                  </tr>
                  <tr>
                    <td className="py-1 text-indigo-600 font-semibold">GPIO 17</td>
                    <td className="py-1 text-slate-700">Pump Relay</td>
                    <td className="py-1 text-slate-500">Output (Active LOW)</td>
                    <td className="py-1 text-right font-bold">{telemetry.controls.pump_state ? 'LOW (ON)' : 'HIGH (OFF)'}</td>
                  </tr>
                  <tr>
                    <td className="py-1 text-indigo-600 font-semibold">GPIO 40/41</td>
                    <td className="py-1 text-slate-700">I2C1 BH1750</td>
                    <td className="py-1 text-slate-500">SDA=40, SCL=41 (0x23)</td>
                    <td className="py-1 text-right">100 kHz</td>
                  </tr>
                  <tr>
                    <td className="py-1 text-indigo-600 font-semibold">GPIO 45</td>
                    <td className="py-1 text-slate-700">Rain Sensor</td>
                    <td className="py-1 text-slate-500">Digital / Raw</td>
                    <td className="py-1 text-right">{telemetry.atmosphere.rain_raw}</td>
                  </tr>
                  {/* ADS1115 Channels */}
                  <tr className="bg-slate-50">
                    <td className="py-1 text-emerald-600 font-semibold">ADS A0</td>
                    <td className="py-1 text-slate-700">pH Sensor</td>
                    <td className="py-1 text-slate-500">16-bit ADC (1.784V=7)</td>
                    <td className="py-1 text-right">{telemetry.water.ph?.toFixed(2) || '--'}</td>
                  </tr>
                  <tr className="bg-slate-50">
                    <td className="py-1 text-emerald-600 font-semibold">ADS A1</td>
                    <td className="py-1 text-slate-700">TDS Sensor</td>
                    <td className="py-1 text-slate-500">16-bit ADC (25°C ref)</td>
                    <td className="py-1 text-right">{telemetry.water.tds_ppm?.toFixed(0) || '--'} ppm</td>
                  </tr>
                  <tr className="bg-slate-50">
                    <td className="py-1 text-emerald-600 font-semibold">ADS A2</td>
                    <td className="py-1 text-slate-700">Turbidity</td>
                    <td className="py-1 text-slate-500">16-bit ADC</td>
                    <td className="py-1 text-right">{telemetry.water.turbidity_adc}</td>
                  </tr>
                  <tr className="bg-slate-50">
                    <td className="py-1 text-emerald-600 font-semibold">ADS A3</td>
                    <td className="py-1 text-slate-700">Soil Moisture</td>
                    <td className="py-1 text-slate-500">16-bit ADC (0-500 Dry)</td>
                    <td className="py-1 text-right">{telemetry.soil.raw_adc}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* WEB SERIAL MONITOR & CLI */}
          <div className="bg-slate-900 text-slate-100 p-5 rounded-2xl shadow-sm border border-slate-800 flex flex-col h-[480px]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Terminal className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-sm text-slate-100">Live Serial Console</h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                  AUTO {dataSource}
                </span>
                <button
                  onClick={() => setSerialLogs([])}
                  className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-slate-200"
                  title="Clear Console"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Log filter */}
            <div className="flex gap-2 py-2 text-[10px] text-slate-400 border-b border-slate-800">
              {['ALL', 'INFO', 'WARNING', 'ERROR'].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setLogFilter(lvl)}
                  className={`px-2 py-0.5 rounded ${
                    logFilter === lvl ? 'bg-slate-700 text-white font-bold' : 'hover:bg-slate-800'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            {/* Log Terminal Window */}
            <div ref={logContainerRef} className="flex-1 overflow-y-auto p-2 font-mono text-[11px] space-y-1">
              {filteredLogs.length === 0 ? (
                <div className="text-slate-500 italic pt-8 text-center">
                  Connect USB Serial or wait for system broadcast...
                </div>
              ) : (
                filteredLogs.map((log) => (
                  <div key={log.id} className="leading-tight flex items-start gap-2">
                    <span className="text-slate-500 text-[10px] select-none">{log.timestamp}</span>
                    <span className={`font-semibold ${
                      log.level === 'ERROR' ? 'text-rose-400' : log.level === 'WARNING' ? 'text-amber-400' : log.level === 'CMD_OUT' ? 'text-sky-300' : 'text-emerald-400'
                    }`}>
                      [{log.level}]
                    </span>
                    <span className="text-slate-200 break-all">{log.text}</span>
                  </div>
                ))
              )}
            </div>

            {/* Command Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendSerialCommand();
              }}
              className="pt-3 border-t border-slate-800 flex gap-2"
            >
              <input
                type="text"
                placeholder="PUMP AUTO, LIGHT ON, STATUS, HELP..."
                value={serialCmd}
                onChange={(e) => setSerialCmd(e.target.value)}
                className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono text-white focus:outline-emerald-400"
              />
              <button
                type="submit"
                className="bg-emerald-500 hover:bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>

        </div>

      </div>
    </div>
  );
}
