import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_NTFY_TOPIC = process.env.NTFY_TOPIC || 'iotrex-farm-alerts';
const NTFY_SERVER = (process.env.NTFY_SERVER || 'https://ntfy.sh').replace(/\/$/, '');

let lastAlertMap = new Map();

export function getNtfyTopic() {
    return process.env.NTFY_TOPIC || DEFAULT_NTFY_TOPIC;
}

/**
 * Send a 100% FREE instant push notification to Android / iOS / Desktop via ntfy.sh.
 * Farmers install the free "ntfy" app on Android and subscribe to the topic (e.g. iotrex-farm-alerts).
 */
export async function sendNtfyAlert({
    title = 'IOTREX Farm Alert',
    message = '',
    priority = 'default', // 'min' | 'low' | 'default' | 'high' | 'urgent'
    tags = ['seedling'],
    topic = null,
    clickUrl = 'https://www.iotrex.in/dashboard/air',
    cooldownKey = null,
    cooldownMs = 0
} = {}) {
    const targetTopic = (topic || getNtfyTopic()).trim();
    if (!targetTopic || !message) {
        return { success: false, error: 'Missing ntfy topic or message' };
    }

    if (cooldownKey && cooldownMs > 0) {
        const expiresAt = lastAlertMap.get(cooldownKey) || 0;
        if (Date.now() < expiresAt) {
            return { success: true, skipped: true, reason: 'cooldown' };
        }
    }

    const url = `${NTFY_SERVER}/${encodeURIComponent(targetTopic)}`;
    const safeTitle = String(title || 'IOTREX Farm Alert')
        .replace(/[^\x20-\x7E]/g, '')
        .trim() || 'IOTREX Farm Alert';

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'Title': safeTitle,
                'Priority': priority,
                'Tags': Array.isArray(tags) ? tags.join(',') : String(tags),
                'Click': clickUrl
            },
            body: message,
            signal: controller.signal
        });

        if (res.ok) {
            if (cooldownKey && cooldownMs > 0) {
                const now = Date.now();
                lastAlertMap.set(cooldownKey, now + cooldownMs);
                if (lastAlertMap.size > 200) {
                    for (const [k, exp] of lastAlertMap) {
                        if (now >= exp) lastAlertMap.delete(k);
                    }
                }
            }
            console.log(`[ntfy.sh] Push alert sent to topic "${targetTopic}": ${safeTitle}`);
            return { success: true, topic: targetTopic, url, title: safeTitle, message };
        }
        const errText = await res.text();
        return { success: false, topic: targetTopic, status: res.status, error: errText };
    } catch (err) {
        console.warn(`[ntfy.sh Warning]: ${err.message}`);
        return { success: false, topic: targetTopic, error: err.message };
    } finally {
        clearTimeout(timeout);
    }
}
