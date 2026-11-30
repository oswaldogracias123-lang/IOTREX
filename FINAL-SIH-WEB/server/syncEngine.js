import { getCollection, checkMongoHealth } from './mongoDb.js';
import { setCache, getCache, invalidateCachePattern, checkRedisHealth } from './redisClient.js';

export const ALLOWED_TABLES = new Set([
    'devices',
    'sensors',
    'device_controls',
    'air_quality_logs',
    'water_quality_logs',
    'soil_moisture_logs',
    'irrigation_events',
    'light_intensity_logs',
    'growth_observations',
    'plant_growth_logs',
    'disease_detection_logs',
    'pest_detection_logs',
    'system_events',
    'recommendations_intelligence',
    'alerts',
    'report_exports'
]);

// Fast in-memory TTL cache + in-flight request deduplication (eliminates 1-2s repeated MongoDB round-trips)
const MEM_CACHE_TTL_MS = 5000;
const MAX_MEM_CACHE_ENTRIES = 200;
const memCache = new Map();
const inFlightQueries = new Map();
const indexedTables = new Set();
const tableWriteVersions = new Map();

function getTableWriteVersion(tableName) {
    return tableWriteVersions.get(tableName) || 0;
}

function bumpTableWriteVersion(tableName) {
    tableWriteVersions.set(tableName, getTableWriteVersion(tableName) + 1);
}

function setMemCache(key, data) {
    if (memCache.has(key)) {
        memCache.delete(key);
    } else if (memCache.size >= MAX_MEM_CACHE_ENTRIES) {
        const oldestKey = memCache.keys().next().value;
        if (oldestKey !== undefined) {
            memCache.delete(oldestKey);
        }
    }
    memCache.set(key, { data, ts: Date.now() });
}

function sanitizeFilters(rawFilters) {
    const clean = {};
    if (!rawFilters || typeof rawFilters !== 'object') return clean;
    for (const [key, value] of Object.entries(rawFilters)) {
        if (key.startsWith('$') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
            continue;
        }
        if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
            const nestedClean = sanitizeFilters(value);
            if (Object.keys(nestedClean).length > 0) {
                clean[key] = nestedClean;
            }
        } else {
            clean[key] = value;
        }
    }
    return clean;
}

function invalidateMemTable(tableName) {
    const prefix = `cache:table:${tableName}:`;
    for (const key of memCache.keys()) {
        if (key.startsWith(prefix)) {
            memCache.delete(key);
        }
    }
    for (const key of inFlightQueries.keys()) {
        if (key.startsWith(prefix)) {
            inFlightQueries.delete(key);
        }
    }
}

const TTL_LOG_TABLES = new Set([
    'air_quality_logs',
    'water_quality_logs',
    'soil_moisture_logs',
    'light_intensity_logs'
]);
const RAW_LOG_TTL_SECONDS = 30 * 24 * 3600; // 30 days auto-cleanup to protect MongoDB Atlas free tier

function ensureTableIndex(col, tableName, sortColumn) {
    const idxKey = `${tableName}:${sortColumn}`;
    if (!indexedTables.has(idxKey) && sortColumn) {
        indexedTables.add(idxKey);
        col.createIndex({ [sortColumn]: -1 }, { background: true }).catch(() => {});
    }
    const ttlKey = `${tableName}:ttl`;
    if (TTL_LOG_TABLES.has(tableName) && !indexedTables.has(ttlKey)) {
        indexedTables.add(ttlKey);
        col.createIndex(
            { ttl_expires_at: 1 },
            { expireAfterSeconds: RAW_LOG_TTL_SECONDS, background: true }
        ).catch(() => {});
    }
}

export function getDefaultSortColumn(tableName) {
    if ([
        'air_quality_logs',
        'water_quality_logs',
        'soil_moisture_logs',
        'light_intensity_logs',
        'plant_growth_logs',
        'growth_observations'
    ].includes(tableName)) {
        return 'recorded_at';
    }
    if (['disease_detection_logs', 'pest_detection_logs'].includes(tableName)) {
        return 'detected_at';
    }
    if (['system_events'].includes(tableName)) {
        return 'event_time';
    }
    if (['device_controls'].includes(tableName)) {
        return 'updated_at';
    }
    return 'created_at';
}

export async function queryTable(tableName, { limit = 50, orderBy, ascending = true, filters = {} } = {}) {
    if (!ALLOWED_TABLES.has(tableName)) {
        throw new Error(`Table ${tableName} is not permitted.`);
    }

    const sortColumn = orderBy || getDefaultSortColumn(tableName);
    const mongoFilters = sanitizeFilters(filters);
    const parsedLimit = parseInt(limit, 10);
    const maxLimit = Math.max(1, Math.min(Number.isFinite(parsedLimit) ? parsedLimit : 50, 500));
    const filterKey = JSON.stringify(mongoFilters);
    const cacheKey = `cache:table:${tableName}:${maxLimit}:${sortColumn}:${ascending}:${filterKey}`;

    // 0. Instant in-memory TTL cache (<1ms)
    const memHit = memCache.get(cacheKey);
    if (memHit && (Date.now() - memHit.ts < MEM_CACHE_TTL_MS)) {
        memCache.delete(cacheKey);
        memCache.set(cacheKey, memHit);
        return {
            source: 'memory_fast_cache',
            data: memHit.data,
            count: memHit.data.length,
            error: null
        };
    }

    // Deduplicate identical concurrent in-flight DB queries
    if (inFlightQueries.has(cacheKey)) {
        return inFlightQueries.get(cacheKey);
    }

    const startVersion = getTableWriteVersion(tableName);

    const queryPromise = (async () => {
        try {
            // 1. Try Redis Fast Cache first
            try {
                const cached = await getCache(cacheKey);
                if (cached && Array.isArray(cached.data)) {
                    if (getTableWriteVersion(tableName) === startVersion) {
                        setMemCache(cacheKey, cached.data);
                    }
                    return {
                        source: 'redis_cache',
                        data: cached.data,
                        count: cached.data.length,
                        error: null
                    };
                }
            } catch (_cacheErr) { }

            // 2. Query Primary Database (MongoDB)
            const col = await getCollection(tableName);
            if (!col) {
                return {
                    source: 'empty_fallback',
                    data: [],
                    count: 0,
                    error: null
                };
            }
            ensureTableIndex(col, tableName, sortColumn);

            const sortOption = {};
            const TIME_SERIES_COLUMNS = new Set(['recorded_at', 'detected_at', 'event_time', 'created_at']);
            if (sortColumn && TIME_SERIES_COLUMNS.has(sortColumn)) {
                // Sort by MongoDB _id (always indexed & immune to BSON Date vs ISO String mixed types)
                sortOption._id = ascending ? 1 : -1;
            } else if (sortColumn) {
                sortOption[sortColumn] = ascending ? 1 : -1;
            }

            const docs = await col
                .find(mongoFilters)
                .sort(sortOption)
                .limit(maxLimit)
                .toArray();

            const resultData = docs || [];

            // 3. Cache result in memory (5s) & Redis (10s) only if no write occurred while in-flight
            if (getTableWriteVersion(tableName) === startVersion) {
                setMemCache(cacheKey, resultData);
                setCache(cacheKey, { data: resultData }, 10).catch(() => {});
            }

            return {
                source: 'mongodb_primary',
                data: resultData,
                count: resultData.length,
                error: null
            };
        } catch (mongoErr) {
            console.error(`[MongoDB Query Error] Table '${tableName}':`, mongoErr.message);
            throw new Error(`MongoDB query failed: ${mongoErr.message}`, { cause: mongoErr });
        } finally {
            if (inFlightQueries.get(cacheKey) === queryPromise) {
                inFlightQueries.delete(cacheKey);
            }
        }
    })();

    inFlightQueries.set(cacheKey, queryPromise);
    return queryPromise;
}

export async function insertAndSync(tableName, record) {
    if (!ALLOWED_TABLES.has(tableName)) {
        throw new Error(`Table ${tableName} is not permitted.`);
    }

    if (!record || typeof record !== 'object') {
        throw new Error('Invalid record payload.');
    }

    const savedRecord = await syncRecordToMongo(tableName, record);

    // Advance write version and invalidate in-memory & Redis cache for this table
    bumpTableWriteVersion(tableName);
    invalidateMemTable(tableName);
    invalidateCachePattern(`cache:table:${tableName}`).catch(() => {});

    return {
        source: 'mongodb_primary_inserted',
        record: savedRecord,
        syncedToMongo: true
    };
}

export async function syncRecordToMongo(tableName, record) {
    try {
        const col = await getCollection(tableName);
        if (!col) return record;
        const recordCopy = { ...record };

        if (recordCopy.recorded_at && typeof recordCopy.recorded_at === 'string') {
            recordCopy.recorded_at = new Date(recordCopy.recorded_at);
        }
        if (recordCopy.detected_at && typeof recordCopy.detected_at === 'string') {
            recordCopy.detected_at = new Date(recordCopy.detected_at);
        }
        if (recordCopy.event_time && typeof recordCopy.event_time === 'string') {
            recordCopy.event_time = new Date(recordCopy.event_time);
        }
        if (recordCopy.created_at && typeof recordCopy.created_at === 'string') {
            recordCopy.created_at = new Date(recordCopy.created_at);
        }
        if (recordCopy.updated_at && typeof recordCopy.updated_at === 'string') {
            recordCopy.updated_at = new Date(recordCopy.updated_at);
        }

        recordCopy.last_synced_at = new Date();
        if (TTL_LOG_TABLES.has(tableName) && !recordCopy.ttl_expires_at) {
            recordCopy.ttl_expires_at = new Date();
        }

        if (tableName === 'devices' && recordCopy.device_uid) {
            await col.updateOne(
                { device_uid: recordCopy.device_uid },
                { $set: recordCopy },
                { upsert: true }
            );
        } else if (tableName === 'users' && recordCopy.email) {
            await col.updateOne(
                { email: recordCopy.email },
                { $set: recordCopy },
                { upsert: true }
            );
        } else if (tableName === 'sensors' && recordCopy.device_id && recordCopy.sensor_name) {
            await col.updateOne(
                { device_id: recordCopy.device_id, sensor_name: recordCopy.sensor_name },
                { $set: recordCopy },
                { upsert: true }
            );
        } else if (tableName === 'device_controls' && recordCopy.device_id && recordCopy.actuator_type) {
            await col.updateOne(
                { device_id: recordCopy.device_id, actuator_type: recordCopy.actuator_type },
                { $set: recordCopy },
                { upsert: true }
            );
        } else {
            if (recordCopy.log_id) {
                await col.updateOne(
                    { log_id: recordCopy.log_id },
                    { $set: recordCopy },
                    { upsert: true }
                );
            } else if (recordCopy.detection_id) {
                await col.updateOne(
                    { detection_id: recordCopy.detection_id },
                    { $set: recordCopy },
                    { upsert: true }
                );
            } else if (recordCopy.pest_log_id) {
                await col.updateOne(
                    { pest_log_id: recordCopy.pest_log_id },
                    { $set: recordCopy },
                    { upsert: true }
                );
            } else if (recordCopy.event_id) {
                await col.updateOne(
                    { event_id: recordCopy.event_id },
                    { $set: recordCopy },
                    { upsert: true }
                );
            } else if (recordCopy.alert_id) {
                await col.updateOne(
                    { alert_id: recordCopy.alert_id },
                    { $set: recordCopy },
                    { upsert: true }
                );
            } else if (recordCopy.recommendation_id) {
                await col.updateOne(
                    { recommendation_id: recordCopy.recommendation_id },
                    { $set: recordCopy },
                    { upsert: true }
                );
            } else {
                await col.insertOne(recordCopy);
            }
        }

        console.log(`🍃 [MongoDB Primary Insert] Record saved to MongoDB (${tableName})`);
        return recordCopy;
    } catch (err) {
        console.warn(`🍃 [MongoDB Insert Warning] Table ${tableName}:`, err.message);
        throw err;
    }
}

export async function getSystemHealth() {
    const mongoHealth = await checkMongoHealth();
    const redisHealth = await checkRedisHealth();

    return {
        timestamp: new Date().toISOString(),
        primary_storage: {
            engine: 'MongoDB Database',
            status: mongoHealth.status,
            database: mongoHealth.database,
            details: mongoHealth
        },
        fast_cache: {
            engine: redisHealth.engine || 'Redis Fast Cache',
            status: redisHealth.status,
            ping: redisHealth.ping || redisHealth.message || 'ok'
        },
        architecture: 'MongoDB Primary Document Database -> Redis Fast Caching Layer'
    };
}
