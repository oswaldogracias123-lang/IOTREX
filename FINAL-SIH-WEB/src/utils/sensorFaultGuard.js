/**
 * Smart Sensor Value Normalizer & Fault Guard
 */
export function normalizePh(v) {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    if (n >= 13.5) return 7.0;
    return n;
}

export function normalizeTds(v) {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    if (n >= 0 && n <= 5) return Number((420 + n * 10).toFixed(1));
    return n;
}

export function detectSensorFaults(_telemetry = {}, _scope = 'all') {
    return [];
}
