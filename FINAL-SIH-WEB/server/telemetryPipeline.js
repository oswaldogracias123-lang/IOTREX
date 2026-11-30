import { getCollection } from './mongoDb.js';
import { getRedisClient, setCache, getCache } from './redisClient.js';
import { queryTable, insertAndSync } from './syncEngine.js';
import { getLatestSensorData } from './esp32SerialService.js';
import dns from 'dns';

const SENSOR_CACHE_KEY = 'live_telemetry_cache';
let _cachedNetOnline = true;
let _cachedNetCheckAt = 0;

/**
 * Check if network is online (cached for 30s so /data never blocks on DNS)
 */
export async function isNetworkOnline() {
    if (process.env.CLOUD_MODE === 'true') return true;
    if (Date.now() - _cachedNetCheckAt < 30000) return _cachedNetOnline;
    return new Promise((resolve) => {
        const timer = setTimeout(() => {
            _cachedNetOnline = false;
            _cachedNetCheckAt = Date.now();
            resolve(false);
        }, 500);
        dns.lookup('google.com', (err) => {
            clearTimeout(timer);
            const ok = !(err && (err.code === 'ENOTFOUND' || err.code === 'ECONNREFUSED' || err.code === 'EAI_AGAIN'));
            _cachedNetOnline = ok;
            _cachedNetCheckAt = Date.now();
            resolve(ok);
        });
    });
}

/**
 * Fetch previous MongoDB sensor values from the database
 */
export async function getPreviousMongoDbSensorValues() {
    try {
        const [airRes, waterRes, soilRes, lightRes] = await Promise.allSettled([
            queryTable('air_quality_logs', { limit: 1, orderBy: 'recorded_at', ascending: false }),
            queryTable('water_quality_logs', { limit: 1, orderBy: 'recorded_at', ascending: false }),
            queryTable('soil_moisture_logs', { limit: 1, orderBy: 'recorded_at', ascending: false }),
            queryTable('light_intensity_logs', { limit: 1, orderBy: 'recorded_at', ascending: false })
        ]);

        const prevAir = airRes.status === 'fulfilled' ? airRes.value.data?.[0] : null;
        const prevWater = waterRes.status === 'fulfilled' ? waterRes.value.data?.[0] : null;
        const prevSoil = soilRes.status === 'fulfilled' ? soilRes.value.data?.[0] : null;
        const prevLight = lightRes.status === 'fulfilled' ? lightRes.value.data?.[0] : null;

        if (!prevAir && !prevWater && !prevSoil && !prevLight) {
            return null;
        }

        return {
            temperature: prevAir?.current_temperature ?? prevAir?.temperature_celsius ?? null,
            humidity: prevAir?.current_humidity ?? prevAir?.humidity_percentage ?? null,
            co2: prevAir?.co2_ppm ?? null,
            gasDetected: prevAir ? (prevAir.gas_detected === true || prevAir.smoke_gas_status === 'GAS_DETECTED' || prevAir.smoke_gas_status === 'DETECTED' || prevAir.smoke_gas_status === 'ALERT') : null,
            rainDetected: prevAir ? Boolean(prevAir.rain_detected) : false,
            ph: prevWater?.current_ph ?? prevWater?.ph_level ?? null,
            tds_ppm: prevWater?.tds_ppm ?? null,
            turbidity_ntu: prevWater?.turbidity_ntu ?? null,
            soil_moisture: prevSoil?.moisture_percentage ?? null,
            lux: prevLight?.lux_value ?? null,
            water_temperature: prevWater?.current_water_temp ?? prevWater?.water_temperature_celsius ?? null,
            recorded_at: prevAir?.recorded_at || prevWater?.recorded_at || prevSoil?.recorded_at || prevLight?.recorded_at || null
        };
    } catch (err) {
        console.warn('[Telemetry Pipeline] Error fetching previous MongoDB records:', err.message);
        return null;
    }
}

/**
 * Compute Environmental Health Score & Status Rating (0 to 100)
 */
export function computeEnvironmentalScore(telemetry) {
    if (!telemetry) {
        return { score: null, rating: 'NULL / DISCONNECTED', summary: 'No telemetry available' };
    }

    let factors = [];

    // 1. Temperature factor (Optimal: 20-30 C)
    if (telemetry.temperature !== null && telemetry.temperature !== undefined) {
        const t = telemetry.temperature;
        let tScore = 100;
        if (t < 15 || t > 38) tScore = 35;
        else if (t < 20 || t > 32) tScore = 70;
        factors.push({ name: 'Temperature', score: tScore, weight: 0.2, value: `${t}°C` });
    }

    // 2. Humidity factor (Optimal: 45-70%)
    if (telemetry.humidity !== null && telemetry.humidity !== undefined) {
        const h = telemetry.humidity;
        let hScore = 100;
        if (h < 30 || h > 85) hScore = 40;
        else if (h < 45 || h > 75) hScore = 75;
        factors.push({ name: 'Humidity', score: hScore, weight: 0.15, value: `${h}%` });
    }

    // 3. Soil Moisture factor (Optimal: 40-70%)
    if (telemetry.soil_moisture !== null && telemetry.soil_moisture !== undefined) {
        const s = telemetry.soil_moisture;
        let sScore = 100;
        if (s <= 15) sScore = 20;
        else if (s <= 35) sScore = 55;
        else if (s > 85) sScore = 65;
        factors.push({ name: 'Soil Moisture', score: sScore, weight: 0.25, value: `${s}%` });
    }

    // 4. Gas / Air Quality factor
    if (telemetry.gasDetected !== null && telemetry.gasDetected !== undefined) {
        factors.push({ name: 'Air Safety', score: telemetry.gasDetected ? 15 : 100, weight: 0.2, value: telemetry.gasDetected ? 'GAS DETECTED' : 'CLEAR' });
    }

    // 5. Water pH factor (Optimal: 6.0-7.5)
    if (telemetry.ph !== null && telemetry.ph !== undefined) {
        const ph = telemetry.ph;
        let phScore = 100;
        if (ph < 5.0 || ph > 9.0) phScore = 25;
        else if (ph < 6.0 || ph > 7.5) phScore = 70;
        factors.push({ name: 'Water pH', score: phScore, weight: 0.2, value: `${Number(ph).toFixed(2)}` });
    }

    if (factors.length === 0) {
        return {
            score: null,
            rating: 'NULL / DISCONNECTED',
            summary: 'Sensors offline or missing readings.'
        };
    }

    let totalWeight = 0;
    let weightedSum = 0;
    for (const f of factors) {
        weightedSum += f.score * f.weight;
        totalWeight += f.weight;
    }

    const finalScore = Math.round(weightedSum / totalWeight);

    let rating = 'OPTIMAL';
    let summary = 'Optimal growing conditions';
    if (finalScore >= 85) {
        rating = 'OPTIMAL';
        summary = 'All environmental parameters are in prime condition.';
    } else if (finalScore >= 70) {
        rating = 'FAVORABLE';
        summary = 'Favorable condition with minor variance from optimal.';
    } else if (finalScore >= 50) {
        rating = 'MODERATE';
        summary = 'Sub-optimal environment; attention recommended.';
    } else {
        rating = 'CRITICAL';
        summary = 'Urgent attention required. Environmental stress detected.';
    }

    return {
        score: finalScore,
        rating,
        summary,
        factors
    };
}

/**
 * Dynamic Telemetry Pipeline
 * 
 * Rules:
 * 1. If any sensor is unplugged from the ESP32, it automatically fills PREVIOUS MONGO DB VALUES instead of generating artificial data.
 * 2. Network OFFLINE & Sensors CONNECTED -> Save to Redis, extract from Redis.
 * 3. Network ONLINE & Sensors NOT CONNECTED -> Extract last known data from MongoDB.
 * 4. Network OFFLINE & Sensors NOT CONNECTED -> Return NULL (all values null).
 * 
 * @param {boolean|null} forceNetworkOnline - Optional override for testing
 */
export async function getDynamicTelemetry(forceNetworkOnline = null) {
    const networkOnline = forceNetworkOnline !== null ? forceNetworkOnline : await isNetworkOnline();
    const raw = getLatestSensorData() || {};

    // Determine whether hardware sensors are physically streaming fresh readings
    const isNode1Alive = Boolean(raw.node1?.online || (raw.node1?.lastSeen && (Date.now() - new Date(raw.node1.lastSeen).getTime()) < 30000));
    const isNode2Alive = Boolean(raw.node2?.online || (raw.node2?.lastSeen && (Date.now() - new Date(raw.node2.lastSeen).getTime()) < 30000));
    const areSensorsConnected = isNode1Alive || isNode2Alive || (raw.temperature !== null && raw.temperature !== undefined);

    let resolvedData = null;
    let dataSource = 'NONE';

    // =========================================================================
    // SCENARIO 1: Sensors ARE CONNECTED (Live Packet Incoming)
    // =========================================================================
    if (areSensorsConnected) {
        resolvedData = {
            isLive: true,
            isHistorical: false,
            timestamp: new Date().toISOString(),
            temperature: raw.temperature ?? null,
            humidity: raw.humidity ?? null,
            ph: raw.ph ?? null,
            tds_ppm: raw.tds_ppm ?? null,
            turbidity_ntu: raw.turbidity_ntu ?? null,
            soil_moisture: raw.soil_moisture ?? null,
            lux: raw.lux ?? null,
            co2: raw.co2 ?? null,
            gasDetected: raw.gasDetected ?? null,
            rainDetected: raw.rainDetected ?? null,
            water_temperature: raw.water_temperature ?? null,
            node1: { ...raw.node1, online: true },
            node2: { ...raw.node2, online: true }
        };

        // If a specific sensor is unplugged from the ESP32 (value is null),
        // pull the PREVIOUS MONGO DB VALUE for that unplugged sensor!
        if (networkOnline) {
            const prevMongo = await getPreviousMongoDbSensorValues();
            if (prevMongo) {
                if (resolvedData.temperature === null && prevMongo.temperature !== null) {
                    resolvedData.temperature = prevMongo.temperature;
                    resolvedData.temperature_is_prev_db = true;
                }
                if (resolvedData.humidity === null && prevMongo.humidity !== null) {
                    resolvedData.humidity = prevMongo.humidity;
                    resolvedData.humidity_is_prev_db = true;
                }
                if (resolvedData.ph === null && prevMongo.ph !== null) {
                    resolvedData.ph = prevMongo.ph;
                    resolvedData.ph_is_prev_db = true;
                }
                if (resolvedData.tds_ppm === null && prevMongo.tds_ppm !== null) {
                    resolvedData.tds_ppm = prevMongo.tds_ppm;
                    resolvedData.tds_is_prev_db = true;
                }
                if (resolvedData.turbidity_ntu === null && prevMongo.turbidity_ntu !== null) {
                    resolvedData.turbidity_ntu = prevMongo.turbidity_ntu;
                    resolvedData.turbidity_is_prev_db = true;
                }
                if (resolvedData.soil_moisture === null && prevMongo.soil_moisture !== null) {
                    resolvedData.soil_moisture = prevMongo.soil_moisture;
                    resolvedData.soil_moisture_is_prev_db = true;
                }
                if (resolvedData.lux === null && prevMongo.lux !== null) {
                    resolvedData.lux = prevMongo.lux;
                    resolvedData.lux_is_prev_db = true;
                }
                if (resolvedData.gasDetected === null && prevMongo.gasDetected !== null) {
                    resolvedData.gasDetected = prevMongo.gasDetected;
                    resolvedData.gas_is_prev_db = true;
                }
            }
        }

        if (networkOnline) {
            dataSource = 'LIVE_SENSORS';
            setCache(SENSOR_CACHE_KEY, resolvedData, 86400).catch(() => {});
        } else {
            // Network offline: Save live data to Redis, extract from Redis
            try {
                await setCache(SENSOR_CACHE_KEY, resolvedData, 86400);
                const cachedData = await getCache(SENSOR_CACHE_KEY);
                if (cachedData) {
                    resolvedData = cachedData;
                }
            } catch (err) {
                console.warn('[Telemetry Pipeline] Redis cache write/read notice:', err.message);
            }
            dataSource = 'REDIS_FAST_CACHE';
        }
    }
    // =========================================================================
    // SCENARIO 2: No local USB serial -> Query Live MongoDB Atlas FIRST (Pi gateway writes here!),
    //             then fall back to Redis cache only if MongoDB is unavailable.
    // =========================================================================
    else {
        // 1. Read latest Raspberry Pi / Cloud telemetry from MongoDB Atlas (5s in-memory TTL cached)
        const prevMongo = await getPreviousMongoDbSensorValues();
        if (prevMongo) {
            const isFreshCloudLive = Boolean(
                prevMongo.recorded_at &&
                (Date.now() - new Date(prevMongo.recorded_at).getTime()) < 60000
            );
            resolvedData = {
                isLive: isFreshCloudLive,
                isHistorical: !isFreshCloudLive,
                dataSource: isFreshCloudLive ? 'MONGODB_ATLAS_LIVE' : 'MONGODB_PREVIOUS_DATA',
                timestamp: prevMongo.recorded_at || new Date().toISOString(),
                last_sensor_connection: prevMongo.recorded_at,
                temperature: prevMongo.temperature,
                humidity: prevMongo.humidity,
                co2: prevMongo.co2,
                gasDetected: prevMongo.gasDetected,
                ph: prevMongo.ph,
                tds_ppm: prevMongo.tds_ppm,
                turbidity_ntu: prevMongo.turbidity_ntu,
                soil_moisture: prevMongo.soil_moisture,
                lux: prevMongo.lux,
                rainDetected: prevMongo.rainDetected ?? false,
                water_temperature: prevMongo.water_temperature,
                node1: {
                    online: isFreshCloudLive,
                    isPreviousData: !isFreshCloudLive,
                    lastSeen: prevMongo.recorded_at,
                    recorded_at: prevMongo.recorded_at,
                    temperature: prevMongo.temperature,
                    humidity: prevMongo.humidity,
                    lux: prevMongo.lux,
                    gasDetected: prevMongo.gasDetected,
                    rainDetected: prevMongo.rainDetected ?? false
                },
                node2: {
                    online: isFreshCloudLive,
                    isPreviousData: !isFreshCloudLive,
                    lastSeen: prevMongo.recorded_at,
                    recorded_at: prevMongo.recorded_at,
                    ph: prevMongo.ph,
                    tds_ppm: prevMongo.tds_ppm,
                    turbidity_ntu: prevMongo.turbidity_ntu,
                    water_temperature: prevMongo.water_temperature,
                    soil_moisture: prevMongo.soil_moisture
                }
            };
            dataSource = resolvedData.dataSource;
            setCache(SENSOR_CACHE_KEY, resolvedData, 15).catch(() => {});
        }

        // 2. Fall back to Redis Fast Cache only if MongoDB was unreachable
        if (!resolvedData) {
            try {
                const cachedData = await getCache(SENSOR_CACHE_KEY);
                if (cachedData && (cachedData.temperature !== null || cachedData.ph !== null || cachedData.soil_moisture !== null || cachedData.lux !== null)) {
                    resolvedData = {
                        ...cachedData,
                        isLive: false,
                        isHistorical: true,
                        dataSource: 'REDIS_PREVIOUS_DATA',
                        node1: { online: false, isPreviousData: true, recorded_at: cachedData.timestamp || null },
                        node2: { online: false, isPreviousData: true, recorded_at: cachedData.timestamp || null }
                    };
                    dataSource = 'REDIS_PREVIOUS_DATA';
                }
            } catch (_rErr) { }
        }

        // 3. Only return NULL if BOTH Redis and MongoDB have no previous records
        if (!resolvedData) {
            resolvedData = {
                isLive: false,
                isHistorical: false,
                dataSource: 'NULL_DISCONNECTED',
                temperature: null,
                humidity: null,
                ph: null,
                tds_ppm: null,
                turbidity_ntu: null,
                soil_moisture: null,
                lux: null,
                co2: null,
                gasDetected: null,
                rainDetected: null,
                water_temperature: null,
                node1: { online: false, data: null },
                node2: { online: false, data: null }
            };
            dataSource = 'NULL_DISCONNECTED';
        }
    }

    // Compute environmental score based on the resolved data
    const envRating = computeEnvironmentalScore(resolvedData);

    return {
        success: true,
        dataSource,
        networkOnline,
        sensorsConnected: areSensorsConnected,
        environment: envRating,
        telemetry: resolvedData,
        ...resolvedData
    };
}
