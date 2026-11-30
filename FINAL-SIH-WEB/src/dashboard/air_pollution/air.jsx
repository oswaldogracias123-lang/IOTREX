import { useEffect, useState } from 'react';
import Header from '../../components/Header';
import Nav from '../../components/Nav';
import Footer from '../../components/Footer';
import DashboardSubNav from '../../components/DashboardSubNav';
import AudioVoiceButton from '../../components/AudioVoiceButton';
import RainForecastBanner from '../../components/RainForecastBanner';
import { useLanguage } from '../../context/LanguageContext';
import { fetchLatestSensorData, fetchAirQualityLogs, getCachedSensorData, subscribeLiveTelemetry } from '../../api/dataService';
import {
    PRIORITY_META,
    pickLang,
    buildAirIntelligence,
    formatRecommendationSpeech,
    formatEventsSpeech
} from '../../utils/agronomicAdvisor';

import {
    initCharts,
    applyGraphFilter,
    downloadReport,
    destroyCharts,
    calculateHeatIndex,
    calculateEvapotranspiration
} from '../mainfunction';

import './air.css';

const toFiniteNumber = (v) => {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
};

const DEFAULT_AIR_STATS = {
    avgTemp: 'N/A',
    minTemp: 'N/A',
    maxTemp: 'N/A',
    avgHum: 'N/A',
    minHum: 'N/A',
    maxHum: 'N/A'
};

const AirPollutionDashboard = () => {
    const { language, t } = useLanguage();
    const [alertDismissed, setAlertDismissed] = useState(false);
    const [sseStatus, setSseStatus] = useState('connecting');

    const [telemetry, setTelemetry] = useState(() => {
        const c = getCachedSensorData();
        const n1 = c?.node1 || {};
        const tVal = toFiniteNumber(n1.temperature ?? c?.temperature);
        const hVal = toFiniteNumber(n1.humidity ?? c?.humidity);
        const lVal = toFiniteNumber(n1.lux ?? c?.lux);
        return {
            device: 'ESP32-S3-01',
            node1Online: Boolean(n1.online),
            isPreviousData: Boolean(c && tVal !== null),
            lastSeenTime: (n1.lastSeen || c?.timestamp) ? new Date(n1.lastSeen || c.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null,
            temperature: tVal !== null ? tVal.toFixed(1) : null,
            humidity: hVal !== null ? hVal.toFixed(1) : null,
            lux: lVal !== null ? lVal.toFixed(2) : null,
            gasDetected: n1.gasDetected ?? c?.gasDetected ?? null,
            rainDetected: n1.rainDetected ?? c?.rainDetected ?? null,
            growLightState: 'OFF',
            growLightMode: 'AUTO'
        };
    });

    const [stats, setStats] = useState(() => {
        try {
            const raw = localStorage.getItem('iotrex_air_stats_v1');
            const parsed = raw ? JSON.parse(raw) : null;
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                return { ...DEFAULT_AIR_STATS, ...parsed };
            }
        } catch {}
        return { ...DEFAULT_AIR_STATS };
    });

    const fetchLiveData = async () => {
        try {
            const [data, controlsRes] = await Promise.all([
                fetchLatestSensorData(),
                fetch('/api/controls').then(r => r.ok ? r.json() : null).catch(() => null)
            ]);
            const growLightActuator = controlsRes?.data?.find(a => a.actuator_type === 'grow_lights');

            if (data && typeof data === 'object') {
                const node1 = data.node1 || {};
                const online = Boolean(node1.online ?? (data.timestamp && Date.now() - new Date(data.timestamp).getTime() < 30000));

                let tempVal = node1.temperature ?? data.temperature ?? null;
                let humVal = node1.humidity ?? data.humidity ?? null;
                let luxVal = node1.lux ?? data.lux ?? null;
                let gasVal = node1.gasDetected ?? data.gasDetected ?? null;
                let rainVal = node1.rainDetected ?? data.rainDetected ?? null;
                let isPreviousData = Boolean(node1.isPreviousData || data.status === 'FALLBACK_DATABASE');
                let lastSeenTime = node1.lastSeen || node1.recorded_at || null;

                // Fallback to previous data from the database if temperature is missing or live node is offline
                if (tempVal === null || (!online && !isPreviousData)) {
                    try {
                        const { data: dbLogs } = await fetchAirQualityLogs(1);
                        if (dbLogs && dbLogs.length > 0) {
                            const latest = dbLogs[0];
                            tempVal = tempVal ?? latest.current_temperature ?? null;
                            humVal = humVal ?? latest.current_humidity ?? null;
                            luxVal = luxVal ?? latest.lux_value ?? null;
                            gasVal = gasVal ?? (latest.gas_detected === true || latest.smoke_gas_status === 'DETECTED' || latest.smoke_gas_status === 'GAS_DETECTED');
                            rainVal = rainVal ?? Boolean(latest.rain_detected);
                            isPreviousData = true;
                            lastSeenTime = lastSeenTime || latest.recorded_at;
                        }
                    } catch (_err) {}
                }

                const tempNum = toFiniteNumber(tempVal);
                const humNum = toFiniteNumber(humVal);
                const luxNum = toFiniteNumber(luxVal);

                setTelemetry({
                    device: 'ESP32-S3-01',
                    node1Online: online,
                    isPreviousData,
                    lastSeenTime: lastSeenTime ? new Date(lastSeenTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null,
                    temperature: (online || isPreviousData) && tempNum !== null ? tempNum.toFixed(1) : null,
                    humidity: (online || isPreviousData) && humNum !== null ? humNum.toFixed(1) : null,
                    lux: (online || isPreviousData) && luxNum !== null ? luxNum.toFixed(2) : null,
                    gasDetected: (online || isPreviousData) && gasVal !== null ? Boolean(gasVal) : null,
                    rainDetected: (online || isPreviousData) && rainVal !== null ? Boolean(rainVal) : null,
                    growLightState: growLightActuator
                        ? growLightActuator.current_state
                        : (typeof data.grow_light === 'boolean' ? (data.grow_light ? 'ON' : 'OFF') : (data.grow_lights || 'OFF')),
                    growLightMode: growLightActuator ? (growLightActuator.control_mode === 'AUTOMATIC' ? 'AUTO' : growLightActuator.current_state) : 'AUTO'
                });
            } else {
                setTelemetry(prev => ({ ...prev, node1Online: false }));
            }
        } catch (_err) {
            setTelemetry(prev => ({ ...prev, node1Online: false }));
        }
    };

    const fetchHistoricalStats = async () => {
        try {
            const { data } = await fetchAirQualityLogs(50);
            if (data && Array.isArray(data) && data.length > 0) {
                const temps = data
                    .filter(d => d.current_temperature !== null && d.current_temperature !== undefined && d.current_temperature !== '')
                    .map(d => Number(d.current_temperature))
                    .filter(v => Number.isFinite(v));

                const hums = data
                    .filter(d => d.current_humidity !== null && d.current_humidity !== undefined && d.current_humidity !== '')
                    .map(d => Number(d.current_humidity))
                    .filter(v => Number.isFinite(v));

                const nextStats = {
                    avgTemp: temps.length ? (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1) : 'N/A',
                    minTemp: temps.length ? Math.min(...temps).toFixed(1) : 'N/A',
                    maxTemp: temps.length ? Math.max(...temps).toFixed(1) : 'N/A',
                    avgHum: hums.length ? (hums.reduce((a, b) => a + b, 0) / hums.length).toFixed(1) : 'N/A',
                    minHum: hums.length ? Math.min(...hums).toFixed(1) : 'N/A',
                    maxHum: hums.length ? Math.max(...hums).toFixed(1) : 'N/A'
                };
                setStats(nextStats);
                try { localStorage.setItem('iotrex_air_stats_v1', JSON.stringify(nextStats)); } catch {}
            } else {
                setStats({
                    avgTemp: 'N/A',
                    minTemp: 'N/A',
                    maxTemp: 'N/A',
                    avgHum: 'N/A',
                    minHum: 'N/A',
                    maxHum: 'N/A'
                });
            }
        } catch (_err) { }
    };

    const handleLightControl = async (targetAction) => {
        try {
            const res = await fetch('/api/pi/led/control', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: targetAction })
            });
            if (res.ok) {
                const json = await res.json();
                setTelemetry(prev => ({
                    ...prev,
                    growLightState: json.state || (targetAction === 'ON' ? 'ON' : targetAction === 'OFF' ? 'OFF' : prev.growLightState),
                    growLightMode: targetAction
                }));
            }
        } catch (e) {
            console.warn('Grow light control command error:', e.message);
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
                const air = payload?.air;
                const light = payload?.light;
                if (!air && !light) return;
                const tempNum = toFiniteNumber(air?.current_temperature);
                const humNum = toFiniteNumber(air?.current_humidity);
                const luxNum = toFiniteNumber(light?.lux_value ?? air?.lux_value);
                const recordedAt = air?.recorded_at || light?.recorded_at || payload.timestamp;
                const isFresh = recordedAt && (Date.now() - new Date(recordedAt).getTime() < 60000);
                setTelemetry(prev => ({
                    ...prev,
                    node1Online: Boolean(isFresh || prev.node1Online),
                    isPreviousData: !isFresh,
                    lastSeenTime: recordedAt ? new Date(recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : prev.lastSeenTime,
                    temperature: tempNum !== null ? tempNum.toFixed(1) : prev.temperature,
                    humidity: humNum !== null ? humNum.toFixed(1) : prev.humidity,
                    lux: luxNum !== null ? luxNum.toFixed(2) : prev.lux,
                    gasDetected: air?.gas_detected !== undefined ? Boolean(air.gas_detected) : prev.gasDetected,
                    rainDetected: air?.rain_detected !== undefined ? Boolean(air.rain_detected) : prev.rainDetected
                }));
            },
            (status) => {
                sseConnected = status === 'connected';
                setSseStatus(status);
            }
        );

        const liveInterval = setInterval(() => {
            if (typeof document !== 'undefined' && document.hidden) return;
            // When SSE is streaming live, only sync actuator states periodically; otherwise poll normally
            if (sseConnected) {
                fetch('/api/controls').then(r => r.ok ? r.json() : null).then(controlsRes => {
                    const growLightActuator = controlsRes?.data?.find(a => a.actuator_type === 'grow_lights');
                    if (growLightActuator) {
                        setTelemetry(prev => ({
                            ...prev,
                            growLightState: growLightActuator.current_state,
                            growLightMode: growLightActuator.control_mode === 'AUTOMATIC' ? 'AUTO' : growLightActuator.current_state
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

    const tempNum = toFiniteNumber(telemetry.temperature);
    const humNum = toFiniteNumber(telemetry.humidity);
    const luxNum = toFiniteNumber(telemetry.lux);
    const minTempNum = toFiniteNumber(stats.minTemp);
    const maxTempNum = toFiniteNumber(stats.maxTemp);

    const heatIndex = ((telemetry.node1Online || telemetry.isPreviousData) && tempNum !== null && humNum !== null)
        ? toFiniteNumber(calculateHeatIndex(tempNum, humNum))
        : null;

    const hasValidEtData = (telemetry.node1Online || telemetry.isPreviousData) && tempNum !== null && humNum !== null;
    const etData = hasValidEtData
        ? calculateEvapotranspiration(
            tempNum,
            humNum,
            luxNum !== null ? luxNum : 1500,
            minTempNum !== null ? minTempNum : 24,
            maxTempNum !== null ? maxTempNum : 34
        )
        : null;

    const calculateAirQualityScore = () => {
        if (tempNum === null && humNum === null && telemetry.gasDetected === null) return null;
        let score = 100;

        if (tempNum !== null) {
            if (tempNum < 15 || tempNum > 38) score -= 30;
            else if (tempNum < 20 || tempNum > 32) score -= 15;
        }
        if (humNum !== null) {
            if (humNum < 30 || humNum > 85) score -= 25;
            else if (humNum < 45 || humNum > 75) score -= 10;
        }
        if (telemetry.gasDetected) {
            score -= 50;
        }
        return Math.max(0, Math.min(100, Math.round(score)));
    };
    const envScore = calculateAirQualityScore();

    const getEnvironmentRating = (score) => {
        if (score === null) return { rating: 'NO DATA', color: '#64748b' };
        if (score >= 85) return { rating: language === 'hi' ? 'इष्टतम' : language === 'mr' ? 'उत्तम' : 'OPTIMAL', color: '#16a34a' };
        if (score >= 70) return { rating: language === 'hi' ? 'अनुकूल' : language === 'mr' ? 'अनुकूल' : 'FAVORABLE', color: '#0284c7' };
        if (score >= 50) return { rating: language === 'hi' ? 'मध्यम' : language === 'mr' ? 'मध्यम' : 'MODERATE', color: '#d97706' };
        return { rating: language === 'hi' ? 'गंभीर' : language === 'mr' ? 'गंभीर' : 'CRITICAL', color: '#dc2626' };
    };
    const envStatus = getEnvironmentRating(envScore);

    const alertSpeechEn = envScore !== null
        ? `Environment overall score is ${envScore} out of 100, rated ${envStatus.rating}. Temperature is ${telemetry.temperature || 'N/A'} degrees Celsius, humidity is ${telemetry.humidity || 'N/A'} percent.`
        : `Environment status score is currently awaiting sensor reading.`;

    const alertSpeechHi = envScore !== null
        ? `पर्यावरण का समग्र स्कोर 100 में से ${envScore} है, स्थिति: ${envStatus.rating}। तापमान ${telemetry.temperature || 'N/A'}°C, आर्द्रता ${telemetry.humidity || 'N/A'}%।`
        : `पर्यावरण का स्कोर सेंसर डेटा की प्रतीक्षा कर रहा है।`;

    const alertSpeechMr = envScore !== null
        ? `पर्यावरण एकूण गुणांक 100 पैकी ${envScore} आहे, स्थिती: ${envStatus.rating}. तापमान ${telemetry.temperature || 'उपलब्ध नाही'} डिग्री सेल्सिअस, आर्द्रता ${telemetry.humidity || 'उपलब्ध नाही'} टक्के.`
        : `पर्यावरण सेन्सर डेटाची वाट पाहत आहे.`;

    const { events: dynamicEvents, recommendations: dynamicRecommendations } = buildAirIntelligence(telemetry, heatIndex, etData);

    return (
        <div className="air-pollution-page">

            <Header />
            <Nav />
            <DashboardSubNav />

            <div className="dashboard">

                <div className="overview">

                    <div className="head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                        <h1>{t('dashCommon.overview')}</h1>
                        <AudioVoiceButton
                            text={`Air and Pollution Overview. Environment Status: ${envScore !== null ? `${envScore} out of 100, ${envStatus.rating}` : 'not available'}. Gas and Smoke: ${telemetry.gasDetected ? 'Gas Detected' : 'Normal'}. Grow Light: ${telemetry.growLightState || 'OFF'}. Heat Index: ${heatIndex !== null ? `${heatIndex} degrees Celsius` : 'not available'}. Rain Sensor: ${telemetry.rainDetected ? 'Rain Detected' : 'No Rain'}. Drought and ET0 Loss: ${etData ? `${etData.et0} millimeters per day` : 'not available'}. Light Intensity: ${telemetry.lux !== null ? `${telemetry.lux} lux` : 'not available'}. Current Temperature: ${telemetry.temperature !== null ? `${telemetry.temperature} degrees Celsius` : 'not available'}, Average ${stats.avgTemp}, Minimum ${stats.minTemp}, Maximum ${stats.maxTemp}. Current Humidity: ${telemetry.humidity !== null ? `${telemetry.humidity} percent` : 'not available'}, Average ${stats.avgHum}, Minimum ${stats.minHum}, Maximum ${stats.maxHum}.`}
                            hindiText={`वायु एवं प्रदूषण अवलोकन। पर्यावरण स्थिति: ${envScore !== null ? `100 में से ${envScore}, ${envStatus.rating}` : 'उपलब्ध नहीं'}। गैस और धुआँ: ${telemetry.gasDetected ? 'गैस का पता चला' : 'सामान्य'}। ग्रो लाइट: ${telemetry.growLightState === 'ON' ? 'चालू' : 'बंद'}। हीट इंडेक्स: ${heatIndex !== null ? `${heatIndex} डिग्री सेल्सियस` : 'उपलब्ध नहीं'}। वर्षा सेंसर: ${telemetry.rainDetected ? 'वर्षा का पता चला' : 'कोई वर्षा नहीं'}। सूखा और वाष्पोत्सर्जन हानि: ${etData ? `${etData.et0} मिलीमीटर प्रति दिन` : 'उपलब्ध नहीं'}। प्रकाश तीव्रता: ${telemetry.lux !== null ? `${telemetry.lux} लक्स` : 'उपलब्ध नहीं'}। वर्तमान तापमान: ${telemetry.temperature !== null ? `${telemetry.temperature} डिग्री सेल्सियस` : 'उपलब्ध नहीं'}, औसत ${stats.avgTemp}, न्यूनतम ${stats.minTemp}, अधिकतम ${stats.maxTemp}। वर्तमान आर्द्रता: ${telemetry.humidity !== null ? `${telemetry.humidity} प्रतिशत` : 'उपलब्ध नहीं'}, औसत ${stats.avgHum}, न्यूनतम ${stats.minHum}, अधिकतम ${stats.maxHum}।`}
                            marathiText={`हवा आणि प्रदूषण आढावा. पर्यावरण स्थिती: ${envScore !== null ? `100 पैकी ${envScore}, ${envStatus.rating}` : 'उपलब्ध नाही'}. गॅस आणि धूर: ${telemetry.gasDetected ? 'गॅस आढळला' : 'सामान्य'}. ग्रो लाईट: ${telemetry.growLightState === 'ON' ? 'सुरू' : 'बंद'}. उष्णता निर्देशांक: ${heatIndex !== null ? `${heatIndex} डिग्री सेल्सिअस` : 'उपलब्ध नाही'}. पाऊस सेन्सर: ${telemetry.rainDetected ? 'पाऊस सुरू' : 'पाऊस नाही'}. बाष्पोत्सर्जन हानी: ${etData ? `${etData.et0} मिलीमीटर प्रति दिन` : 'उपलब्ध नाही'}. प्रकाश तीव्रता: ${telemetry.lux !== null ? `${telemetry.lux} लक्स` : 'उपलब्ध नाही'}. सध्याचे तापमान: ${telemetry.temperature !== null ? `${telemetry.temperature} डिग्री सेल्सिअस` : 'उपलब्ध नाही'}. सध्याची आर्द्रता: ${telemetry.humidity !== null ? `${telemetry.humidity} टक्के` : 'उपलब्ध नाही'}.`}
                            label={t('dashCommon.speakOverview')}
                        />
                    </div>

                    <RainForecastBanner sseStatus={sseStatus} telemetry={telemetry} faultScope="air" />

                    <div className="main">

                        <div className="left">

                            <div className="status">

                                <h2>ENVIRONMENT STATUS</h2>

                                <p
                                    className="unit"
                                    id="st"
                                    style={{
                                        color: envStatus.color,
                                        fontSize: '32px',
                                        fontWeight: '800'
                                    }}
                                >
                                    {envScore !== null ? `${envScore} / 100` : '--'}
                                </p>

                                <p className="t1" style={{ marginTop: '6px', fontWeight: '700', color: envStatus.color, fontSize: '15px' }}>
                                    OVERALL SCORE: {envStatus.rating}
                                </p>

                            </div>

                            <div className="box1">

                                <h2>HEAT INDEX</h2>

                                <p
                                    className="unit"
                                    id="heatIndex"
                                >
                                    {(telemetry.node1Online || telemetry.isPreviousData) && heatIndex !== null ? heatIndex : 'N/A'}
                                </p>

                                <p className="t1">
                                    Celsius (Feels Like)
                                </p>

                            </div>

                            <div className="box2">

                                <h2>LIGHT</h2>

                                <p
                                    className="unit"
                                    id="lux"
                                >
                                    {(telemetry.node1Online || telemetry.isPreviousData) && telemetry.lux !== null ? telemetry.lux : 'N/A'}
                                </p>

                                <p className="t1">
                                    lux
                                </p>

                            </div>

                        </div>

                        <div className="right">

                            <div className="box3">

                                <h2>GAS/SMOKE</h2>

                                <p
                                    className="unit"
                                    id="smk"
                                    style={{ color: !telemetry.node1Online && !telemetry.isPreviousData ? '#7f8c8d' : (telemetry.gasDetected ? '#c0392b' : '#65b32e') }}
                                >
                                    {!telemetry.node1Online && !telemetry.isPreviousData
                                        ? 'N/A'
                                        : telemetry.gasDetected
                                            ? 'WARNING'
                                            : 'NORMAL'}
                                </p>

                            </div>

                            <div className="box4">

                                <h2>GROW LIGHT</h2>

                                <p
                                    className="unit"
                                    id="growLightDisplay"
                                    style={{ color: !(telemetry.node1Online || telemetry.isPreviousData) ? '#7f8c8d' : (telemetry.growLightState === 'ON' ? '#65b32e' : '#95a5a6') }}
                                >
                                    {(telemetry.node1Online || telemetry.isPreviousData) ? telemetry.growLightState : 'N/A'}
                                </p>

                            </div>

                            <div className="box5">

                                <h2>RAIN SENSOR</h2>

                                <p
                                    className="unit"
                                    id="rain"
                                    style={{ color: !(telemetry.node1Online || telemetry.isPreviousData) ? '#7f8c8d' : (telemetry.rainDetected ? '#2980b9' : '#65b32e') }}
                                >
                                    {!(telemetry.node1Online || telemetry.isPreviousData)
                                        ? 'N/A'
                                        : telemetry.rainDetected
                                            ? 'RAIN DETECTED'
                                            : 'NO RAIN'}
                                </p>

                            </div>

                            <div className="box51">

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <h2>DROUGHT & ET₀ LOSS</h2>
                                    {etData ? (
                                        <span style={{
                                            fontSize: '10px',
                                            padding: '2px 6px',
                                            borderRadius: '4px',
                                            background: etData.droughtRisk === 'SEVERE' ? '#fdeeed' : (etData.droughtRisk === 'MODERATE' ? '#fef3c7' : '#e5f8e5'),
                                            color: etData.droughtRisk === 'SEVERE' ? '#991b1b' : (etData.droughtRisk === 'MODERATE' ? '#92400e' : '#166534'),
                                            fontWeight: '700'
                                        }}>
                                            {etData.droughtRisk} RISK
                                        </span>
                                    ) : null}
                                </div>

                                <p
                                    className="unit"
                                    id="et0"
                                    style={{ fontSize: etData ? '24px' : '18px' }}
                                >
                                    {etData ? (
                                        <>{etData.et0} <span style={{ fontSize: '14px', color: '#666' }}>mm/day</span></>
                                    ) : (
                                        'DATA INSUFFICIENT'
                                    )}
                                </p>

                                <p className="t1">
                                    {etData ? (
                                        <>Need: <strong>{etData.prescribedWaterLiters} L/m²</strong> ({etData.recommendedMinutes}m drip)</>
                                    ) : (
                                        'Live telemetry required for ET₀ calculation'
                                    )}
                                </p>

                            </div>

                        </div>

                    </div>

                    <div className="temp">

                        <div className="box6">

                            <h2>CURRENT TEMPERATURE</h2>

                            <p
                                className="unit"
                                id="ct1"
                            >
                                {(telemetry.node1Online || telemetry.isPreviousData) && telemetry.temperature !== null ? `${telemetry.temperature}` : 'N/A'}
                            </p>

                            <p className="t1">
                                Celsius
                            </p>

                        </div>

                        <div className="box7">

                            <h2>AVERAGE TEMPERATURE</h2>

                            <p
                                className="unit"
                                id="ct2"
                            >
                                {telemetry.node1Online ? stats.avgTemp : (stats.avgTemp !== 'N/A' ? stats.avgTemp : telemetry.temperature || 'N/A')}
                            </p>

                            <p className="t1">
                                Celsius
                            </p>

                        </div>

                        <div className="box8">

                            <h2>MIN TEMPERATURE</h2>

                            <p
                                className="unit"
                                id="ct3"
                            >
                                {(telemetry.node1Online || telemetry.isPreviousData) ? stats.minTemp : 'N/A'}
                            </p>

                            <p className="t1">
                                Celsius
                            </p>

                        </div>

                        <div className="box9">

                            <h2>MAX TEMPERATURE</h2>

                            <p
                                className="unit"
                                id="ct4"
                            >
                                {(telemetry.node1Online || telemetry.isPreviousData) ? stats.maxTemp : 'N/A'}
                            </p>

                            <p className="t1">
                                Celsius
                            </p>

                        </div>

                    </div>

                    <div className="hum">

                        <div className="box10">

                            <h2>CURRENT HUMIDITY</h2>

                            <p
                                className="unit"
                                id="ht1"
                            >
                                {(telemetry.node1Online || telemetry.isPreviousData) && telemetry.humidity !== null ? `${telemetry.humidity}` : 'N/A'}
                            </p>

                            <p className="t1">
                                %
                            </p>

                        </div>

                        <div className="box11">

                            <h2>AVERAGE HUMIDITY</h2>

                            <p
                                className="unit"
                                id="ht2"
                            >
                                {(telemetry.node1Online || telemetry.isPreviousData) ? stats.avgHum : 'N/A'}
                            </p>

                            <p className="t1">
                                %
                            </p>

                        </div>

                        <div className="box12">

                            <h2>MIN HUMIDITY</h2>

                            <p
                                className="unit"
                                id="ht3"
                            >
                                {(telemetry.node1Online || telemetry.isPreviousData) ? stats.minHum : 'N/A'}
                            </p>

                            <p className="t1">
                                %
                            </p>

                        </div>

                        <div className="box13">

                            <h2>MAX HUMIDITY</h2>

                            <p
                                className="unit"
                                id="ht4"
                            >
                                {(telemetry.node1Online || telemetry.isPreviousData) ? stats.maxHum : 'N/A'}
                            </p>

                            <p className="t1">
                                %
                            </p>

                        </div>

                    </div>

                </div>

            </div>

            <div className="dashboard2">

                <div className="controls">

                    <div className="head">
                        <h1>CONTROLS</h1>
                    </div>

                    <div className="panel">

                        <div className="exn">

                            <h2>GROW LIGHT</h2>

                            <p
                                className="exf"
                                id="exf"
                                style={{ color: telemetry.growLightState === 'ON' ? '#65b32e' : '#95a5a6' }}
                            >
                                {telemetry.growLightState}
                            </p>

                        </div>

                        <div className="modes">

                            <h2>GROW LIGHT CONTROL</h2>

                            <div className="m1">

                                <input
                                    type="radio"
                                    name="growLightControlMode"
                                    id="light_mode_on"
                                    checked={telemetry.growLightMode === 'ON'}
                                    onChange={() => handleLightControl('ON')}
                                />

                                <label htmlFor="light_mode_on">
                                    ON
                                </label>

                                <input
                                    type="radio"
                                    name="growLightControlMode"
                                    id="light_mode_off"
                                    checked={telemetry.growLightMode === 'OFF'}
                                    onChange={() => handleLightControl('OFF')}
                                />

                                <label htmlFor="light_mode_off">
                                    OFF
                                </label>

                                <input
                                    type="radio"
                                    name="growLightControlMode"
                                    id="light_mode_auto"
                                    checked={telemetry.growLightMode === 'AUTO'}
                                    onChange={() => handleLightControl('AUTO')}
                                />

                                <label htmlFor="light_mode_auto">
                                    AUTO
                                </label>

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
                                    onChange={() =>
                                        applyGraphFilter('daily')
                                    }
                                />

                                <label htmlFor="daily">
                                    DAILY
                                </label>

                                <input
                                    type="radio"
                                    name="graphFilter"
                                    id="weekly"
                                    onChange={() =>
                                        applyGraphFilter('weekly')
                                    }
                                />

                                <label htmlFor="weekly">
                                    WEEKLY
                                </label>

                                <input
                                    type="radio"
                                    name="graphFilter"
                                    id="monthly"
                                    onChange={() =>
                                        applyGraphFilter('monthly')
                                    }
                                />

                                <label htmlFor="monthly">
                                    MONTHLY
                                </label>

                            </div>

                        </div>

                    </div>

                </div>

            </div>

            <div className="graphs">

                <div className="glayout">

                    <div className="head">
                        <h1>GRAPHS</h1>
                    </div>

                    <div className="gly1">

                        <div className="c1">
                            <canvas id="TemperatureTrend"></canvas>
                        </div>

                        <div className="c2">
                            <canvas id="HumidityTrend"></canvas>
                        </div>

                        <div className="c3">
                            <canvas id="LightTrend"></canvas>
                        </div>

                    </div>

                    <div className="c4">

                        <canvas id="ClimateDynamicsChart"></canvas>

                    </div>

                    <div className="gly2">

                        <div className="c5">
                            <canvas id="HeatIndexTrend"></canvas>
                        </div>

                        <div className="c6">
                            <canvas id="DewPointTrend"></canvas>
                        </div>

                        <div className="c7">
                            <canvas id="VPDDynamics"></canvas>
                        </div>

                    </div>

                </div>

            </div>

            <div className="alert-section-wrapper">

                {!alertDismissed && (
                    <div
                        className="air-alert-banner"
                        style={{
                            borderColor: !(telemetry.node1Online || telemetry.isPreviousData) ? '#7f8c8d' : (telemetry.gasDetected ? '#c0392b' : telemetry.rainDetected ? '#2980b9' : '#65b32e'),
                            background: !(telemetry.node1Online || telemetry.isPreviousData)
                                ? 'linear-gradient(135deg, #f2f4f4 0%, #e5e8e8 100%)'
                                : telemetry.gasDetected
                                    ? 'linear-gradient(135deg, #fbeaea 0%, #f7d5d5 100%)'
                                    : telemetry.rainDetected
                                        ? 'linear-gradient(135deg, #e9f2fb 0%, #d2e5f8 100%)'
                                        : 'linear-gradient(135deg, #e5f3df 0%, #d5edd0 100%)'
                        }}
                    >
                        <div className="alert-banner-left">
                            <div className="alert-banner-text">
                                <h3 style={{ color: !(telemetry.node1Online || telemetry.isPreviousData) ? '#566573' : (telemetry.gasDetected ? '#962d22' : telemetry.rainDetected ? '#1a5276' : '#124500') }}>
                                    {!(telemetry.node1Online || telemetry.isPreviousData)
                                        ? 'NODE 1 SENSOR CONNECTION LOST'
                                        : telemetry.gasDetected
                                            ? 'CRITICAL ALERT: GAS / SMOKE LEVEL ABOVE THRESHOLD'
                                            : telemetry.rainDetected
                                                ? 'METEOROLOGICAL ADVISORY: PRECIPITATION DETECTED'
                                                : tempNum !== null && tempNum > 35
                                                    ? 'THERMAL WATCH: ELEVATED CANOPY TEMPERATURE'
                                                    : 'SYSTEM HEALTH ALERT: ATMOSPHERIC PARAMETERS NOMINAL'}
                                </h3>
                                <p style={{ color: !(telemetry.node1Online || telemetry.isPreviousData) ? '#566573' : (telemetry.gasDetected ? '#78281f' : telemetry.rainDetected ? '#154360' : '#335522') }}>
                                    {!(telemetry.node1Online || telemetry.isPreviousData)
                                        ? 'Node 1 (Atmospheric) is offline or unreachable. Check hardware power and Wi-Fi connection.'
                                        : telemetry.gasDetected
                                            ? 'Gas/smoke level is above the configured threshold. Inspect growing area immediately.'
                                            : telemetry.rainDetected
                                                ? 'Active rainfall detected. Review greenhouse louvers and irrigation requirements.'
                                                : tempNum !== null && tempNum > 35
                                                    ? `Canopy temperature is ${telemetry.temperature}°C. High heat condition detected.`
                                                    : 'Sensors are streaming nominal telemetry within agronomic targets.'}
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
                                    background: envStatus.color
                                }}
                            >
                                OVERALL SCORE: {envScore !== null ? `${envScore}/100` : '--'} ({envStatus.rating})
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
                                <h1>AIR QUALITY ALERTS & SYSTEM EVENTS</h1>
                                <p className="subtext">Atmospheric telemetry logs and threshold observations</p>
                            </div>
                            <AudioVoiceButton
                                text={formatEventsSpeech(dynamicEvents, { en: 'Air Quality Alerts and System Events' }, 'en')}
                                hindiText={formatEventsSpeech(dynamicEvents, { hi: 'वायु गुणवत्ता अलर्ट एवं सिस्टम घटनाएं' }, 'hi')}
                                marathiText={formatEventsSpeech(dynamicEvents, { mr: 'हवा गुणवत्ता इशारे आणि सिस्टम नोंदी' }, 'mr')}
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
                                <h1>D. AIR INTELLIGENCE & RECOMMENDATIONS</h1>
                                <p className="subtext">Automated climate control observations & actions</p>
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
                        <h1>
                            Download Reports
                        </h1>
                    </div>

                    <button
                        onClick={() =>
                            downloadReport('daily')
                        }
                    >
                        Daily
                    </button>

                    <button
                        onClick={() =>
                            downloadReport('weekly')
                        }
                    >
                        Weekly
                    </button>

                    <button
                        onClick={() =>
                            downloadReport('monthly')
                        }
                    >
                        Monthly
                    </button>

                </div>

            </div>

            <Footer />

        </div>
    );
};

export default AirPollutionDashboard;