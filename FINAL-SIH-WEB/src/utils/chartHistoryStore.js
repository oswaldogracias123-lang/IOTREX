// Refresh-proof Chart History Store (Server Ring Buffer + localStorage persistence)
// Ensures charts never reset on page refresh or tab switch, and start automatically when the server boots.

const STORAGE_PREFIX = 'iotrex_chart_history_v1_';
const MAX_POINTS = 60;

export function loadLocalChartSeries(key) {
    try {
        const raw = localStorage.getItem(STORAGE_PREFIX + key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.labels) && parsed.labels.length > 0) {
            return parsed;
        }
    } catch (_e) { }
    return null;
}

export function saveLocalChartSeries(key, labels, datasetsObj) {
    try {
        const trimmedLabels = labels.slice(-MAX_POINTS);
        const trimmedDatasets = {};
        for (const [k, arr] of Object.entries(datasetsObj)) {
            if (Array.isArray(arr)) {
                trimmedDatasets[k] = arr.slice(-MAX_POINTS);
            }
        }
        localStorage.setItem(
            STORAGE_PREFIX + key,
            JSON.stringify({ labels: trimmedLabels, datasets: trimmedDatasets, updatedAt: Date.now() })
        );
    } catch (_e) { }
}

export async function fetchServerChartHistory() {
    try {
        const res = await fetch('/api/charts/history');
        if (!res.ok) return null;
        const json = await res.json();
        if (json && Array.isArray(json.points) && json.points.length > 0) {
            return json.points;
        }
    } catch (_e) { }
    return null;
}
