import { getDynamicTelemetry } from './telemetryPipeline.js';
import { queryTable } from './syncEngine.js';

// Server-side continuous chart history ring buffer
// Starts automatically on server boot so charts are already populated whenever a user opens/refreshes the site.

const MAX_HISTORY_POINTS = 120;
const chartHistoryBuffer = [];
let recorderStarted = false;
let seededFromDb = false;

function formatLabel(ts) {
    const d = ts ? new Date(ts) : new Date();
    if (isNaN(d.getTime())) return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function pushPoint(pt) {
    if (!pt) return;
    const last = chartHistoryBuffer[chartHistoryBuffer.length - 1];
    // Avoid exact duplicate timestamp label
    if (last && last.label === pt.label) {
        chartHistoryBuffer[chartHistoryBuffer.length - 1] = pt;
    } else {
        chartHistoryBuffer.push(pt);
        if (chartHistoryBuffer.length > MAX_HISTORY_POINTS) {
            chartHistoryBuffer.shift();
        }
    }
}

async function seedFromMongoDb() {
    if (seededFromDb) return;
    seededFromDb = true;
    try {
        const [airRes, waterRes, soilRes, lightRes] = await Promise.allSettled([
            queryTable('air_quality_logs', { limit: 30, orderBy: 'recorded_at', ascending: false }),
            queryTable('water_quality_logs', { limit: 30, orderBy: 'recorded_at', ascending: false }),
            queryTable('soil_moisture_logs', { limit: 30, orderBy: 'recorded_at', ascending: false }),
            queryTable('light_intensity_logs', { limit: 30, orderBy: 'recorded_at', ascending: false })
        ]);

        const airList = airRes.status === 'fulfilled' ? (airRes.value.data || []).slice().reverse() : [];
        const waterList = waterRes.status === 'fulfilled' ? (waterRes.value.data || []).slice().reverse() : [];
        const soilList = soilRes.status === 'fulfilled' ? (soilRes.value.data || []).slice().reverse() : [];
        const lightList = lightRes.status === 'fulfilled' ? (lightRes.value.data || []).slice().reverse() : [];

        const maxLen = Math.max(airList.length, waterList.length, soilList.length, lightList.length);
        for (let i = 0; i < maxLen; i++) {
            const a = airList[i] || airList[airList.length - 1] || null;
            const w = waterList[i] || waterList[waterList.length - 1] || null;
            const s = soilList[i] || soilList[soilList.length - 1] || null;
            const l = lightList[i] || lightList[lightList.length - 1] || null;
            const ts = a?.recorded_at || w?.recorded_at || s?.recorded_at || l?.recorded_at;

            pushPoint({
                ts: ts || new Date().toISOString(),
                label: formatLabel(ts),
                temperature: a?.current_temperature ?? null,
                humidity: a?.current_humidity ?? null,
                lux: l?.lux_value ?? null,
                ph: w?.current_ph ?? null,
                tds_ppm: w?.tds_ppm ?? null,
                turbidity_ntu: w?.turbidity_ntu ?? null,
                soil_moisture: s?.moisture_percentage ?? null
            });
        }
    } catch (err) {
        console.warn('[ChartHistory] DB seed notice:', err.message);
    }
}

async function sampleCurrentTelemetry() {
    try {
        const snap = await getDynamicTelemetry();
        const t = snap?.telemetry;
        if (!t) return;
        const hasAny =
            t.temperature !== null ||
            t.humidity !== null ||
            t.ph !== null ||
            t.tds_ppm !== null ||
            t.soil_moisture !== null ||
            t.lux !== null;
        if (!hasAny) return;

        pushPoint({
            ts: new Date().toISOString(),
            label: formatLabel(Date.now()),
            temperature: t.temperature ?? null,
            humidity: t.humidity ?? null,
            lux: t.lux ?? null,
            ph: t.ph ?? null,
            tds_ppm: t.tds_ppm ?? null,
            turbidity_ntu: t.turbidity_ntu ?? null,
            soil_moisture: t.soil_moisture ?? null
        });
    } catch (_e) { }
}

export function startChartHistoryRecorder() {
    if (recorderStarted) return;
    // Do not start background polling during Vite production static builds
    if (process.argv.some(a => a === 'build')) return;
    recorderStarted = true;
    seedFromMongoDb().then(() => sampleCurrentTelemetry()).catch(() => { });
    const timer = setInterval(() => {
        sampleCurrentTelemetry().catch(() => { });
    }, 5000);
    if (typeof timer.unref === 'function') timer.unref();
}

export async function getServerChartHistory() {
    if (!recorderStarted) {
        startChartHistoryRecorder();
    }
    if (chartHistoryBuffer.length === 0) {
        await seedFromMongoDb();
        await sampleCurrentTelemetry();
    }
    return {
        status: 'ok',
        count: chartHistoryBuffer.length,
        points: chartHistoryBuffer
    };
}
