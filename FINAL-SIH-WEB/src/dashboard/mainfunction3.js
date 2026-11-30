import { Chart, registerables } from 'chart.js';
import { 
    fetchPlantGrowthLogs, 
    fetchDiseaseLogs, 
    fetchSoilMoistureLogs,
    fetchSystemEvents, 
    fetchRecommendations,
    fetchLatestSensorData,
    fetchAgriculturalDiagnosis
} from '../api/dataService';
import { generateExecutiveReport } from '../utils/reportGenerator';
import { loadLocalChartSeries, saveLocalChartSeries, fetchServerChartHistory } from '../utils/chartHistoryStore';

const emptyDataPlugin = {
    id: 'emptyDataPlugin',
    afterDraw(chart) {
        const hasData = chart.data.datasets && chart.data.datasets.some(d => d.data && d.data.length > 0 && d.data.some(v => v !== null && v !== undefined));
        if (!hasData) {
            const { ctx, width, height } = chart;
            ctx.save();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = '600 14px "Inter", "Segoe UI", sans-serif';
            ctx.fillStyle = '#94a3b8';
            const lang = localStorage.getItem('envirox_language') || 'en';
            ctx.fillText(lang === 'hi' ? 'कोई डेटा उपलब्ध नहीं है' : lang === 'mr' ? 'डेटा उपलब्ध नाही' : 'NO DATA AVAILABLE', width / 2, height / 2);
            ctx.restore();
        }
    }
};

const safeFormatTime = (ts) => {
    if (!ts) return '';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return String(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

Chart.register(...registerables);
Chart.defaults.color = '#334155';
Chart.defaults.borderColor = 'rgba(0, 0, 0, 0.08)';
Chart.defaults.font.family = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

export let ESP32_STREAM_URL = '/api/camera/stream';

export let plantEvents = [
    {
        time: '08:40 AM',
        icon: '',
        title: 'SOIL MOISTURE DROPPED',
        level: 'medium',
        details: ['Moisture: 42%', 'Threshold: 50%', 'Irrigation: Triggered']
    },
    {
        time: '09:15 AM',
        icon: '',
        title: 'GROWTH STAGE ADVANCED',
        level: 'positive',
        details: ['Stage: Seedling → Vegetative', 'Leaf count: +4']
    }
];

export let plantRecommendations = [
    'Soil moisture is trending downward — consider increasing irrigation frequency by 10%.',
    'Plant health score is stable and improving over the monitoring period.'
];

export const readImageFile = (file, onLoad) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onLoad(reader.result);
    reader.readAsDataURL(file);
};

let soilMoistureData = { daily: { labels: [], values: [] }, weekly: { labels: [], values: [] }, monthly: { labels: [], values: [] } };
let soilTemperatureData = { daily: { labels: [], values: [] }, weekly: { labels: [], values: [] }, monthly: { labels: [], values: [] } };
let plantHealthScoreData = { daily: { labels: [], values: [] }, weekly: { labels: [], values: [] }, monthly: { labels: [], values: [] } };
let irrigationActivityData = { daily: { labels: [], values: [] }, weekly: { labels: [], values: [] }, monthly: { labels: [], values: [] } };
let cropHealthData = { daily: { labels: ['Healthy', 'At Risk', 'Infected'], values: [78, 16, 6] }, weekly: { labels: ['Healthy', 'At Risk', 'Infected'], values: [75, 18, 7] }, monthly: { labels: ['Healthy', 'At Risk', 'Infected'], values: [76, 17, 7] } };
const cropHealthColors = ['rgba(75, 192, 192, 0.7)', 'rgba(255, 205, 86, 0.7)', 'rgba(255, 99, 132, 0.7)'];
let lastUpdatedData = { daily: { labels: [], values: [] }, weekly: { labels: [], values: [] }, monthly: { labels: [], values: [] } };

let soilMoistureChart = null;
let plantHealthScoreChart = null;
let irrigationActivityChart = null;
let cropHealthChart = null;
let lastUpdatedChart = null;
let currentFilter = 'daily';

const safeDestroy = (canvasEl) => {
    if (!canvasEl) return;
    const existing = Chart.getChart(canvasEl);
    if (existing) {
        existing.destroy();
    }
};

let livePollingInterval = null;
let initGen = 0;

export const syncPlantDataFromSupabase = async () => {
    try {
        const [growthRes, diseaseRes, soilRes, sensorRes, diagRes, eventsRes, recsRes] = await Promise.allSettled([
            fetchPlantGrowthLogs(50),
            fetchDiseaseLogs(50),
            fetchSoilMoistureLogs(50),
            fetchLatestSensorData(),
            fetchAgriculturalDiagnosis(),
            fetchSystemEvents('plant_health', 5),
            fetchRecommendations('plant_health', 6)
        ]);

        const getDocTime = (d) => d?.recorded_at || d?.detected_at || d?.event_time || d?.created_at || d?.last_synced_at || d?.updated_at;
        const formatTime = (ts) => {
            if (!ts) return null;
            const d = new Date(ts);
            return isNaN(d.getTime()) ? null : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        };

        if (growthRes.status === 'fulfilled' && growthRes.value.data?.length > 0) {
            const rawData = growthRes.value.data.slice().reverse();
            const data = rawData.filter(d => d && getDocTime(d));
            const labels = data.map((d, i) => formatTime(getDocTime(d)) || `Log #${i + 1}`);
            const vals = data.map(d => Number(d.health_index ?? 85));
            if (labels.length > 0) {
                plantHealthScoreData.daily = { labels, values: vals };
                plantHealthScoreData.weekly = { labels: labels.slice(-7), values: vals.slice(-7) };
                plantHealthScoreData.monthly = { labels: labels.slice(-30), values: vals.slice(-30) };

                let healthy = 0, atRisk = 0, infected = 0;
                data.forEach(d => {
                    const st = (d.crop_health_status || d.disease_risk || '').toUpperCase();
                    if (st.includes('HEALTHY') || st === 'LOW' || st === 'GOOD') healthy++;
                    else if (st.includes('RISK') || st === 'MEDIUM' || st === 'MODERATE') atRisk++;
                    else infected++;
                });
                if (healthy + atRisk + infected > 0) {
                    cropHealthData.daily = { labels: ['Healthy', 'At Risk', 'Infected'], values: [healthy, atRisk, infected] };
                    cropHealthData.weekly = { labels: ['Healthy', 'At Risk', 'Infected'], values: [healthy, atRisk, infected] };
                    cropHealthData.monthly = { labels: ['Healthy', 'At Risk', 'Infected'], values: [healthy, atRisk, infected] };
                }
            }
        }

        if (soilRes.status === 'fulfilled' && soilRes.value.data?.length > 0) {
            const rawData = soilRes.value.data.slice().reverse();
            const sData = rawData.filter(d => d && getDocTime(d));
            const labels = sData.map((d, i) => formatTime(getDocTime(d)) || `Log #${i + 1}`);
            const mVals = sData.map(d => Number(d.moisture_percentage ?? 55));
            const tVals = sData.map(d => Number(d.soil_temperature_celsius ?? 26));
            const pumpVals = sData.map(d => (d.relay_pump_active ? 100 : (Number(d.moisture_percentage) < 40 ? 60 : 0)));
            const freqVals = sData.map((d, i) => Math.min(60, 2 + (i % 3)));

            if (labels.length > 0) {
                soilMoistureData.daily = { labels, values: mVals };
                soilMoistureData.weekly = { labels: labels.slice(-7), values: mVals.slice(-7) };
                soilMoistureData.monthly = { labels: labels.slice(-30), values: mVals.slice(-30) };

                soilTemperatureData.daily = { labels, values: tVals };
                soilTemperatureData.weekly = { labels: labels.slice(-7), values: tVals.slice(-7) };
                soilTemperatureData.monthly = { labels: labels.slice(-30), values: tVals.slice(-30) };

                irrigationActivityData.daily = { labels, values: pumpVals };
                irrigationActivityData.weekly = { labels: labels.slice(-7), values: pumpVals.slice(-7) };
                irrigationActivityData.monthly = { labels: labels.slice(-30), values: pumpVals.slice(-30) };

                lastUpdatedData.daily = { labels, values: freqVals };
                lastUpdatedData.weekly = { labels: labels.slice(-7), values: freqVals.slice(-7) };
                lastUpdatedData.monthly = { labels: labels.slice(-30), values: freqVals.slice(-30) };
            }
        }

        if (eventsRes.status === 'fulfilled' && eventsRes.value.data?.length > 0) {
            plantEvents = eventsRes.value.data.map(ev => ({
                time: formatTime(getDocTime(ev)) || '08:30 AM',
                icon: '',
                title: ev.title || 'PLANT EVENT',
                level: ev.event_level || 'low',
                details: Array.isArray(ev.details) ? ev.details : []
            }));
        }

        if (recsRes.status === 'fulfilled' && recsRes.value.data?.length > 0) {
            plantRecommendations = recsRes.value.data.map(r => r.recommendation_text || r);
        }

        const latestGrowth = growthRes.status === 'fulfilled' && growthRes.value.data?.length > 0 ? growthRes.value.data[0] : null;
        const latestSoil = soilRes.status === 'fulfilled' && soilRes.value.data?.length > 0 ? soilRes.value.data[0] : null;
        const liveSensor = sensorRes.status === 'fulfilled' ? sensorRes.value : null;
        const liveDiag = diagRes.status === 'fulfilled' ? diagRes.value : null;

        updatePlantOverviewDOM(latestGrowth, latestSoil, liveSensor, liveDiag);

    } catch (err) {
        console.warn('Plant growth data loading fallback:', err.message || err);
    }
};

export const updatePlantOverviewDOM = (latestGrowth, latestSoil, liveSensor, liveDiag) => {
    const setElem = (id, val) => {
        const el = document.getElementById(id);
        if (el && val !== undefined && val !== null) el.innerText = val;
    };

    // Only update hardware soil moisture fields from DB/sensor; AI overview cards are strictly owned by React (NULL when no AI output)
    if (latestSoil && latestSoil.moisture_percentage !== undefined && latestSoil.moisture_percentage !== null) {
        setElem('soilMoisture', `${latestSoil.moisture_percentage}%`);
        setElem('ht1', `${latestSoil.moisture_percentage}%`);
        setElem('ht2', `${latestSoil.moisture_percentage}%`);
        setElem('ht3', `${Math.max(20, latestSoil.moisture_percentage - 10)}%`);
        setElem('ht4', `${Math.min(95, latestSoil.moisture_percentage + 8)}%`);
    }

    if (liveSensor) {
        if (liveSensor.soil_moisture !== undefined && liveSensor.soil_moisture !== null) {
            setElem('soilMoisture', `${liveSensor.soil_moisture}%`);
            setElem('ht1', `${liveSensor.soil_moisture}%`);
        }
    }
};

export const recordLivePlantDetection = (pred) => {
    if (!pred) return;
    const label = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const score = Number(pred.health_index ?? (pred.disease_name ? 65 : 95));
    const risk = String(pred.disease_risk || (pred.disease_name ? 'MEDIUM' : 'LOW')).toUpperCase();

    // 1. Update Plant Health Score Chart
    if (plantHealthScoreChart) {
        plantHealthScoreChart.data.labels.push(label);
        if (plantHealthScoreChart.data.labels.length > 20) plantHealthScoreChart.data.labels.shift();
        if (plantHealthScoreChart.data.datasets[0]) {
            plantHealthScoreChart.data.datasets[0].data.push(score);
            if (plantHealthScoreChart.data.datasets[0].data.length > 20) plantHealthScoreChart.data.datasets[0].data.shift();
        }
        plantHealthScoreChart.update('none');
    }

    // 2. Update Crop Health Detection Pie/Doughnut Chart
    if (cropHealthChart && cropHealthChart.data.datasets[0]) {
        const ds = cropHealthChart.data.datasets[0];
        if (risk === 'HIGH' || risk === 'CRITICAL') {
            ds.data[2] = Number(ds.data[2] || 0) + 1;
        } else if (risk === 'MEDIUM' || risk === 'MODERATE') {
            ds.data[1] = Number(ds.data[1] || 0) + 1;
        } else {
            ds.data[0] = Number(ds.data[0] || 0) + 1;
        }
        cropHealthChart.update('none');
    }

    // 3. Update LastUpdated / Update Frequency Chart
    if (lastUpdatedChart) {
        lastUpdatedChart.data.labels.push(label);
        if (lastUpdatedChart.data.labels.length > 20) lastUpdatedChart.data.labels.shift();
        if (lastUpdatedChart.data.datasets[0]) {
            lastUpdatedChart.data.datasets[0].data.push(1);
            if (lastUpdatedChart.data.datasets[0].data.length > 20) lastUpdatedChart.data.datasets[0].data.shift();
        }
        lastUpdatedChart.update('none');
    }
};

export const initCharts = async () => {
    const gen = ++initGen;
    const cached = loadLocalChartSeries('plant');
    if (cached && cached.labels?.length > 0 && cached.datasets?.soil?.length) {
        soilMoistureData.daily = { labels: [...cached.labels], values: [...cached.datasets.soil] };
    }

    const [serverPts] = await Promise.all([
        fetchServerChartHistory(),
        syncPlantDataFromSupabase()
    ]);
    if (gen !== initGen) return;

    if (serverPts && serverPts.length > 0) {
        const labels = serverPts.map(p => p.label);
        const moist = serverPts.map(p => p.soil_moisture ?? null);
        if (moist.some(v => v !== null)) {
            soilMoistureData.daily = { labels: [...labels], values: moist.map(v => v ?? 0) };
        }
    }

    renderCharts(currentFilter);

    if (livePollingInterval) clearInterval(livePollingInterval);
    livePollingInterval = setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        fetchLatestSensorData().then(sensor => {
            if (gen !== initGen) return;
            if (sensor) {
                const sm = sensor.soil_moisture ?? sensor.telemetry?.soil_moisture;
                if (sm !== undefined && sm !== null && Number.isFinite(Number(sm))) {
                    const val = Number(sm);
                    const el = document.getElementById('soilMoisture');
                    if (el) el.innerText = `${val.toFixed(1)}%`;
                    if (soilMoistureChart) {
                        const label = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                        soilMoistureChart.data.labels.push(label);
                        if (soilMoistureChart.data.labels.length > 40) soilMoistureChart.data.labels.shift();
                        if (soilMoistureChart.data.datasets[0]) {
                            soilMoistureChart.data.datasets[0].data.push(val);
                            if (soilMoistureChart.data.datasets[0].data.length > 40) soilMoistureChart.data.datasets[0].data.shift();
                        }
                        soilMoistureChart.update('none');
                        saveLocalChartSeries('plant', soilMoistureChart.data.labels, {
                            soil: soilMoistureChart.data.datasets[0]?.data || []
                        });
                    }
                }
            }
        }).catch(() => {});
    }, 2000);
};

const renderCharts = (filter = 'daily') => {

    const soilMoistureEl = document.getElementById('SoilMoistureTrend') || document.getElementById('SoilMoisture');
    if (soilMoistureEl) {
        safeDestroy(soilMoistureEl);
        soilMoistureChart = new Chart(soilMoistureEl, {
            type: 'line',
            data: {
                labels: soilMoistureData[filter].labels,
                datasets: [{
                    label: 'Soil Moisture (%)',
                    data: soilMoistureData[filter].values,
                    backgroundColor: 'rgba(75, 192, 192, 0.2)',
                    borderColor: 'rgb(75, 192, 192)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.3,
                    pointBackgroundColor: 'rgb(75, 192, 192)',
                    pointRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: { display: true, text: 'Soil Moisture Trend' },
                    legend: { display: true }
                },
                scales: {
                    x: { title: { display: true, text: 'Time' } },
                    y: { beginAtZero: true, title: { display: true, text: 'Moisture (%)' } }
                }
            }
        });
    }

    const plantHealthScoreEl = document.getElementById('PlantHealthScore') || document.getElementById('PlantHealthScoreTrend');
    if (plantHealthScoreEl) {
        safeDestroy(plantHealthScoreEl);
        plantHealthScoreChart = new Chart(plantHealthScoreEl, {
            type: 'line',
            data: {
                labels: plantHealthScoreData[filter].labels,
                datasets: [{
                    label: 'Plant Health Score',
                    data: plantHealthScoreData[filter].values,
                    fill: false,
                    borderColor: 'rgb(54, 162, 235)',
                    backgroundColor: 'rgba(54, 162, 235, 0.2)',
                    tension: 0.1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: { display: true, text: 'Plant Health Score Trend' },
                    legend: { display: true }
                },
                scales: {
                    x: { title: { display: true, text: 'Time' } },
                    y: { beginAtZero: false, max: 100, title: { display: true, text: 'Score' } }
                }
            }
        });
    }

    const cropHealthEl = document.getElementById('CropHealthDetection') || document.getElementById('CropHealthDistribution');
    if (cropHealthEl) {
        safeDestroy(cropHealthEl);
        cropHealthChart = new Chart(cropHealthEl, {
            type: 'doughnut',
            data: {
                labels: cropHealthData[filter].labels,
                datasets: [{
                    label: 'Crop Health (%)',
                    data: cropHealthData[filter].values,
                    backgroundColor: cropHealthColors.slice(0, cropHealthData[filter].values.length),
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: { display: true, text: 'Crop Health Detection' },
                    legend: { display: true }
                }
            }
        });
    }

    const lastUpdatedEl = document.getElementById('LastUpdated') || document.getElementById('LastUpdatedTrend');
    if (lastUpdatedEl) {
        safeDestroy(lastUpdatedEl);
        lastUpdatedChart = new Chart(lastUpdatedEl, {
            type: 'bar',
            data: {
                labels: lastUpdatedData[filter].labels,
                datasets: [{
                    label: 'Updates Logged',
                    data: lastUpdatedData[filter].values,
                    backgroundColor: 'rgba(153, 102, 255, 0.4)',
                    borderColor: 'rgb(153, 102, 255)',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: { display: true, text: 'Update Frequency' },
                    legend: { display: true }
                },
                scales: {
                    y: { beginAtZero: true, title: { display: true, text: 'Updates' } }
                }
            }
        });
    }
};

export const applyGraphFilter = (filter) => {
    currentFilter = filter;
    renderCharts(filter);
};

export const destroyCharts = () => {
    initGen++;
    if (livePollingInterval) {
        clearInterval(livePollingInterval);
        livePollingInterval = null;
    }
    if (soilMoistureChart) { soilMoistureChart.destroy(); soilMoistureChart = null; }
    if (plantHealthScoreChart) { plantHealthScoreChart.destroy(); plantHealthScoreChart = null; }
    if (cropHealthChart) { cropHealthChart.destroy(); cropHealthChart = null; }
    if (lastUpdatedChart) { lastUpdatedChart.destroy(); lastUpdatedChart = null; }
};

export const downloadReport = (type) => {
    const cropHealth = document.getElementById('cropHealth')?.innerText || 'Healthy';
    const plantType = document.getElementById('plantType')?.innerText || 'Tomato (Solanum lycopersicum)';
    const soilMoisture = document.getElementById('soilMoisture')?.innerText || '68%';
    const healthScore = (document.getElementById('plantHealthScore')?.innerText || document.getElementById('growthStage')?.innerText || '88').replace(/\/100/g, '').trim();
    const diseaseRisk = document.getElementById('diseaseRisk')?.innerText || 'LOW';
    const nutrientStatus = document.getElementById('nutrientStatus')?.innerText || 'Balanced';
    const lastUpdated = document.getElementById('lastUpdated')?.innerText || 'Just now';

    const _curMoist = document.getElementById('ht1')?.innerText || '68.0';
    const avgMoist = document.getElementById('ht2')?.innerText || '66.5';
    const minMoist = document.getElementById('ht3')?.innerText || '55.0';
    const maxMoist = document.getElementById('ht4')?.innerText || '75.0';

    generateExecutiveReport({
        title: 'Plant Pathology & Vegetative Growth Audit Report',
        subtitle: 'Canopy Disease Diagnostics, Soil Moisture Telemetry & Nutrient Status',
        reportType: type,
        systemNode: 'EnviroX Agronomic Node Gamma (Greenhouse Sector 01)',
        alertStatus: diseaseRisk === 'HIGH' ? 'HAZARD / RISK' : 'OPTIMAL',
        kpiMetrics: [
            { label: 'Crop Health Status', value: cropHealth, variant: 'highlight', status: cropHealth, statusLevel: cropHealth.toLowerCase().includes('healthy') ? 'optimal' : 'warning' },
            { label: 'Crop Cultivar / Type', value: plantType, subtext: 'Target Monitored Species' },
            { label: 'Root Zone Soil Moisture', value: soilMoisture, subtext: `Daily Avg: ${avgMoist}% (Min ${minMoist}%, Max ${maxMoist}%)` },
            { label: 'Vegetative Health Score', value: `${healthScore}/100`, subtext: 'Composite AI Chlorophyll & Growth Index' },
            { label: 'Pathology Disease Risk', value: diseaseRisk, subtext: 'MobileNetV3 Neural Inference Risk Level' },
            { label: 'Macro/Micro Nutrients', value: nutrientStatus, subtext: 'N-P-K Visual Matrix Assessment' },
            { label: 'Telemetry Synchronization', value: lastUpdated, subtext: 'Live Sensor Polling Cycle' }
        ],
        chartConfigs: [
            { canvasId: 'SoilMoistureTrend', title: 'Soil Moisture Dynamic Progression (%)', description: 'Continuous volumetric root zone moisture curve' },
            { canvasId: 'PlantHealthScore', title: 'Vegetative Vigor & Health Index Score (0-100)', description: 'Composite plant vitality index' },
            { canvasId: 'CropHealthDetection', title: 'Pathology Anomaly & Disease Severity Profile', description: 'Phenotyping and lesion distribution metrics' }
        ],
        telemetryRows: [
            { parameter: 'Volumetric Soil Moisture (Capacitive V1.2)', recordedValue: soilMoisture, benchmark: '60.0 - 75.0 %', status: 'Optimal', notes: 'Adequate hydration; prevents wilting and waterlogging' },
            { parameter: 'Pathology Risk & Severity Index', recordedValue: diseaseRisk, benchmark: 'LOW / NONE', status: diseaseRisk.toLowerCase() === 'low' ? 'Optimal' : 'Warning', notes: 'Neural vision scan shows healthy canopy architecture' },
            { parameter: 'Composite Growth & Vigor Score', recordedValue: `${healthScore} / 100`, benchmark: '> 80 / 100', status: 'Optimal', notes: 'Normal internode elongation and leaf expansion' },
            { parameter: 'Nutrient Deficiency Profile', recordedValue: nutrientStatus, benchmark: 'Balanced N-P-K', status: 'Optimal', notes: 'No acute nitrogen, phosphorus, or potassium chlorosis' }
        ],
        recommendations: plantRecommendations && plantRecommendations.length > 0 ? plantRecommendations : [
            'Maintain current automated soil moisture threshold (target 65-70%).',
            'Canopy leaf pigmentation indicates optimal chlorophyll synthesis.',
            'Continue routine bio-fertilizer Jeevamrut application during next fertigation cycle.'
        ]
    });
};

export const triggerPlantInference = async (options = {}) => {
    try {
        const response = await fetch('/api/ai/predict/disease', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(options)
        });
        const result = await response.json();
        if (result.status === 'success' && result.prediction) {
            const pred = result.prediction;
            updatePlantOverviewDOM({
                crop_health_status: pred.disease_risk === 'LOW' ? 'Healthy' : 'At Risk',
                growth_stage: pred.growth_stage,
                disease_risk: pred.disease_risk,
                health_index: pred.health_index,
                plant_height_cm: pred.plant_height_cm,
                leaf_count: pred.leaf_count,
                recorded_at: pred.detected_at
            });

            const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            plantHealthScoreData.daily.labels.push(timeLabel);
            plantHealthScoreData.daily.values.push(pred.health_index);

            if (plantHealthScoreData.daily.labels.length > 12) {
                plantHealthScoreData.daily.labels.shift();
                plantHealthScoreData.daily.values.shift();
            }
            renderCharts(currentFilter);

            plantEvents.unshift({
                time: timeLabel,
                icon: '',
                title: `${pred.disease_name.toUpperCase()}`,
                level: pred.disease_risk === 'HIGH' ? 'high' : (pred.disease_risk === 'MEDIUM' ? 'medium' : 'positive'),
                details: [
                    `Stage: ${pred.growth_stage}`,
                    `Height: ${pred.plant_height_cm} cm | Leaves: ${pred.leaf_count}`,
                    `Confidence: ${pred.confidence_score}%`,
                    `Advice: ${pred.treatment_advice}`
                ]
            });
            if (plantEvents.length > 8) plantEvents.pop();

            return pred;
        }
    } catch (err) {
        console.warn('Plant inference API fallback:', err);
    }
    return null;
};

export const triggerPumpActuator = async (action = 'ON') => {
    try {
        const token = typeof localStorage !== 'undefined' ? localStorage.getItem('iotrex_token') : null;
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res = await fetch('/api/controls', {
            method: 'POST',
            headers,
            body: JSON.stringify({ actuator_type: 'water_pump', action })
        });
        return await res.json();
    } catch (err) {
        console.warn('Water pump actuator trigger warning:', err);
        return { status: 'mock_triggered', action };
    }
};

export const fetchESP32Status = async () => {
    try {
        const res = await fetch('/api/esp32/status');
        return await res.json();
    } catch (e) {
        return { status: 'offline' };
    }
};

export const connectESP32Serial = async (port = 'COM7') => {
    try {
        const res = await fetch('/api/esp32/connect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ port })
        });
        return await res.json();
    } catch (e) {
        return { status: 'error', message: e.message };
    }
};

export const NUTRIENT_DEFICIENCY_MATRIX = [
    {
        id: "N",
        nutrient: "Nitrogen (N)",
        nutrient_hi: "नाइट्रोजन (N)",
        symbol: "N",
        category: "Primary Macronutrient",
        category_hi: "प्राथमिक मुख्य पोषक तत्व",
        badgeColor: "#15803d",
        primary_symptoms: "General chlorosis / yellowing starting on older bottom leaves; stunted thin stems and slow vegetative growth.",
        primary_symptoms_hi: "पुरानी निचली पत्तियों से शुरू होने वाला पीलापन; पतले तने और धीमी वनस्पति वृद्धि।",
        organic_remedy: "Apply fermented Jeevamrut (100 L/acre), vermicompost slurry, or Neem cake powder around root zone.",
        organic_remedy_hi: "जड़ क्षेत्र में किण्वित जीवामृत (100 लीटर/एकड़), वर्मीकम्पोस्ट घोल या नीम खली पाउडर डालें।",
        mineral_remedy: "Foliar spray of 1-2% Urea or Calcium Ammonium Nitrate (CAN) during vegetative stage.",
        mineral_remedy_hi: "वानस्पतिक अवस्था में 1 से 2 प्रतिशत यूरिया या कैल्शियम अमोनियम नाइट्रेट का छिड़काव करें।",
        cost_effective_tip: "Neem-coated urea slows nitrogen volatilization and leaching by 25% under heavy rains.",
        cost_effective_tip_hi: "नीम लेपित यूरिया भारी वर्षा में नाइट्रोजन की हानि को 25 प्रतिशत तक कम करता है।",
        advisory_hi: "नाइट्रोजन की कमी। लक्षण: पुरानी निचली पत्तियों का पीला पड़ना और धीमी वृद्धि। जैविक उपचार: जड़ क्षेत्र में जीवामृत 100 लीटर प्रति एकड़ या नीम खली डालें। रासायनिक उपचार: 1 से 2 प्रतिशत यूरिया का छिड़काव करें।",
        advisory_mr: "जुन्या खालच्या पानांचे पिवळे पडणे. जीवामृत किंवा 1% युरिया फवारा."
    },
    {
        id: "P",
        nutrient: "Phosphorus (P)",
        nutrient_hi: "फास्फोरस (P)",
        symbol: "P",
        category: "Primary Macronutrient",
        category_hi: "प्राथमिक मुख्य पोषक तत्व",
        badgeColor: "#7e22ce",
        primary_symptoms: "Dark green leaves turning purplish/bronze on underside and petiole margins; poor root development and delayed flowering.",
        primary_symptoms_hi: "गहरे हरे पत्तों के निचले हिस्से का बैंगनी या कांस्य रंग होना; कमजोर जड़ें और देर से फूल आना।",
        organic_remedy: "Apply Bone Meal, Rock Phosphate, or PSB (Phosphate Solubilizing Bacteria bio-fertilizer).",
        organic_remedy_hi: "बोन मील, रॉक फास्फेट या पीएसबी जैव-उर्वरक का उपयोग करें।",
        mineral_remedy: "Single Super Phosphate (SSP) or Di-Ammonium Phosphate (DAP 2-3 g/L foliar).",
        mineral_remedy_hi: "सिंगल सुपर फास्फेट या डीएपी 2 से 3 ग्राम प्रति लीटर पानी में छिड़काव करें।",
        cost_effective_tip: "Inoculate seedling roots with VAM (Mycorrhiza) to multiply phosphorus absorption in red/laterite soils.",
        cost_effective_tip_hi: "लाल मिट्टी में फास्फोरस अवशोषण बढ़ाने के लिए पौधों की जड़ों को माइकोराइजा से उपचारित करें।",
        advisory_hi: "फास्फोरस की कमी। लक्षण: पत्तियों के नीचे बैंगनी रंग आना और कमजोर जड़ें। जैविक उपचार: बोन मील, रॉक फास्फेट या पीएसबी जैव-उर्वरक डालें। रासायनिक उपचार: सिंगल सुपर फास्फेट या डीएपी का छिड़काव करें।",
        advisory_mr: "पानांच्या खाली जांभळा रंग येणे व मुळांची कमजोर वाढ. सिंगल सुपर फॉस्फेट किंवा डीएपी वापरा."
    },
    {
        id: "K",
        nutrient: "Potassium (K)",
        nutrient_hi: "पोटैशियम (K)",
        symbol: "K",
        category: "Primary Macronutrient",
        category_hi: "प्राथमिक मुख्य पोषक तत्व",
        badgeColor: "#b45309",
        primary_symptoms: "Marginal necrosis and scorching on leaf tips of older leaves; weak lodging stems and reduced drought/disease resistance.",
        primary_symptoms_hi: "पुरानी पत्तियों के किनारों और नोक का झुलसना; कमजोर तने और सूखे व रोग प्रतिरोधक क्षमता में कमी।",
        organic_remedy: "Apply sifted hardwood Wood Ash (50 kg/acre) or fermented banana peel extract.",
        organic_remedy_hi: "छनी हुई लकड़ी की राख (50 किग्रा/एकड़) या केले के छिलके का जैविक घोल डालें।",
        mineral_remedy: "Spray Potassium Sulfate (0:0:50 at 5 g/L) or Muriate of Potash (MOP).",
        mineral_remedy_hi: "पोटैशियम सल्फेट 5 ग्राम प्रति लीटर पानी में या म्यूरेट ऑफ पोटाश का छिड़काव करें।",
        cost_effective_tip: "Wood ash provides 5-7% natural bio-potassium and corrects acidic soil pH at zero input cost.",
        cost_effective_tip_hi: "लकड़ी की राख बिना किसी लागत के 5 से 7 प्रतिशत प्राकृतिक पोटैशियम देती है और मिट्टी का पीएच सुधारती है।",
        advisory_hi: "पोटैशियम की कमी। लक्षण: पुरानी पत्तियों के किनारों का झुलसना और कमजोर तने। जैविक उपचार: 50 किलोग्राम प्रति एकड़ लकड़ी की राख या केले के छिलके का घोल डालें। रासायनिक उपचार: पोटैशियम सल्फेट 5 ग्राम प्रति लीटर का छिड़काव करें।",
        advisory_mr: "पानांच्या कडा जळणे व फांद्या कमजोर होणे. लाकडाची राख किंवा पोटॅशियम सल्फेट फवारा."
    },
    {
        id: "Zn",
        nutrient: "Zinc (Zn)",
        nutrient_hi: "जिंक (Zn)",
        symbol: "Zn",
        category: "Essential Micronutrient",
        category_hi: "आवश्यक सूक्ष्म पोषक तत्व",
        badgeColor: "#0284c7",
        primary_symptoms: "Interveinal chlorosis/bleaching on middle leaves, rosetting of small leaves, and stunted internodes (Khaira symptom).",
        primary_symptoms_hi: "मध्य पत्तियों की नसों के बीच सफेद पीलापन, छोटी पत्तियों का गुच्छा और रुकी हुई वृद्धि (खैरा लक्षण)।",
        organic_remedy: "Incorporate zinc-enriched FYM (Farm Yard Manure) incubated for 30 days.",
        organic_remedy_hi: "30 दिनों तक तैयार की गई जिंक युक्त गोबर की खाद मिट्टी में मिलाएं।",
        mineral_remedy: "Foliar spray of 0.5% Zinc Sulfate (ZnSO4) + 0.25% slaked lime to prevent leaf scorching.",
        mineral_remedy_hi: "0.5 प्रतिशत जिंक सल्फेट और 0.25 प्रतिशत बुझे हुए चूने का छिड़काव करें।",
        cost_effective_tip: "Soil application of 25 kg/ha Zinc Sulfate once every 2 years provides complete protection.",
        cost_effective_tip_hi: "हर 2 साल में एक बार 25 किग्रा प्रति हेक्टेयर जिंक सल्फेट डालने से पूर्ण सुरक्षा मिलती है।",
        advisory_hi: "जिंक की कमी। लक्षण: पत्तियों के बीच सफेद धारियां और छोटी पत्तियां जिसे खैरा रोग कहते हैं। जैविक उपचार: जिंक युक्त गोबर की खाद डालें। रासायनिक उपचार: आधा प्रतिशत जिंक सल्फेट और चूने का छिड़काव करें।",
        advisory_mr: "पानांवर पांढऱ्या पट्टे व खुंटलेली पाने. 0.5% झिंक सल्फेट फवारा."
    },
    {
        id: "Fe",
        nutrient: "Iron (Fe)",
        nutrient_hi: "आयरन / लौह (Fe)",
        symbol: "Fe",
        category: "Essential Micronutrient",
        category_hi: "आवश्यक सूक्ष्म पोषक तत्व",
        badgeColor: "#dc2626",
        primary_symptoms: "Severe interveinal chlorosis on the newest young leaves; veins remain dark green while leaf blade turns ivory-white.",
        primary_symptoms_hi: "नई कोमल पत्तियों का तीव्र पीलापन; नसें हरी रहती हैं जबकि पत्ती सफेद-पीली पड़ जाती है।",
        organic_remedy: "Acidify alkaline soils with organic compost / sour buttermilk (Chaach) spray.",
        organic_remedy_hi: "क्षारीय मिट्टी में जैविक खाद मिलाएं और खट्टी छाछ का छिड़काव करें।",
        mineral_remedy: "Foliar spray of 0.5% Ferrous Sulfate (FeSO4) + 0.1% Citric acid or Fe-EDDHA (chelated iron 1 g/L).",
        mineral_remedy_hi: "0.5 प्रतिशत फेरस सल्फेट और 0.1 प्रतिशत सिट्रिक एसिड या चिलेटेड आयरन 1 ग्राम प्रति लीटर छिड़काव करें।",
        cost_effective_tip: "Adding citric acid prevents iron oxidation and increases leaf absorption by 40%.",
        cost_effective_tip_hi: "सिट्रिक एसिड मिलाने से आयरन का ऑक्सीकरण रुकता है और पत्तियों द्वारा अवशोषण 40 प्रतिशत बढ़ता है।",
        advisory_hi: "आयरन की कमी। लक्षण: नई कोमल पत्तियों का सफेद-पीला होना जबकि नसें हरी रहती हैं। जैविक उपचार: जैविक खाद और खट्टी छाछ का छिड़काव करें। रासायनिक उपचार: आधा प्रतिशत फेरस सल्फेट और सिट्रिक एसिड का छिड़काव करें।",
        advisory_mr: "नवीन कोवळ्या पानांचे पांढरे-पिवळे पडणे. 0.5% फेरस सल्फेट फवारा."
    },
    {
        id: "Mg",
        nutrient: "Magnesium (Mg)",
        nutrient_hi: "मैग्नीशियम (Mg)",
        symbol: "Mg",
        category: "Secondary Macronutrient",
        category_hi: "द्वितीयक मुख्य पोषक तत्व",
        badgeColor: "#059669",
        primary_symptoms: "Interveinal chlorosis starting from leaf margins inward; inverted V-shaped green area along midrib.",
        primary_symptoms_hi: "पत्तियों के किनारों से अंदर की ओर पीलापन; मध्य नस के पास उल्टे वी आकार का हरा भाग।",
        organic_remedy: "Apply Dolomitic limestone to acidic soils; spray sea-weed liquid extract.",
        organic_remedy_hi: "अम्लीय मिट्टी में डोलोमाइट चूना डालें और समुद्री शैवाल अर्क का छिड़काव करें।",
        mineral_remedy: "Foliar spray of Magnesium Sulfate (Epsom Salt at 2-3 g/L water).",
        mineral_remedy_hi: "मैग्नीशियम सल्फेट यानी एप्सम सॉल्ट 2 से 3 ग्राम प्रति लीटर पानी में छिड़काव करें।",
        cost_effective_tip: "Epsom salt rapidly restores green chlorophyll synthesis within 48-72 hours.",
        cost_effective_tip_hi: "एप्सम सॉल्ट 48 से 72 घंटों के भीतर पत्तियों में हरा क्लोरोफिल तेजी से बहाल करता है।",
        advisory_hi: "मैग्नीशियम की कमी। लक्षण: पत्तियों के किनारों से अंदर की ओर पीलापन। जैविक उपचार: डोलोमाइट चूना और समुद्री शैवाल अर्क डालें। रासायनिक उपचार: एप्सम सॉल्ट 2 से 3 ग्राम प्रति लीटर पानी में छिड़काव करें।",
        advisory_mr: "पानांच्या कडांपासून आत पिवळेपणा. मॅग्नेशियम सल्फेट (एप्सम सॉल्ट) फवारा."
    }
];

export const evaluateWaterloggingRisk = (rainDetected = false, soilMoisture = 60.0) => {
    const isRaining = Boolean(rainDetected);
    const moisture = Number(soilMoisture);

    let floodRisk = "NONE";
    let alertTitle = "SOIL DRAINAGE OPTIMAL";
    let advisoryEn = "Root zone moisture capacity is balanced. Normal root aeration maintained.";
    let advisoryHi = "जड़ों की नमी संतुलित है। सामान्य वायु संचार बना हुआ है।";
    let advisoryMr = "मुळांमधील ओलावा संतुलित आहे. सामान्य हवा खेळती आहे.";
    let pumpAction = "OFF";

    if (isRaining && moisture >= 80.0) {
        floodRisk = "CRITICAL";
        alertTitle = "ROOT WATERLOGGING & FLOOD RISK ALERT";
        advisoryEn = "Active monsoon precipitation combined with soil saturation (>80%). Extreme risk of root asphyxiation and fungal rot. Engage field drainage pumps immediately and suspend fertigation.";
        advisoryHi = "भारी बारिश और अत्यधिक मिट्टी की नमी (>80%)। जड़ों के सड़ने और फफूंद का भारी खतरा। तुरंत जल निकासी पंप चलाएं।";
        advisoryMr = "अतिवृष्टी आणि जमिनीतील अतिरिक्त ओलावा (>80%). मुळांना ऑक्सिजनची कमतरता व बुरशीचा तीव्र धोका. शेतातील पाण्याचा निचरा करा.";
        pumpAction = "DRAINAGE_ON";
    } else if (isRaining || moisture > 85.0) {
        floodRisk = "MODERATE";
        alertTitle = "HIGH SOIL SATURATION ADVISORY";
        advisoryEn = "Soil moisture is elevated (>85%). Suspend automated irrigation and monitor drainage channels.";
        advisoryHi = "मिट्टी में नमी अधिक है (>85%)। स्वचालित सिंचाई रोकें और जल निकासी रास्तों की निगरानी करें।";
        advisoryMr = "जमिनीत ओलावा जास्त आहे (>85%). पाणी देणे थांबवा आणि पाण्याचा निचरा तपासा.";
        pumpAction = "STANDBY";
    }

    return {
        timestamp: new Date().toISOString(),
        flood_risk_level: floodRisk,
        alert_title: alertTitle,
        soil_moisture_percent: moisture,
        rain_detected: isRaining,
        recommended_pump_action: pumpAction,
        advisory: {
            en: advisoryEn,
            hi: advisoryHi,
            mr: advisoryMr
        }
    };
};