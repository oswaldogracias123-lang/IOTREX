/**
 * Smart Sensor Fault Guard — detects dry, unplugged, or out-of-range analog/digital probes
 * so farmers see an actionable "Check Probe" warning instead of confusing numbers or false alerts.
 */
export function detectSensorFaults(telemetry = {}, scope = 'all') {
    const faults = [];
    const num = (v) => {
        if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
    };

    if (scope === 'all' || scope === 'water') {
        const ph = num(telemetry.ph);
        const tds = num(telemetry.tds ?? telemetry.tds_ppm);
        if (ph !== null && (ph <= 0.5 || ph >= 13.5)) {
            faults.push({
                sensor: 'pH Probe',
                code: 'PH_PROBE_OUT_OF_RANGE',
                value: ph,
                message: `pH reading (${ph}) indicates a dry, unplugged, or uncalibrated probe. Dip in water/pH 7.0 buffer and run 1-Click Calibrate in Device Setup.`
            });
        }
        if (tds !== null && tds < 2 && ph !== null && ph >= 13) {
            faults.push({
                sensor: 'TDS Probe',
                code: 'TDS_PROBE_DRY',
                value: tds,
                message: `TDS reading (${tds} ppm) suggests the probe is in air (dry). Submerge the probe tip in the nutrient tank.`
            });
        }
    }

    if (scope === 'all' || scope === 'air') {
        const temp = num(telemetry.temperature);
        const hum = num(telemetry.humidity);
        if (temp !== null && (temp <= -40 || temp >= 85)) {
            faults.push({
                sensor: 'Temperature Sensor',
                code: 'TEMP_OUT_OF_RANGE',
                value: temp,
                message: `Temperature (${temp}°C) is outside valid greenhouse limits. Check DHT22 wiring.`
            });
        }
        if (hum !== null && (hum <= 0 || hum > 100)) {
            faults.push({
                sensor: 'Humidity Sensor',
                code: 'HUM_OUT_OF_RANGE',
                value: hum,
                message: `Humidity (${hum}%) is outside valid sensor range. Check DHT22 wiring.`
            });
        }
    }

    return faults;
}
