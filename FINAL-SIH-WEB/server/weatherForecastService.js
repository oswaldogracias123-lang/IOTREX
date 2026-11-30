/**
 * IOTREX Hyperlocal Weather & Rain Forecast Auto-Skip Service
 * Uses 100% free Open-Meteo API (zero API key required).
 * Automatically determines whether rainfall is predicted within the next 6 hours
 * so scheduled drip irrigation can auto-skip and save water.
 */

import { getMongoDb } from './mongoDb.js';

const DEFAULT_LAT = Number(process.env.FARM_LAT || 19.0760);
const DEFAULT_LON = Number(process.env.FARM_LON || 72.8777);
const DEFAULT_LOCATION_NAME = process.env.FARM_LOCATION_NAME || 'Mumbai, MH';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const FALLBACK_TTL_MS = 60 * 1000;   // 1 minute on transient failure

let cachedForecast = null;
let cachedAt = 0;
let cachedTtl = CACHE_TTL_MS;
let inFlight = null;

async function getSavedLocation() {
    try {
        const db = await getMongoDb();
        if (db) {
            const doc = await db.collection('system_runtime_config').findOne({ _id: 'farm_location' });
            if (doc && Number.isFinite(Number(doc.latitude)) && Number.isFinite(Number(doc.longitude))) {
                return {
                    latitude: Number(doc.latitude),
                    longitude: Number(doc.longitude),
                    name: doc.name || DEFAULT_LOCATION_NAME
                };
            }
        }
    } catch (_e) {}
    return { latitude: DEFAULT_LAT, longitude: DEFAULT_LON, name: DEFAULT_LOCATION_NAME };
}

export async function saveFarmLocation({ latitude, longitude, name }) {
    const lat = Number(latitude);
    const lon = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        throw new Error('Invalid latitude/longitude coordinates');
    }
    const cleanName = String(name || `${lat.toFixed(3)}, ${lon.toFixed(3)}`).slice(0, 80);
    const db = await getMongoDb();
    if (db) {
        await db.collection('system_runtime_config').updateOne(
            { _id: 'farm_location' },
            { $set: { latitude: lat, longitude: lon, name: cleanName, updatedAt: new Date().toISOString() } },
            { upsert: true }
        );
    }
    // Invalidate cached forecast immediately
    cachedForecast = null;
    cachedAt = 0;
    return { latitude: lat, longitude: lon, name: cleanName };
}

export async function getHyperlocalRainForecast({ forceRefresh = false } = {}) {
    if (!forceRefresh && cachedForecast && (Date.now() - cachedAt < cachedTtl)) {
        return cachedForecast;
    }
    if (inFlight) return inFlight;

    inFlight = (async () => {
        const loc = await getSavedLocation();
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&hourly=precipitation_probability,precipitation,temperature_2m,relative_humidity_2m&forecast_days=2&timezone=auto`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
            const res = await fetch(url, { signal: controller.signal });
            if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
            const json = await res.json();

            const times = json?.hourly?.time || [];
            const probs = json?.hourly?.precipitation_probability || [];
            const mm = json?.hourly?.precipitation || [];
            const temps = json?.hourly?.temperature_2m || [];

            const nowMs = Date.now();
            let startIdx = times.findIndex((t) => new Date(t).getTime() >= nowMs - 3600000);
            if (startIdx < 0) startIdx = 0;

            const next6h = [];
            let maxProb6h = 0;
            let totalMm6h = 0;
            for (let i = startIdx; i < Math.min(times.length, startIdx + 6); i++) {
                const p = Number(probs[i] ?? 0);
                const m = Number(mm[i] ?? 0);
                const temp = Number(temps[i] ?? 0);
                if (p > maxProb6h) maxProb6h = p;
                totalMm6h += m;
                next6h.push({
                    time: times[i],
                    hour: String(times[i]).slice(11, 16),
                    rainProbability: Math.round(p),
                    precipitationMm: Number(m.toFixed(2)),
                    temperatureC: Number(temp.toFixed(1))
                });
            }

            const shouldSkipIrrigation = maxProb6h >= 55 || totalMm6h >= 1.0;
            const summary = shouldSkipIrrigation
                ? `Rain expected in next 6h (${Math.round(maxProb6h)}% prob, ${totalMm6h.toFixed(1)} mm) — Auto-Skipping Drip Irrigation to save water.`
                : `Dry window for next 6h (${Math.round(maxProb6h)}% rain prob) — Normal automated irrigation active.`;

            const result = {
                success: true,
                liveSynced: true,
                source: 'open-meteo',
                location: loc,
                maxRainProbability6h: Math.round(maxProb6h),
                totalPrecipitationMm6h: Number(totalMm6h.toFixed(2)),
                rainExpectedNext6h: shouldSkipIrrigation,
                shouldSkipIrrigation,
                irrigationAction: shouldSkipIrrigation ? 'AUTO_SKIP_RAIN' : 'NORMAL_AUTO',
                summary,
                next6h,
                fetchedAt: new Date().toISOString()
            };
            cachedForecast = result;
            cachedAt = Date.now();
            cachedTtl = CACHE_TTL_MS;
            return result;
        } catch (err) {
            const fallback = {
                success: false,
                liveSynced: false,
                source: 'fallback',
                location: loc,
                maxRainProbability6h: 0,
                totalPrecipitationMm6h: 0,
                rainExpectedNext6h: false,
                shouldSkipIrrigation: false,
                irrigationAction: 'NORMAL_AUTO',
                summary: 'Weather forecast temporarily unavailable — using local rain & soil sensors.',
                next6h: [],
                error: err.message,
                fetchedAt: new Date().toISOString()
            };
            cachedForecast = fallback;
            cachedAt = Date.now();
            cachedTtl = FALLBACK_TTL_MS;
            return fallback;
        } finally {
            clearTimeout(timer);
            inFlight = null;
        }
    })();

    return inFlight;
}
