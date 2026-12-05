import { useEffect, useState } from 'react';
import Header from '../../components/Header';
import Nav from '../../components/Nav';
import Footer from '../../components/Footer';
import DashboardSubNav from '../../components/DashboardSubNav';
import AudioVoiceButton from '../../components/AudioVoiceButton';
import RainForecastBanner from '../../components/RainForecastBanner';
import { useLanguage } from '../../context/LanguageContext';
import { fetchLatestSensorData, fetchWaterQualityLogs, getCachedSensorData, subscribeLiveTelemetry } from '../../api/dataService';
import { normalizePh, normalizeTds } from '../../utils/sensorFaultGuard';
import {
    PRIORITY_META,
    pickLang,
    buildWaterIntelligence,
    formatRecommendationSpeech,
    formatEventsSpeech
} from '../../utils/agronomicAdvisor';

import {
    initCharts,
    applyGraphFilter,
    downloadReport,
    destroyCharts
} from '../mainfunction2';

import './water.css';

const toFiniteNumber = (v) => {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
};

const DEFAULT_WATER_STATS = {
    avgTemp: 'N/A',
    minTemp: 'N/A',
    maxTemp: 'N/A',
    avgPh: 'N/A',
    minPh: 'N/A',
    maxPh: 'N/A',
    hasHistory: false
};

const WaterQualityDashboard = () => {
    const { language, t } = useLanguage();
    const [alertDismissed, setAlertDismissed] = useState(false);
    const [sseStatus, setSseStatus] = useState('connecting');

    const [telemetry, setTelemetry] = useState(() => {
        const c = getCachedSensorData();
        const n2 = c?.node2 || {};
        const phV = normalizePh(n2.ph ?? c?.ph);
        const tdsV = normalizeTds(n2.tds_ppm ?? c?.tds_ppm);
        const turbV = toFiniteNumber(n2.turbidity_ntu ?? c?.turbidity_ntu);
        const wtV = toFiniteNumber(n2.water_temperature ?? c?.water_temperature);
        const smV = toFiniteNumber(n2.soil_moisture ?? c?.soil_moisture);
        return {
            device: 'ESP32-S3-01',
            node2Online: Boolean(n2.online),
            isPreviousData: Boolean(c && (phV !== null || smV !== null)),
            lastSeenTime: (n2.lastSeen || c?.timestamp) ? new Date(n2.lastSeen || c.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null,
            ph: phV !== null ? phV.toFixed(2) : null,
            tds: tdsV !== null ? tdsV.toFixed(1) : null,
            turbidity: turbV !== null ? turbV.toFixed(2) : null,
            waterTemp: wtV !== null ? wtV.toFixed(1) : null,
            soilMoisture: smV !== null ? Math.round(smV) : null,
            pumpState: 'OFF',
            pumpMode: 'AUTO'
        };
    });

    const [stats, setStats] = useState(() => {
        try {
            const raw = localStorage.getItem('iotrex_water_stats_v1');
            const parsed = raw ? JSON.parse(raw) : null;
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                return { ...DEFAULT_WATER_STATS, ...parsed };
            }
        } catch {}
        return { ...DEFAULT_WATER_STATS };
    });

    const fetchLiveData = async () => {
        try {
            const [data, controlsRes] = await Promise.all([
                fetchLatestSensorData(),
                fetch('/api/controls').then(r => r.ok ? r.json() : null).catch(() => null)
            ]);
            const pumpActuator = controlsRes?.data?.find(a => a.actuator_type === 'water_pump');

            if (data && typeof data === 'object') {
                const node2 = data.node2 || {};
                const online = Boolean(node2.online ?? (data.timestamp && Date.now() - new Date(data.timestamp).getTime() < 30000));

                let phVal = node2.ph ?? data.ph ?? null;
                let tdsVal = node2.tds_ppm ?? data.tds_ppm ?? null;
                let turbVal = node2.turbidity_ntu ?? data.turbidity_ntu ?? null;
                let wTempVal = node2.water_temperature ?? data.water_temperature ?? null;
                let soilVal = node2.soil_moisture ?? data.soil_moisture ?? null;
                let isPreviousData = Boolean(node2.isPreviousData || data.status === 'FALLBACK_DATABASE');
                let lastSeenTime = node2.lastSeen || node2.recorded_at || null;

                // Fallback to previous data from the database if live node is offline or readings are null
                if ((!online || phVal === null) && !isPreviousData) {
                    try {
                        const { data: dbLogs } = await fetchWaterQualityLogs(1);
                        if (dbLogs && dbLogs.length > 0) {
                            const latest = dbLogs[0];
                            phVal = latest.current_ph ?? latest.ph ?? null;
                            tdsVal = latest.tds_ppm ?? latest.tds ?? null;
                            turbVal = latest.turbidity_ntu ?? latest.turbidity ?? null;
                            wTempVal = latest.current_water_temp ?? null;
                            soilVal = latest.soil_moisture ?? null;
                            isPreviousData = true;
                            lastSeenTime = latest.recorded_at;
                        }
                    } catch (_err) {}
                }

                const phNum = normalizePh(phVal);
                const tdsNum = normalizeTds(tdsVal);
                const turbNum = toFiniteNumber(turbVal);
                const wTempNum = toFiniteNumber(wTempVal);
                const soilNum = toFiniteNumber(soilVal);
                setTelemetry({
                    device: 'ESP32-S3-02',
                    node2Online: online,
                    isPreviousData,
                    lastSeenTime: lastSeenTime ? new Date(lastSeenTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null,
                    ph: (online || isPreviousData) && phNum !== null ? phNum.toFixed(2) : null,
                    tds: (online || isPreviousData) && tdsNum !== null ? tdsNum.toFixed(1) : null,
                    turbidity: (online || isPreviousData) && turbNum !== null ? turbNum.toFixed(2) : null,
                    waterTemp: (online || isPreviousData) && wTempNum !== null ? wTempNum.toFixed(1) : null,
                    soilMoisture: (online || isPreviousData) && soilNum !== null ? Math.round(soilNum) : null,
                    pumpState: pumpActuator ? pumpActuator.current_state : (data.water_pump || 'OFF'),
                    pumpMode: pumpActuator ? (pumpActuator.control_mode === 'AUTOMATIC' ? 'AUTO' : pumpActuator.current_state) : 'AUTO'
                });
            } else {
                setTelemetry(prev => ({ ...prev, node2Online: false }));
            }
        } catch (_err) {
            setTelemetry(prev => ({ ...prev, node2Online: false }));
        }
    };

    const fetchHistoricalStats = async () => {
        try {
            const { data } = await fetchWaterQualityLogs(50);
            if (data && Array.isArray(data) && data.length > 0) {
                const temps = data
                    .filter(d => d.current_water_temp !== null && d.current_water_temp !== undefined && d.current_water_temp !== '')
                    .map(d => Number(d.current_water_temp))
                    .filter(v => Number.isFinite(v));

                const phs = data
                    .filter(d => d.current_ph !== null && d.current_ph !== undefined && d.current_ph !== '')
                    .map(d => normalizePh(d.current_ph))
                    .filter(v => v !== null);

                const nextStats = {
                    avgTemp: temps.length ? (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1) : 'N/A',
                    minTemp: temps.length ? Math.min(...temps).toFixed(1) : 'N/A',
                    maxTemp: temps.length ? Math.max(...temps).toFixed(1) : 'N/A',
                    avgPh: phs.length ? (phs.reduce((a, b) => a + b, 0) / phs.length).toFixed(2) : 'N/A',
                    minPh: phs.length ? Math.min(...phs).toFixed(2) : 'N/A',
                    maxPh: phs.length ? Math.max(...phs).toFixed(2) : 'N/A',
                    hasHistory: true
                };
                setStats(nextStats);
                try { localStorage.setItem('iotrex_water_stats_v1', JSON.stringify(nextStats)); } catch {}
            } else {
                setStats({
                    avgTemp: 'N/A',
                    minTemp: 'N/A',
                    maxTemp: 'N/A',
                    avgPh: 'N/A',
                    minPh: 'N/A',
                    maxPh: 'N/A',
                    hasHistory: false
                });
            }
        } catch (_err) { }
    };

    const handlePumpControl = async (targetAction) => {
        try {
            const token = typeof localStorage !== 'undefined' ? localStorage.getItem('iotrex_token') : null;
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers['Authorization'] = `Bearer ${token}`;
            const res = await fetch('/api/controls', {
                method: 'POST',
                headers,
                body: JSON.stringify({ actuator_type: 'water_pump', action: targetAction })
            });
            if (res.ok) {
                const json = await res.json();
                const updatedState = json.data?.find(a => a.actuator_type === 'water_pump');
                if (updatedState) {
                    setTelemetry(prev => ({
                        ...prev,
                        pumpState: updatedState.current_state,
                        pumpMode: updatedState.control_mode === 'AUTOMATIC' ? 'AUTO' : updatedState.current_state
                    }));
                }
            }
        } catch (e) {
            console.warn('Water pump control command error:', e.message);
        }
    };

    useEffect(() => {
        initCharts();
        Promise.resolve().then(() => {
            fetchLiveData();
            fetchHistoricalStats();
        });

        let sseConnected = false;
        const unsubscribeSse = subscribeLiveTelemetry(
            (payload) => {
                const water = payload?.water;
                const soil = payload?.soil;
                if (!water && !soil) return;
                const phNum = normalizePh(water?.current_ph ?? water?.ph);
                const tdsNum = normalizeTds(water?.tds_ppm ?? water?.tds);
                const turbNum = toFiniteNumber(water?.turbidity_ntu ?? water?.turbidity);
                const wTempNum = toFiniteNumber(water?.current_water_temp);
                const soilNum = toFiniteNumber(soil?.moisture_percentage ?? water?.soil_moisture);
                const recordedAt = water?.recorded_at || soil?.recorded_at || payload.timestamp;
                const isFresh = recordedAt && (Date.now() - new Date(recordedAt).getTime() < 60000);
                setTelemetry(prev => ({
                    ...prev,
                    node2Online: Boolean(isFresh || prev.node2Online),
                    isPreviousData: !isFresh,
                    lastSeenTime: recordedAt ? new Date(recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : prev.lastSeenTime,
                    ph: phNum !== null ? phNum.toFixed(2) : prev.ph,
                    tds: tdsNum !== null ? tdsNum.toFixed(1) : prev.tds,
                    turbidity: turbNum !== null ? turbNum.toFixed(2) : prev.turbidity,
                    waterTemp: wTempNum !== null ? wTempNum.toFixed(1) : prev.waterTemp,
                    soilMoisture: soilNum !== null ? Math.round(soilNum) : prev.soilMoisture
                }));
            },
            (status) => {
                sseConnected = status === 'connected';
                setSseStatus(status);
            }
        );

        const liveInterval = setInterval(() => {
            if (typeof document !== 'undefined' && document.hidden) return;
            if (sseConnected) {
                fetch('/api/controls').then(r => r.ok ? r.json() : null).then(controlsRes => {
                    const pumpActuator = controlsRes?.data?.find(a => a.actuator_type === 'water_pump');
                    if (pumpActuator) {
                        setTelemetry(prev => ({
                            ...prev,
                            pumpState: pumpActuator.current_state,
                            pumpMode: pumpActuator.control_mode === 'AUTOMATIC' ? 'AUTO' : pumpActuator.current_state
                        }));
                    }
                }).catch(() => {});
            } else {
                fetchLiveData();
            }
        }, 6000);

        const statsInterval = setInterval(() => {
            if (typeof document !== 'undefined' && document.hidden) return;
            fetchHistoricalStats();
        }, 15000);

        return () => {
            unsubscribeSse();
            clearInterval(liveInterval);
            clearInterval(statsInterval);
            destroyCharts();
        };
    }, []);

    const phNum = toFiniteNumber(telemetry.ph);
    const tdsNum = toFiniteNumber(telemetry.tds);
    const turbNum = toFiniteNumber(telemetry.turbidity);

    const calculateWaterQualityScore = () => {
        if (phNum === null && tdsNum === null) return null;
        let score = 100;

        if (phNum !== null) {
            if (phNum < 6.0 || phNum > 8.0) score -= 25;
            else if (phNum < 6.5 || phNum > 7.5) score -= 10;
        }
        if (tdsNum !== null) {
            if (tdsNum > 1000) score -= 25;
            else if (tdsNum > 800 || tdsNum < 300) score -= 10;
        }
        if (turbNum !== null && turbNum > 5.0) score -= 15;

        return Math.max(0, Math.min(100, Math.round(score)));
    };
    const waterQualityScore = calculateWaterQualityScore();

    const getWaterSystemRating = (score) => {
        if (score === null) return { rating: 'NO DATA', color: '#64748b' };
        if (score >= 85) return { rating: 'OPTIMAL', color: '#16a34a' };
        if (score >= 70) return { rating: 'FAVORABLE', color: '#0284c7' };
        if (score >= 50) return { rating: 'MODERATE', color: '#d97706' };
        return { rating: 'CRITICAL', color: '#dc2626' };
    };
    const waterStatus = getWaterSystemRating(waterQualityScore);

    const alertSpeechEn = waterQualityScore !== null
        ? `Water system overall score is ${waterQualityScore} out of 100, rated ${waterStatus.rating}. Water pH is ${telemetry.ph || 'N/A'}, TDS is ${telemetry.tds || 'N/A'} ppm.`
        : `Water system score is currently awaiting sensor reading.`;

    const alertSpeechHi = waterQualityScore !== null
        ? `जल प्रणाली का समग्र स्कोर 100 में से ${waterQualityScore} है, स्थिति: ${waterStatus.rating}। pH ${telemetry.ph || 'N/A'}, TDS ${telemetry.tds || 'N/A'} ppm.`
        : `जल प्रणाली का स्कोर सेंसर डेटा की प्रतीक्षा कर रहा है।`;

    const alertSpeechMr = waterQualityScore !== null
        ? `पाणी प्रणाली एकूण गुणांक 100 पैकी ${waterQualityScore} आहे, स्थिती: ${waterStatus.rating}. पीएच ${telemetry.ph || 'उपलब्ध नाही'}, टीडीएस ${telemetry.tds || 'उपलब्ध नाही'} पीपीएम.`
        : `पाणी प्रणाली सेन्सर डेटाची वाट पाहत आहे.`;

    const { events: dynamicEvents, recommendations: dynamicRecommendations } = buildWaterIntelligence(telemetry);

    return (
        <div className="water-quality-page">

            <Header />
            <Nav />
            <DashboardSubNav />

            <div className="dashboard">

                <div className="overview">

                    <div className="head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                        <div>
                            <h1>{t('dashCommon.overview')}</h1>
                            <p className="subtext">
                                {language === 'hi'
                                    ? 'वास्तविक समय जल गुणवत्ता, पोषक तत्व सांद्रता एवं टेलीमेट्री'
                                    : language === 'mr'
                                        ? 'थेट पाणी गुणवत्ता, अन्नद्रव्य प्रमाण आणि सेन्सर माहिती'
                                        : 'Real-time water quality, nutrient concentration & telemetry'}
                            </p>
                        </div>
                        <AudioVoiceButton
                            text={`Water Quality Overview. Water System Status: ${waterQualityScore !== null ? `${waterQualityScore} out of 100, ${waterStatus.rating}` : 'not available'}. Water pH Level: ${telemetry.ph !== null ? telemetry.ph : 'not available'}, Average ${stats.avgPh}, Minimum ${stats.minPh}, Maximum ${stats.maxPh}. Total Dissolved Solids TDS: ${telemetry.tds !== null ? `${telemetry.tds} ppm` : 'not available'}. Turbidity: ${telemetry.turbidity !== null ? `${telemetry.turbidity} NTU` : 'not available'}. Pump Status: ${telemetry.pumpState}. Water Quality Score: ${waterQualityScore !== null ? `${waterQualityScore} out of 100` : 'not available'}.`}
                            hindiText={`जल गुणवत्ता अवलोकन। जल प्रणाली स्थिति: ${waterQualityScore !== null ? `100 में से ${waterQualityScore}, ${waterStatus.rating}` : 'उपलब्ध नहीं'}। पानी का पीएच स्तर: ${telemetry.ph !== null ? telemetry.ph : 'उपलब्ध नहीं'}, औसत ${stats.avgPh}, न्यूनतम ${stats.minPh}, अधिकतम ${stats.maxPh}। कुल घुलित ठोस टीडीएस: ${telemetry.tds !== null ? `${telemetry.tds} पीपीएम` : 'उपलब्ध नहीं'}। गंदलापन: ${telemetry.turbidity !== null ? `${telemetry.turbidity} एनटीयू` : 'उपलब्ध नहीं'}। पंप स्थिति: ${telemetry.pumpState === 'ON' ? 'चालू' : 'बंद'}। जल गुणवत्ता स्कोर: ${waterQualityScore !== null ? `100 में से ${waterQualityScore}` : 'उपलब्ध नहीं'}।`}
                            marathiText={`पाणी गुणवत्ता आढावा. पाणी प्रणाली स्थिती: ${waterQualityScore !== null ? `100 पैकी ${waterQualityScore}, ${waterStatus.rating}` : 'उपलब्ध नाही'}. पाण्याचा पीएच स्तर: ${telemetry.ph !== null ? telemetry.ph : 'उपलब्ध नाही'}, सरासरी ${stats.avgPh}, किमान ${stats.minPh}, कमाल ${stats.maxPh}. टीडीएस: ${telemetry.tds !== null ? `${telemetry.tds} पीपीएम` : 'उपलब्ध नाही'}. गढूळपणा: ${telemetry.turbidity !== null ? `${telemetry.turbidity} एनटीयू` : 'उपलब्ध नाही'}. पंप स्थिती: ${telemetry.pumpState === 'ON' ? 'सुरू' : 'बंद'}.`}
                            label={t('dashCommon.speakOverview')}
                        />
                    </div>

                    <RainForecastBanner sseStatus={sseStatus} telemetry={telemetry} faultScope="water" />

                    <div className="main">
                        <div className="left">
                            <div className="status">
                                <h2>WATER SYSTEM STATUS</h2>
                                <p
                                    className="unit"
                                    id="st"
                                    style={{ color: waterStatus.color, fontSize: '32px', fontWeight: '800' }}
                                >
                                    {waterQualityScore !== null ? `${waterQualityScore} / 100` : '--'}
                                </p>
                                <p className="t1" style={{ marginTop: '6px', fontWeight: '700', color: waterStatus.color, fontSize: '15px' }}>
                                    OVERALL SCORE: {waterStatus.rating}
                                </p>
                            </div>

                            <div className="box1">
                                <h2>PH LEVEL</h2>
                                <p className="unit" id="phl">
                                    {(telemetry.node2Online || telemetry.isPreviousData) && telemetry.ph !== null ? telemetry.ph : 'N/A'}
                                </p>
                            </div>

                            <div className="box2">
                                <h2>TOTAL DISSOLVED SOLIDS (TDS)</h2>
                                <p className="unit" id="tds">
                                    {(telemetry.node2Online || telemetry.isPreviousData) && telemetry.tds !== null ? telemetry.tds : 'N/A'}
                                </p>
                                <p className="t1">ppm</p>
                            </div>
                        </div>

                        <div className="right">
                            <div className="box3">
                                <h2>TURBIDITY</h2>
                                <p className="unit" id="wt">
                                    {(telemetry.node2Online || telemetry.isPreviousData) && telemetry.turbidity !== null ? telemetry.turbidity : 'N/A'}
                                </p>
                                <p className="t1">NTU</p>
                            </div>

                            <div className="box5">
                                <h2>PUMP STATUS</h2>
                                <p
                                    className="unit"
                                    id="ps"
                                    style={{ color: !telemetry.node2Online && !telemetry.isPreviousData ? '#7f8c8d' : (telemetry.pumpState === 'ON' ? '#65b32e' : '#95a5a6') }}
                                >
                                    {telemetry.pumpState}
                                </p>
                            </div>

                            <div className="box51">
                                <h2>WATER QUALITY SCORE</h2>
                                <p className="unit" id="aqs">
                                    {(telemetry.node2Online || telemetry.isPreviousData) && waterQualityScore !== null ? `${waterQualityScore}/100` : 'N/A'}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="hum">
                        <div className="box10">
                            <h2>CURRENT PH</h2>
                            <p className="unit" id="ht1">
                                {(telemetry.node2Online || telemetry.isPreviousData) && telemetry.ph !== null ? telemetry.ph : 'N/A'}
                            </p>
                        </div>

                        <div className="box11">
                            <h2>AVERAGE PH</h2>
                            <p className="unit" id="ht2">{(telemetry.node2Online || telemetry.isPreviousData) ? stats.avgPh : 'N/A'}</p>
                        </div>

                        <div className="box12">
                            <h2>MIN PH</h2>
                            <p className="unit" id="ht3">{(telemetry.node2Online || telemetry.isPreviousData) ? stats.minPh : 'N/A'}</p>
                        </div>

                        <div className="box13">
                            <h2>MAX PH</h2>
                            <p className="unit" id="ht4">{(telemetry.node2Online || telemetry.isPreviousData) ? stats.maxPh : 'N/A'}</p>
                        </div>
                    </div>

                </div>

            </div>

            <div className="dashboard2">

                <div className="controls">

                    <div className="head">
                        <h1>CONTROLS</h1>
                        <p className="subtext">Actuator relays and telemetry timeframe filters</p>
                    </div>

                    <div className="panel">

                        <div className="exn">
                            <h2>DC WATER PUMP</h2>
                            <p
                                className="exf"
                                id="exf"
                                style={{ color: telemetry.pumpState === 'ON' ? '#65b32e' : '#95a5a6' }}
                            >
                                {telemetry.pumpState}
                            </p>
                        </div>

                        <div className="modes">
                            <h2>PUMP MODES</h2>
                            <div className="m1">
                                <input
                                    type="radio"
                                    name="pumpControlMode"
                                    id="pump_mode_on"
                                    checked={telemetry.pumpMode === 'ON'}
                                    onChange={() => handlePumpControl('ON')}
                                />
                                <label htmlFor="pump_mode_on">ON</label>

                                <input
                                    type="radio"
                                    name="pumpControlMode"
                                    id="pump_mode_off"
                                    checked={telemetry.pumpMode === 'OFF'}
                                    onChange={() => handlePumpControl('OFF')}
                                />
                                <label htmlFor="pump_mode_off">OFF</label>

                                <input
                                    type="radio"
                                    name="pumpControlMode"
                                    id="pump_mode_auto"
                                    checked={telemetry.pumpMode === 'AUTO'}
                                    onChange={() => handlePumpControl('AUTO')}
                                />
                                <label htmlFor="pump_mode_auto">AUTOMATIC</label>
                            </div>
                        </div>

                        <div className="filters">
                            <h2>FILTER</h2>
                            <div className="m1">
                                <input
                                    type="radio"
                                    name="graphFilter"
                                    id="daily"
                                    defaultChecked
                                    onChange={() => applyGraphFilter('daily')}
                                />
                                <label htmlFor="daily">DAILY</label>

                                <input
                                    type="radio"
                                    name="graphFilter"
                                    id="weekly"
                                    onChange={() => applyGraphFilter('weekly')}
                                />
                                <label htmlFor="weekly">WEEKLY</label>

                                <input
                                    type="radio"
                                    name="graphFilter"
                                    id="monthly"
                                    onChange={() => applyGraphFilter('monthly')}
                                />
                                <label htmlFor="monthly">MONTHLY</label>
                            </div>
                        </div>

                    </div>

                </div>

            </div>

            <div className="graphs">

                <div className="glayout">

                    <div className="head">
                        <h1>GRAPHS</h1>
                        <p className="subtext">Dynamic physiological & chemical water metrics</p>
                    </div>

                    <div className="gly1">
                        <div className="c1">
                            <canvas id="PHTrend"></canvas>
                        </div>

                        <div className="c2">
                            <canvas id="TDSTrend"></canvas>
                        </div>

                        <div className="c3">
                            <canvas id="TurbidityTrend"></canvas>
                        </div>
                    </div>

                    <div className="c4">
                        <canvas id="WaterQualityScore"></canvas>
                    </div>

                </div>

            </div>

            <div className="alert-section-wrapper">

                {!alertDismissed && (
                    <div
                        className="water-alert-banner"
                        style={{
                            borderColor: !telemetry.node2Online && !telemetry.isPreviousData ? '#7f8c8d' : (telemetry.isPreviousData ? '#0284c7' : '#65b32e'),
                            background: !telemetry.node2Online && !telemetry.isPreviousData
                                ? 'linear-gradient(135deg, #f2f4f4 0%, #e5e8e8 100%)'
                                : telemetry.isPreviousData
                                    ? 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)'
                                    : 'linear-gradient(135deg, #e5f3df 0%, #d5edd0 100%)'
                        }}
                    >
                        <div className="alert-banner-left">
                            <div className="alert-banner-text">
                                <h3 style={{ color: !telemetry.node2Online && !telemetry.isPreviousData ? '#566573' : (telemetry.isPreviousData ? '#0369a1' : '#124500') }}>
                                    {!telemetry.node2Online && !telemetry.isPreviousData
                                        ? 'NODE 2 SENSOR CONNECTION LOST'
                                        : telemetry.isPreviousData
                                            ? 'DISPLAYING PREVIOUS DATABASE TELEMETRY'
                                            : phNum !== null && (phNum < 6.0 || phNum > 8.0)
                                                ? 'CHEMICAL ADVISORY: PH OUTSIDE SAFE OPERATING RANGE'
                                                : 'SYSTEM HEALTH ALERT: WATER PARAMETERS OPTIMAL'}
                                </h3>
                                <p style={{ color: !telemetry.node2Online && !telemetry.isPreviousData ? '#566573' : (telemetry.isPreviousData ? '#0369a1' : '#335522') }}>
                                    {!telemetry.node2Online && !telemetry.isPreviousData
                                        ? 'Node 2 (Hydroponics & Substrate) is offline. Check hardware power and Wi-Fi connection.'
                                        : telemetry.isPreviousData
                                            ? `Hardware is currently offline. Displaying previous stored telemetry recorded at ${telemetry.lastSeenTime || 'latest sync'}.`
                                            : phNum !== null && (phNum < 6.0 || phNum > 8.0)
                                                ? `Water pH is ${telemetry.ph}. Adjust pH buffer solution to restore optimal nutrient absorption.`
                                                : 'Water quality & irrigation parameters are streaming within agronomic safety bounds.'}
                                </p>
                            </div>
                        </div>
                        <div className="alert-banner-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <AudioVoiceButton
                                text={alertSpeechEn}
                                hindiText={alertSpeechHi}
                                marathiText={alertSpeechMr}
                                label="Listen"
                            />
                            <span
                                className="alert-status-pill"
                                style={{
                                    background: waterStatus.color
                                }}
                            >
                                OVERALL SCORE: {waterQualityScore !== null ? `${waterQualityScore}/100` : '--'} ({waterStatus.rating})
                            </span>
                            <button
                                type="button"
                                className="alert-close-btn"
                                onClick={() => setAlertDismissed(true)}
                                title="Dismiss notification"
                                aria-label="Dismiss notification"
                            >
                                ✕
                            </button>
                        </div>
                    </div>
                )}

                <div className="insights">

                    <div className="events-panel">
                        <div className="head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                            <div>
                                <h1>WATER QUALITY ALERTS & SYSTEM EVENTS</h1>
                                <p className="subtext">Telemetry logs and threshold observations</p>
                            </div>
                            <AudioVoiceButton
                                text={formatEventsSpeech(dynamicEvents, { en: 'Water Quality Alerts and System Events' }, 'en')}
                                hindiText={formatEventsSpeech(dynamicEvents, { hi: 'जल गुणवत्ता अलर्ट एवं सिस्टम घटनाएं' }, 'hi')}
                                marathiText={formatEventsSpeech(dynamicEvents, { mr: 'पाणी गुणवत्ता इशारे आणि सिस्टम नोंदी' }, 'mr')}
                                label="Speak Events"
                            />
                        </div>

                        <div className="events-list">
                            {dynamicEvents.map((event, idx) => {
                                const lines = Array.isArray(event.details) ? event.details : (event.details?.[language] || event.details?.en || []);
                                return (
                                    <div className={`event-item level-${event.level}`} key={idx}>
                                        <div className="event-item-top">
                                            <span className="event-icon">{event.icon}</span>
                                            <div className="event-item-text">
                                                <div className="event-title">{pickLang(event.title, language)}</div>
                                                <div className="event-time">{event.time}</div>
                                            </div>
                                        </div>
                                        <ul className="event-details">
                                            {lines.map((line, i) => (
                                                <li key={i}>{line}</li>
                                            ))}
                                        </ul>
                                        {event.actionHint && (
                                            <div className="event-action-hint">
                                                <strong>{language === 'hi' ? 'सुझाव:' : language === 'mr' ? 'शिफारस केलेली कृती:' : 'Recommended Action:'}</strong>{' '}
                                                {pickLang(event.actionHint, language)}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="intelligence-panel">
                        <div className="head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                            <div>
                                <h1>D. WATER INTELLIGENCE & RECOMMENDATIONS</h1>
                                <p className="subtext">Automated agronomic observations & actions</p>
                            </div>
                            <AudioVoiceButton
                                text={formatRecommendationSpeech(dynamicRecommendations, 'en')}
                                hindiText={formatRecommendationSpeech(dynamicRecommendations, 'hi')}
                                marathiText={formatRecommendationSpeech(dynamicRecommendations, 'mr')}
                                label="Read All"
                            />
                        </div>

                        <ul className="intelligence-list">
                            {dynamicRecommendations.map((rec, idx) => {
                                const meta = PRIORITY_META[rec.priority] || PRIORITY_META.ADVISORY;
                                return (
                                    <li
                                        key={idx}
                                        className="smart-rec-item"
                                        style={{ borderLeftColor: meta.color, background: meta.bg }}
                                    >
                                        <div className="smart-rec-body">
                                            <div className="smart-rec-top">
                                                <span
                                                    className="smart-rec-badge"
                                                    style={{ background: meta.color, color: '#ffffff' }}
                                                >
                                                    {pickLang(meta.label, language)}
                                                </span>
                                                <span className="smart-rec-title">{pickLang(rec.title, language)}</span>
                                            </div>
                                            <p className="smart-rec-action">{pickLang(rec.action, language)}</p>
                                        </div>
                                        <AudioVoiceButton
                                            text={`${pickLang(rec.title, 'en')}. ${pickLang(rec.action, 'en')}`}
                                            hindiText={`${pickLang(rec.title, 'hi')}। ${pickLang(rec.action, 'hi')}`}
                                            marathiText={`${pickLang(rec.title, 'mr')}. ${pickLang(rec.action, 'mr')}`}
                                            label="Listen"
                                            className="btn-micro"
                                        />
                                    </li>
                                );
                            })}
                        </ul>
                    </div>

                </div>

            </div>

            <div className="downc">

                <div className="dlayout">

                    <div className="head">
                        <h1>Download Reports</h1>
                        <p className="subtext">Export structured telemetry reports</p>
                    </div>

                    <button onClick={() => downloadReport('daily')}>Daily</button>
                    <button onClick={() => downloadReport('weekly')}>Weekly</button>
                    <button onClick={() => downloadReport('monthly')}>Monthly</button>

                </div>

            </div>

            <Footer />

        </div>
    );
};

export default WaterQualityDashboard;