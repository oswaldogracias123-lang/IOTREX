import { getDynamicTelemetry, computeEnvironmentalScore } from './telemetryPipeline.js';
import { getNotificationRecipient } from './notificationConfig.js';
import { sendMetaTextMessage } from './metaWhatsappService.js';

// 7:00 AM IST Daily WhatsApp "Krishi Brief" Service

let briefConfig = {
    enabled: true,
    sendHourIST: 7,
    sendMinuteIST: 0,
    language: 'mr', // 'en' | 'hi' | 'mr'
    lastSentDate: null
};

let schedulerStarted = false;

export function getKrishiBriefConfig() {
    return { ...briefConfig };
}

export function updateKrishiBriefConfig(patch = {}) {
    if (typeof patch.enabled === 'boolean') briefConfig.enabled = patch.enabled;
    if (['en', 'hi', 'mr'].includes(patch.language)) briefConfig.language = patch.language;
    return { ...briefConfig };
}

export async function buildKrishiBriefMessage(lang = briefConfig.language) {
    const snap = await getDynamicTelemetry();
    const t = snap?.telemetry || {};
    const scoreObj = computeEnvironmentalScore(t);

    const fmt = (v, u = '') => (v !== null && v !== undefined && !isNaN(Number(v)) ? `${Number(v).toFixed(1)}${u}` : 'N/A');
    const dateStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    if (lang === 'hi') {
        return (
            `🌾 *IOTREX सुबह 7:00 बजे कृषि समाचार (${dateStr})*\n\n` +
            `• *पर्यावरण स्कोर:* ${scoreObj.score ?? '--'}/100 (${scoreObj.rating})\n` +
            `• *तापमान / आर्द्रता:* ${fmt(t.temperature, '°C')} / ${fmt(t.humidity, '%')}\n` +
            `• *मिट्टी की नमी:* ${fmt(t.soil_moisture, '%')} | *वर्षा:* ${t.rainDetected ? 'सक्रिय' : 'नहीं'}\n` +
            `• *पानी का पीएच / टीडीएस:* ${fmt(t.ph)} / ${fmt(t.tds_ppm, ' ppm')}\n` +
            `• *आज की सलाह:* ${t.rainDetected ? 'बारिश के कारण सिंचाई और छिड़काव रोकें।' : (Number(t.soil_moisture) < 35 ? 'सुबह 10–15 मिनट ड्रिप सिंचाई चलाएं।' : 'फसल की स्थिति स्थिर है; नियमित निगरानी जारी रखें।')}\n\n` +
            `📊 लाइव डॅशबोर्ड: https://iotrex-web.vercel.app`
        );
    }

    if (lang === 'mr') {
        return (
            `🌾 *IOTREX सकाळी ७:०० चे कृषी वृत्त (${dateStr})*\n\n` +
            `• *पर्यावरण गुणांक:* ${scoreObj.score ?? '--'}/100 (${scoreObj.rating})\n` +
            `• *तापमान / आर्द्रता:* ${fmt(t.temperature, '°C')} / ${fmt(t.humidity, '%')}\n` +
            `• *मातीतील ओलावा:* ${fmt(t.soil_moisture, '%')} | *पाऊस:* ${t.rainDetected ? 'सुरू' : 'नाही'}\n` +
            `• *पाण्याचा पीएच / टीडीएस:* ${fmt(t.ph)} / ${fmt(t.tds_ppm, ' ppm')}\n` +
            `• *आजचा सल्ला:* ${t.rainDetected ? 'पावसामुळे सिंचन व फवारणी थांबवा.' : (Number(t.soil_moisture) < 35 ? 'सकाळी १०–१५ मिनिटे ठिबक सिंचन चालवा.' : 'पिकाची स्थिती उत्तम आहे; नियमित निरीक्षण सुरू ठेवा.')}\n\n` +
            `📊 थेट डॅशबोर्ड: https://iotrex-web.vercel.app`
        );
    }

    return (
        `🌾 *IOTREX 7:00 AM Daily Krishi Brief (${dateStr})*\n\n` +
        `• *Environment Score:* ${scoreObj.score ?? '--'}/100 (${scoreObj.rating})\n` +
        `• *Temp / Humidity:* ${fmt(t.temperature, '°C')} / ${fmt(t.humidity, '%')}\n` +
        `• *Soil Moisture:* ${fmt(t.soil_moisture, '%')} | *Rain:* ${t.rainDetected ? 'Active' : 'Clear'}\n` +
        `• *Water pH / TDS:* ${fmt(t.ph)} / ${fmt(t.tds_ppm, ' ppm')}\n` +
        `• *Today's Tip:* ${t.rainDetected ? 'Pause irrigation & spraying due to rain.' : (Number(t.soil_moisture) < 35 ? 'Run morning drip irrigation for 10–15 mins.' : 'Conditions are steady; maintain standard monitoring.')}\n\n` +
        `📊 Live Dashboard: https://iotrex-web.vercel.app`
    );
}

export async function sendKrishiBriefNow({ lang, phone } = {}) {
    const targetLang = ['en', 'hi', 'mr'].includes(lang) ? lang : briefConfig.language;
    const message = await buildKrishiBriefMessage(targetLang);
    const recipient = await getNotificationRecipient().catch(() => ({ phone: '' }));
    const targetPhone = phone || recipient?.phone || process.env.ALERT_PHONE || '';

    let whatsappResult = { success: false, reason: 'No WhatsApp recipient configured' };
    if (targetPhone) {
        try {
            whatsappResult = await sendMetaTextMessage(targetPhone, message);
        } catch (err) {
            whatsappResult = { success: false, reason: err.message };
        }
    }

    return {
        status: 'ok',
        language: targetLang,
        sentAt: new Date().toISOString(),
        whatsappDispatched: Boolean(whatsappResult?.success),
        whatsappNotice: whatsappResult?.success ? 'Delivered via Meta WhatsApp API' : (whatsappResult?.reason || 'Preview ready (use Share to WhatsApp button if Meta token not set)'),
        preview: message
    };
}

export function startKrishiBriefScheduler() {
    if (schedulerStarted) return;
    if (process.argv.some(a => a === 'build')) return;
    schedulerStarted = true;

    const timer = setInterval(async () => {
        if (!briefConfig.enabled) return;
        // Convert current UTC time to IST (UTC+5:30)
        const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
        const h = ist.getUTCHours();
        const m = ist.getUTCMinutes();
        const todayKey = ist.toISOString().slice(0, 10);

        if (h === briefConfig.sendHourIST && m === briefConfig.sendMinuteIST && briefConfig.lastSentDate !== todayKey) {
            briefConfig.lastSentDate = todayKey;
            try {
                await sendKrishiBriefNow({ lang: briefConfig.language });
                console.log(`🌾 [KrishiBrief] Dispatched 7:00 AM IST daily brief (${briefConfig.language})`);
            } catch (err) {
                console.warn('[KrishiBrief] Daily dispatch notice:', err.message);
            }
        }
    }, 60 * 1000);

    if (typeof timer.unref === 'function') timer.unref();
}
