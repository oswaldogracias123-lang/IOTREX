import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Nav from '../components/Nav';
import Footer from '../components/Footer';
import DashboardSubNav from '../components/DashboardSubNav';
import AudioVoiceButton from '../components/AudioVoiceButton';
import RainForecastBanner from '../components/RainForecastBanner';
import { useLanguage } from '../context/LanguageContext';
import { fetchLatestSensorData, getCachedSensorData, subscribeLiveTelemetry } from '../api/dataService';
import { detectSensorFaults } from '../utils/sensorFaultGuard';
import './KisanSimpleMode.css';

const toNum = (v) => {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
};

const KisanSimpleMode = () => {
    const { language } = useLanguage();
    const [sseStatus, setSseStatus] = useState('connecting');
    const [busyActuator, setBusyActuator] = useState(null);

    const [farm, setFarm] = useState(() => {
        const c = getCachedSensorData();
        return {
            temperature: toNum(c?.node1?.temperature ?? c?.temperature),
            humidity: toNum(c?.node1?.humidity ?? c?.humidity),
            lux: toNum(c?.node1?.lux ?? c?.lux),
            gasDetected: Boolean(c?.node1?.gasDetected ?? c?.gasDetected),
            rainDetected: Boolean(c?.node1?.rainDetected ?? c?.rainDetected),
            soilMoisture: toNum(c?.node2?.soil_moisture ?? c?.soil_moisture),
            ph: toNum(c?.node2?.ph ?? c?.ph),
            tds: toNum(c?.node2?.tds_ppm ?? c?.tds_ppm),
            pumpMode: 'AUTO',
            pumpState: 'OFF',
            lightMode: 'AUTO',
            lightState: 'OFF'
        };
    });

    useEffect(() => {
        let mounted = true;
        const loadInitial = async () => {
            try {
                const [latest, controlsRes] = await Promise.all([
                    fetchLatestSensorData(),
                    fetch('/api/controls').then(r => r.ok ? r.json() : null).catch(() => null)
                ]);
                if (!mounted) return;
                const pump = controlsRes?.data?.find(a => a.actuator_type === 'water_pump');
                const light = controlsRes?.data?.find(a => a.actuator_type === 'grow_lights');
                setFarm(prev => ({
                    ...prev,
                    temperature: toNum(latest?.node1?.temperature ?? latest?.temperature) ?? prev.temperature,
                    humidity: toNum(latest?.node1?.humidity ?? latest?.humidity) ?? prev.humidity,
                    lux: toNum(latest?.node1?.lux ?? latest?.lux) ?? prev.lux,
                    gasDetected: latest?.node1?.gasDetected ?? latest?.gasDetected ?? prev.gasDetected,
                    rainDetected: latest?.node1?.rainDetected ?? latest?.rainDetected ?? prev.rainDetected,
                    soilMoisture: toNum(latest?.node2?.soil_moisture ?? latest?.soil_moisture) ?? prev.soilMoisture,
                    ph: toNum(latest?.node2?.ph ?? latest?.ph) ?? prev.ph,
                    tds: toNum(latest?.node2?.tds_ppm ?? latest?.tds_ppm) ?? prev.tds,
                    pumpState: pump?.current_state || prev.pumpState,
                    pumpMode: pump ? (pump.control_mode === 'AUTOMATIC' ? 'AUTO' : pump.current_state) : prev.pumpMode,
                    lightState: light?.current_state || prev.lightState,
                    lightMode: light ? (light.control_mode === 'AUTOMATIC' ? 'AUTO' : light.current_state) : prev.lightMode
                }));
            } catch (_e) {}
        };
        loadInitial();

        const unsub = subscribeLiveTelemetry((payload) => {
            if (!mounted) return;
            setFarm(prev => ({
                ...prev,
                temperature: toNum(payload?.air?.current_temperature ?? payload?.air?.temperature_celsius) ?? prev.temperature,
                humidity: toNum(payload?.air?.current_humidity ?? payload?.air?.humidity_percentage) ?? prev.humidity,
                lux: toNum(payload?.light?.lux_value) ?? prev.lux,
                gasDetected: payload?.air?.gas_detected !== undefined ? Boolean(payload.air.gas_detected) : prev.gasDetected,
                rainDetected: payload?.air?.rain_detected !== undefined ? Boolean(payload.air.rain_detected) : prev.rainDetected,
                soilMoisture: toNum(payload?.soil?.moisture_percentage) ?? prev.soilMoisture,
                ph: toNum(payload?.water?.current_ph ?? payload?.water?.ph_level) ?? prev.ph,
                tds: toNum(payload?.water?.tds_ppm) ?? prev.tds
            }));
        }, setSseStatus);

        return () => {
            mounted = false;
            unsub();
        };
    }, []);

    const sendControl = async (type, action) => {
        setBusyActuator(`${type}:${action}`);
        try {
            const token = localStorage.getItem('iotrex_token');
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers['Authorization'] = `Bearer ${token}`;

            if (type === 'water_pump') {
                const res = await fetch('/api/controls', {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({ actuator_type: 'water_pump', action })
                });
                if (res.ok) {
                    setFarm(prev => ({
                        ...prev,
                        pumpMode: action,
                        pumpState: action === 'AUTO' ? prev.pumpState : action
                    }));
                }
            } else {
                const res = await fetch('/api/pi/led/control', {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({ action })
                });
                if (res.ok) {
                    setFarm(prev => ({
                        ...prev,
                        lightMode: action,
                        lightState: action === 'AUTO' ? prev.lightState : action
                    }));
                }
            }
        } catch (_e) {
        } finally {
            setBusyActuator(null);
        }
    };

    const faults = detectSensorFaults(farm, 'all');
    const airStatus = farm.gasDetected
        ? 'red'
        : (farm.temperature !== null && (farm.temperature > 36 || farm.temperature < 15)) ? 'amber' : 'green';
    const waterStatus = faults.some(f => f.code.startsWith('PH') || f.code.startsWith('TDS'))
        ? 'amber'
        : (farm.soilMoisture !== null && farm.soilMoisture < 35) ? 'red' : 'green';

    const labels = {
        en: {
            title: 'Kisan Simple Mode — 1-Screen Farm Health',
            sub: 'Fast, sunlight-readable 2G/3G view with 1-tap pump, light & voice report',
            voiceBtn: 'Listen to Full Farm Report',
            airTitle: 'Weather & Air',
            waterTitle: 'Soil & Water',
            controlTitle: '1-Tap Farm Controls',
            quickTitle: 'Instant Farmer Tools',
            ok: 'GOOD',
            check: 'CHECK',
            alert: 'ACTION NEEDED'
        },
        hi: {
            title: 'किसान सरल मोड — 1-स्क्रीन खेत स्वास्थ्य',
            sub: 'तेज़ 2G/3G दृश्य — 1-टैप पंप, लाइट और आवाज़ में पूरा खेत रिपोर्ट',
            voiceBtn: 'पूरा खेत रिपोर्ट सुनें',
            airTitle: 'मौसम और हवा',
            waterTitle: 'मिट्टी और पानी',
            controlTitle: '1-टैप पंप और लाइट नियंत्रण',
            quickTitle: 'किसान स्मार्ट टूल्स',
            ok: 'ठीक है',
            check: 'जांच करें',
            alert: 'ध्यान दें'
        },
        mr: {
            title: 'किसान सोपा मोड — 1-स्क्रीन शेती आरोग्य',
            sub: 'जलद 2G/3G दृश्य — 1-टॅप पंप, लाईट आणि आवाजात शेती अहवाल',
            voiceBtn: 'संपूर्ण शेती अहवाल ऐका',
            airTitle: 'हवामान आणि हवा',
            waterTitle: 'माती आणि पाणी',
            controlTitle: '1-टॅप पंप आणि लाईट नियंत्रण',
            quickTitle: 'शेतकरी टूल्स',
            ok: 'चांगले',
            check: 'तपासा',
            alert: 'लक्ष द्या'
        }
    }[language] || {
        title: 'Kisan Simple Mode — 1-Screen Farm Health',
        sub: 'Fast, sunlight-readable 2G/3G view with 1-tap pump, light & voice report',
        voiceBtn: 'Listen to Full Farm Report',
        airTitle: 'Weather & Air',
        waterTitle: 'Soil & Water',
        controlTitle: '1-Tap Farm Controls',
        quickTitle: 'Instant Farmer Tools',
        ok: 'GOOD',
        check: 'CHECK',
        alert: 'ACTION NEEDED'
    };

    const statusBadgeText = (st) => (st === 'red' ? labels.alert : st === 'amber' ? labels.check : labels.ok);

    const speechEn = `Farm Health Report. Temperature is ${farm.temperature !== null ? `${farm.temperature.toFixed(1)} degrees Celsius` : 'unavailable'}, humidity is ${farm.humidity !== null ? `${farm.humidity.toFixed(0)} percent` : 'unavailable'}. Soil moisture is ${farm.soilMoisture !== null ? `${Math.round(farm.soilMoisture)} percent` : 'unavailable'}. Rain sensor shows ${farm.rainDetected ? 'rain detected' : 'no rain'}. Water pump is ${farm.pumpState}, grow light is ${farm.lightState}.`;
    const speechHi = `खेत स्वास्थ्य रिपोर्ट। तापमान ${farm.temperature !== null ? `${farm.temperature.toFixed(1)} डिग्री सेल्सियस` : 'उपलब्ध नहीं'}, आर्द्रता ${farm.humidity !== null ? `${farm.humidity.toFixed(0)} प्रतिशत` : 'उपलब्ध नहीं'} है। मिट्टी की नमी ${farm.soilMoisture !== null ? `${Math.round(farm.soilMoisture)} प्रतिशत` : 'उपलब्ध नहीं'} है। पानी का पंप ${farm.pumpState === 'ON' ? 'चालू' : 'बंद'} है।`;
    const speechMr = `शेती आरोग्य अहवाल. तापमान ${farm.temperature !== null ? `${farm.temperature.toFixed(1)} डिग्री सेल्सिअस` : 'उपलब्ध नाही'}, आर्द्रता ${farm.humidity !== null ? `${farm.humidity.toFixed(0)} टक्के` : 'उपलब्ध नाही'} आहे. मातीतील ओलावा ${farm.soilMoisture !== null ? `${Math.round(farm.soilMoisture)} टक्के` : 'उपलब्ध नाही'} आहे. पाण्याचा पंप ${farm.pumpState === 'ON' ? 'सुरू' : 'बंद'} आहे.`;

    return (
        <div className="kisan-simple-page">
            <Header />
            <Nav />
            <DashboardSubNav />

            <main className="kisan-simple-container">
                <section className="kisan-simple-hero">
                    <div>
                        <h1>{labels.title}</h1>
                        <p>{labels.sub}</p>
                    </div>
                    <AudioVoiceButton
                        text={speechEn}
                        hindiText={speechHi}
                        marathiText={speechMr}
                        label={labels.voiceBtn}
                    />
                </section>

                <RainForecastBanner sseStatus={sseStatus} telemetry={farm} faultScope="all" />

                <div className="kisan-simple-grid">
                    {/* Card 1: Weather & Air */}
                    <section className={`kisan-card status-${airStatus}`}>
                        <div className="kisan-card-head">
                            <h2 className="kisan-card-title">{labels.airTitle}</h2>
                            <span className={`kisan-pill ${airStatus}`}>{statusBadgeText(airStatus)}</span>
                        </div>
                        <div className="kisan-metrics-row">
                            <div className="kisan-metric-box">
                                <div className="kisan-metric-label">Temp</div>
                                <div className="kisan-metric-value">
                                    {farm.temperature !== null ? `${farm.temperature.toFixed(1)}°C` : '--'}
                                </div>
                            </div>
                            <div className="kisan-metric-box">
                                <div className="kisan-metric-label">Humidity</div>
                                <div className="kisan-metric-value">
                                    {farm.humidity !== null ? `${farm.humidity.toFixed(0)}%` : '--'}
                                </div>
                            </div>
                            <div className="kisan-metric-box">
                                <div className="kisan-metric-label">Light</div>
                                <div className="kisan-metric-value">
                                    {farm.lux !== null ? `${Math.round(farm.lux)} lx` : '--'}
                                </div>
                            </div>
                            <div className="kisan-metric-box">
                                <div className="kisan-metric-label">Rain / Gas</div>
                                <div className="kisan-metric-value" style={{ fontSize: '18px' }}>
                                    {farm.gasDetected ? 'GAS!' : farm.rainDetected ? 'RAIN' : 'SAFE'}
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Card 2: Soil & Water */}
                    <section className={`kisan-card status-${waterStatus}`}>
                        <div className="kisan-card-head">
                            <h2 className="kisan-card-title">{labels.waterTitle}</h2>
                            <span className={`kisan-pill ${waterStatus}`}>{statusBadgeText(waterStatus)}</span>
                        </div>
                        <div className="kisan-metrics-row">
                            <div className="kisan-metric-box">
                                <div className="kisan-metric-label">Soil Moisture</div>
                                <div className="kisan-metric-value">
                                    {farm.soilMoisture !== null ? `${Math.round(farm.soilMoisture)}%` : '--'}
                                </div>
                            </div>
                            <div className="kisan-metric-box">
                                <div className="kisan-metric-label">Water pH</div>
                                <div className="kisan-metric-value">
                                    {farm.ph !== null ? farm.ph.toFixed(1) : '--'}
                                </div>
                            </div>
                            <div className="kisan-metric-box" style={{ gridColumn: 'span 2' }}>
                                <div className="kisan-metric-label">Water TDS (Nutrients)</div>
                                <div className="kisan-metric-value">
                                    {farm.tds !== null ? `${farm.tds.toFixed(1)} ppm` : '--'}
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Card 3: 1-Tap Pump & Grow Light */}
                    <section className="kisan-card status-green">
                        <div className="kisan-card-head">
                            <h2 className="kisan-card-title">{labels.controlTitle}</h2>
                            <span className="kisan-pill green">LIVE RELAYS</span>
                        </div>
                        <div>
                            <div className="kisan-metric-label" style={{ marginBottom: '6px' }}>
                                Water Pump ({farm.pumpMode})
                            </div>
                            <div className="kisan-btn-row">
                                <button
                                    type="button"
                                    className={`kisan-big-btn ${farm.pumpMode === 'ON' ? 'active-on' : ''}`}
                                    disabled={busyActuator !== null}
                                    onClick={() => sendControl('water_pump', 'ON')}
                                >
                                    ON
                                </button>
                                <button
                                    type="button"
                                    className={`kisan-big-btn ${farm.pumpMode === 'OFF' ? 'active-off' : ''}`}
                                    disabled={busyActuator !== null}
                                    onClick={() => sendControl('water_pump', 'OFF')}
                                >
                                    OFF
                                </button>
                                <button
                                    type="button"
                                    className={`kisan-big-btn ${farm.pumpMode === 'AUTO' ? 'active-auto' : ''}`}
                                    disabled={busyActuator !== null}
                                    onClick={() => sendControl('water_pump', 'AUTO')}
                                >
                                    AUTO
                                </button>
                            </div>
                        </div>
                        <div>
                            <div className="kisan-metric-label" style={{ marginBottom: '6px' }}>
                                Grow Light ({farm.lightMode})
                            </div>
                            <div className="kisan-btn-row">
                                <button
                                    type="button"
                                    className={`kisan-big-btn ${farm.lightMode === 'ON' ? 'active-on' : ''}`}
                                    disabled={busyActuator !== null}
                                    onClick={() => sendControl('grow_lights', 'ON')}
                                >
                                    ON
                                </button>
                                <button
                                    type="button"
                                    className={`kisan-big-btn ${farm.lightMode === 'OFF' ? 'active-off' : ''}`}
                                    disabled={busyActuator !== null}
                                    onClick={() => sendControl('grow_lights', 'OFF')}
                                >
                                    OFF
                                </button>
                                <button
                                    type="button"
                                    className={`kisan-big-btn ${farm.lightMode === 'AUTO' ? 'active-auto' : ''}`}
                                    disabled={busyActuator !== null}
                                    onClick={() => sendControl('grow_lights', 'AUTO')}
                                >
                                    AUTO
                                </button>
                            </div>
                        </div>
                    </section>

                    {/* Card 4: Instant Farmer Tools */}
                    <section className="kisan-card status-green">
                        <div className="kisan-card-head">
                            <h2 className="kisan-card-title">{labels.quickTitle}</h2>
                            <span className="kisan-pill green">AI + MANDI</span>
                        </div>
                        <div className="kisan-quick-links">
                            <Link to="/dashboard/plant" className="kisan-quick-link">
                                Scan Crop Disease
                            </Link>
                            <Link to="/dashboard/pest" className="kisan-quick-link">
                                Scan Pests
                            </Link>
                            <Link to="/dashboard/kisan-hub" className="kisan-quick-link">
                                Mandi Rates &amp; Khata
                            </Link>
                            <Link to="/dashboard/ipconfig" className="kisan-quick-link">
                                Calibrate Sensors
                            </Link>
                        </div>
                    </section>
                </div>
            </main>

            <Footer />
        </div>
    );
};

export default KisanSimpleMode;
