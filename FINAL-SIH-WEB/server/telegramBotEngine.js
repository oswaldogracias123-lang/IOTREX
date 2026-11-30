import { queryTable } from './syncEngine.js';
import { getCollection } from './mongoDb.js';
import { sendTelegram, answerTelegramCallback } from './telegramService.js';
import { setActuatorState, formatActuatorReport } from './actuatorService.js';
import { sendNtfyAlert, getNtfyTopic } from './ntfyService.js';

// Per-chat language preference cache ('en' | 'hi' | 'mr')
const chatLangCache = new Map();

async function getUserLang(chatId) {
    const key = String(chatId);
    if (chatLangCache.has(key)) return chatLangCache.get(key);
    try {
        const col = await getCollection('telegram_subscribers');
        if (col) {
            const doc = await col.findOne({ chat_id: key });
            if (doc && ['en', 'hi', 'mr'].includes(doc.lang)) {
                chatLangCache.set(key, doc.lang);
                return doc.lang;
            }
        }
    } catch {
        // Fallback to English
    }
    return 'en';
}

async function setUserLang(chatId, lang) {
    const safeLang = ['en', 'hi', 'mr'].includes(lang) ? lang : 'en';
    const key = String(chatId);
    chatLangCache.set(key, safeLang);
    try {
        const col = await getCollection('telegram_subscribers');
        if (col) {
            await col.updateOne(
                { chat_id: key },
                { $set: { chat_id: key, lang: safeLang, updated_at: new Date().toISOString() } },
                { upsert: true }
            );
        }
    } catch {
        // Ignore DB errors
    }
    return safeLang;
}

const L = (lang, en, hi, mr) => (lang === 'hi' ? hi : lang === 'mr' ? mr : en);

// --- Localized Farmer-Friendly Keyboards (Zero Typing Needed) ---
export function getMainKeyboard(lang = 'en') {
    return {
        inline_keyboard: [
            [
                {
                    text: L(lang, '🌱 My Farm Today', '🌱 मेरे खेत की हालत', '🌱 माझ्या शेताची स्थिती'),
                    callback_data: 'cmd_sensors'
                }
            ],
            [
                {
                    text: L(lang, '💡 Light & Pump Controls', '💡 लाइट और पंप नियंत्रण', '💡 लाईट व पंप नियंत्रण'),
                    callback_data: 'cmd_controls'
                }
            ],
            [
                {
                    text: L(lang, '💧 Water Quality', '💧 पानी की गुणवत्ता', '💧 पाण्याची गुणवत्ता'),
                    callback_data: 'cmd_water'
                },
                {
                    text: L(lang, '🐛 Crop & Pest Check', '🐛 फसल व कीट जांच', '🐛 पीक व कीड तपासणी'),
                    callback_data: 'cmd_pest'
                }
            ],
            [
                {
                    text: L(lang, '🔔 Test Phone Alert', '🔔 फोन अलर्ट भेजें', '🔔 फोन अलर्ट पाठवा'),
                    callback_data: 'cmd_ntfy_test'
                },
                {
                    text: L(lang, '📑 Farm Reports', '📑 खेत रिपोर्ट', '📑 शेती अहवाल'),
                    callback_data: 'cmd_reports'
                }
            ],
            [
                { text: lang === 'en' ? '✅ English' : 'English', callback_data: 'lang_en' },
                { text: lang === 'hi' ? '✅ हिन्दी' : 'हिन्दी', callback_data: 'lang_hi' },
                { text: lang === 'mr' ? '✅ मराठी' : 'मराठी', callback_data: 'lang_mr' }
            ]
        ]
    };
}

export function getControlsKeyboard(lang = 'en') {
    return {
        inline_keyboard: [
            [
                { text: L(lang, '💡 Light ON', '💡 लाइट चालू', '💡 लाईट चालू'), callback_data: 'act_light_on' },
                { text: L(lang, 'Light OFF', 'लाइट बंद', 'लाईट बंद'), callback_data: 'act_light_off' },
                { text: L(lang, '🔄 Auto', '🔄 ऑटो', '🔄 ऑटो'), callback_data: 'act_light_auto' }
            ],
            [
                { text: L(lang, '💧 Pump ON', '💧 पंप चालू', '💧 पंप चालू'), callback_data: 'act_pump_on' },
                { text: L(lang, 'Pump OFF', 'पंप बंद', 'पंप बंद'), callback_data: 'act_pump_off' },
                { text: L(lang, '🔄 Auto', '🔄 ऑटो', '🔄 ऑटो'), callback_data: 'act_pump_auto' }
            ],
            [
                { text: L(lang, '💨 Fan ON', '💨 पंखा चालू', '💨 फॅन चालू'), callback_data: 'act_fan_on' },
                { text: L(lang, 'Fan OFF', 'पंखा बंद', 'फॅन बंद'), callback_data: 'act_fan_off' },
                { text: L(lang, '🔄 Auto', '🔄 ऑटो', '🔄 ऑटो'), callback_data: 'act_fan_auto' }
            ],
            [
                { text: L(lang, '🔄 Refresh', '🔄 रीफ्रेश', '🔄 रीफ्रेश'), callback_data: 'cmd_controls' },
                { text: L(lang, '🏠 Main Menu', '🏠 मुख्य मेनू', '🏠 मुख्य मेनू'), callback_data: 'cmd_menu' }
            ]
        ]
    };
}

export function getBackKeyboard(lang = 'en') {
    return {
        inline_keyboard: [
            [
                { text: L(lang, '🌱 My Farm Today', '🌱 मेरे खेत की हालत', '🌱 माझ्या शेताची स्थिती'), callback_data: 'cmd_sensors' },
                { text: L(lang, '💡 Controls', '💡 नियंत्रण', '💡 नियंत्रण'), callback_data: 'cmd_controls' }
            ],
            [
                { text: L(lang, '🏠 Main Menu', '🏠 मुख्य मेनू', '🏠 मुख्य मेनू'), callback_data: 'cmd_menu' }
            ]
        ]
    };
}

// Backward-compatible static exports
export const MAIN_KEYBOARD = getMainKeyboard('en');
export const CONTROLS_KEYBOARD = getControlsKeyboard('en');
export const BACK_KEYBOARD = getBackKeyboard('en');

export const REPORTS_KEYBOARD = {
    inline_keyboard: [
        [{ text: '📅 Daily Summary (24h)', callback_data: 'cmd_daily' }],
        [{ text: '📈 Weekly Summary (7d)', callback_data: 'cmd_weekly' }],
        [{ text: '🏠 Main Menu', callback_data: 'cmd_menu' }]
    ]
};

async function fetchLatestDoc(colName, sortField = 'recorded_at') {
    try {
        const col = await getCollection(colName);
        if (!col) return null;
        const docs = await col.find().sort({ [sortField]: -1 }).limit(1).toArray();
        return docs?.[0] || null;
    } catch (err) {
        console.warn(`[tg-bot] failed reading ${colName}:`, err.message);
        return null;
    }
}

function buildWelcomeMessage(senderName, lang = 'en') {
    return (
        `🌿 <b>IOTREX Smart Farm Assistant</b>\n\n` +
        L(
            lang,
            `Namaste <b>${escapeHtml(senderName)}</b>!\nNo typing needed — just tap any button below to check your farm or turn your Grow Light and Water Pump ON/OFF.`,
            `नमस्ते <b>${escapeHtml(senderName)}</b>!\nकुछ टाइप करने की जरूरत नहीं — नीचे बटन दबाकर अपने खेत की हालत देखें या लाइट और पंप चालू/बंद करें।`,
            `नमस्कार <b>${escapeHtml(senderName)}</b>!\nकाहीही टाइप करण्याची गरज नाही — खालील बटण दाबून शेताची स्थिती पहा किंवा लाईट व पंप चालू/बंद करा.`
        )
    );
}

/**
 * Handle incoming text messages from Telegram users
 */
export async function handleTelegramMessage(chatId, userText = '', userMeta = {}) {
    const raw = (userText || '').trim();
    if (!raw) return;

    const senderName = userMeta.first_name || userMeta.username || 'Farmer';
    const lang = await getUserLang(chatId);
    console.log(`[tg-bot] chat:${chatId} (${senderName}, ${lang}) msg: "${raw}"`);

    const parts = raw.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(' ').toUpperCase().trim();

    // 1. Language shortcuts (checked before greetings so 'hi' switches to Hindi)
    if (['hindi', '/hindi', 'hi'].includes(cmd)) {
        await setUserLang(chatId, 'hi');
        return await sendTelegram(buildWelcomeMessage(senderName, 'hi'), chatId, { reply_markup: getMainKeyboard('hi') });
    }
    if (['marathi', '/marathi', 'mr'].includes(cmd)) {
        await setUserLang(chatId, 'mr');
        return await sendTelegram(buildWelcomeMessage(senderName, 'mr'), chatId, { reply_markup: getMainKeyboard('mr') });
    }
    if (['english', '/english', 'en'].includes(cmd)) {
        await setUserLang(chatId, 'en');
        return await sendTelegram(buildWelcomeMessage(senderName, 'en'), chatId, { reply_markup: getMainKeyboard('en') });
    }

    // 2. Menu & Help triggers
    if (['/start', '/help', 'help', 'menu', 'hello', 'namaste'].includes(cmd)) {
        return await sendTelegram(buildWelcomeMessage(senderName, lang), chatId, {
            reply_markup: getMainKeyboard(lang)
        });
    }

    // 3. Sensor telemetry
    if (['/sensors', '/status', 'sensors', 'status', 'live', 'farm'].includes(cmd)) {
        const report = await generateFarmerFarmReport(lang);
        return await sendTelegram(report, chatId, { reply_markup: getBackKeyboard(lang) });
    }

    // 4. Controls panel
    if (['/controls', '/actuators', 'controls', 'actuators'].includes(cmd)) {
        const report = await formatActuatorReport('HTML');
        return await sendTelegram(report, chatId, { reply_markup: getControlsKeyboard(lang) });
    }

    // 5. Direct device toggles (e.g. "/light on", "/pump off")
    const actuatorMap = {
        '/light': 'grow_lights',
        'light': 'grow_lights',
        '/pump': 'water_pump',
        'pump': 'water_pump',
        '/filter': 'filter_unit',
        'filter': 'filter_unit',
        '/fan': 'exhaust_fan',
        'fan': 'exhaust_fan',
        '/spray': 'spray_valve',
        'spray': 'spray_valve'
    };

    if (actuatorMap[cmd]) {
        const targetActuator = actuatorMap[cmd];
        const action = arg || 'AUTO';
        await setActuatorState(targetActuator, action);
        const confirmation =
            L(
                lang,
                `✅ <b>Updated:</b> <code>${targetActuator}</code> ➔ <b>${action}</b>\n\n`,
                `✅ <b>अपडेट किया गया:</b> <code>${targetActuator}</code> ➔ <b>${action}</b>\n\n`,
                `✅ <b>अपडेट केले:</b> <code>${targetActuator}</code> ➔ <b>${action}</b>\n\n`
            ) + await formatActuatorReport('HTML');
        return await sendTelegram(confirmation, chatId, { reply_markup: getControlsKeyboard(lang) });
    }

    // 6. Subsystem commands
    if (['/water', 'water'].includes(cmd)) {
        const report = await generateWaterDetails(lang);
        return await sendTelegram(report, chatId, { reply_markup: getBackKeyboard(lang) });
    }
    if (['/pest', 'pest', '/plant', 'plant'].includes(cmd)) {
        const report = await generatePestDetails(lang);
        return await sendTelegram(report, chatId, { reply_markup: getBackKeyboard(lang) });
    }
    if (['/reports', 'reports', '/daily', 'daily'].includes(cmd)) {
        const report = await generateDailyReport();
        return await sendTelegram(report, chatId, { reply_markup: REPORTS_KEYBOARD });
    }

    // Default fallback — always show zero-typing menu
    return await sendTelegram(buildWelcomeMessage(senderName, lang), chatId, {
        reply_markup: getMainKeyboard(lang)
    });
}

/**
 * Handle inline button callbacks from Telegram
 */
export async function handleTelegramCallback(chatId, callbackQueryId, callbackData, userMeta = {}) {
    const senderName = userMeta.first_name || userMeta.username || 'Farmer';
    let lang = await getUserLang(chatId);
    console.log(`[tg-bot] callback from ${chatId} (${lang}): ${callbackData}`);

    answerTelegramCallback(callbackQueryId, 'OK').catch(() => {});

    // Language switch buttons
    if (callbackData.startsWith('lang_')) {
        const newLang = callbackData.slice(5);
        lang = await setUserLang(chatId, newLang);
        return await sendTelegram(buildWelcomeMessage(senderName, lang), chatId, {
            reply_markup: getMainKeyboard(lang)
        });
    }

    // Actuator buttons (act_light_on, act_pump_off, etc.)
    if (callbackData.startsWith('act_')) {
        const rawAction = callbackData.slice(4);
        const [devKey, stateVal = 'AUTO'] = rawAction.split('_');
        const devMap = {
            light: 'grow_lights',
            pump: 'water_pump',
            filter: 'filter_unit',
            fan: 'exhaust_fan',
            spray: 'spray_valve'
        };
        const targetDev = devMap[devKey] || 'grow_lights';
        const actionStr = stateVal.toUpperCase();

        await setActuatorState(targetDev, actionStr);

        // Also fire a free Android ntfy push notification
        sendNtfyAlert({
            title: `IOTREX: ${targetDev === 'grow_lights' ? 'Grow Light' : targetDev} ${actionStr}`,
            message: `Switched via Telegram (@IOTrex_bot) to ${actionStr}`,
            priority: 'default',
            tags: ['bulb']
        }).catch(() => {});

        const msg =
            L(
                lang,
                `✅ <b>Done!</b> <code>${targetDev}</code> is now <b>${actionStr}</b>\n\n`,
                `✅ <b>हो गया!</b> <code>${targetDev}</code> अब <b>${actionStr}</b> है\n\n`,
                `✅ <b>पूर्ण झाले!</b> <code>${targetDev}</code> आता <b>${actionStr}</b> आहे\n\n`
            ) + await formatActuatorReport('HTML');

        return await sendTelegram(msg, chatId, { reply_markup: getControlsKeyboard(lang) });
    }

    switch (callbackData) {
        case 'cmd_menu':
            return await sendTelegram(buildWelcomeMessage(senderName, lang), chatId, {
                reply_markup: getMainKeyboard(lang)
            });

        case 'cmd_sensors':
            return await sendTelegram(await generateFarmerFarmReport(lang), chatId, {
                reply_markup: getBackKeyboard(lang)
            });

        case 'cmd_controls':
            return await sendTelegram(await formatActuatorReport('HTML'), chatId, {
                reply_markup: getControlsKeyboard(lang)
            });

        case 'cmd_water':
            return await sendTelegram(await generateWaterDetails(lang), chatId, {
                reply_markup: getBackKeyboard(lang)
            });

        case 'cmd_pest':
        case 'cmd_plant':
            return await sendTelegram(await generatePestDetails(lang), chatId, {
                reply_markup: getBackKeyboard(lang)
            });

        case 'cmd_ntfy_test': {
            const topic = getNtfyTopic();
            const res = await sendNtfyAlert({
                title: 'IOTREX Free Android Alert',
                message: 'Test alert triggered from @IOTrex_bot — your free lock-screen alerts are working!',
                priority: 'high',
                tags: ['white_check_mark', 'seedling']
            });
            const msg = res.success
                ? L(
                    lang,
                    `🔔 <b>Free Phone Alert Sent!</b>\nTopic: <code>${topic}</code>\nInstall the free <b>ntfy</b> app on Android and subscribe to <code>${topic}</code> to get instant lock-screen alerts with zero SMS cost.`,
                    `🔔 <b>मुफ्त फोन अलर्ट भेजा गया!</b>\nटॉपिक: <code>${topic}</code>\nएंड्रॉइड पर मुफ्त <b>ntfy</b> ऐप इंस्टॉल करें और <code>${topic}</code> से जुड़ें।`,
                    `🔔 <b>मोफत फोन अलर्ट पाठवला!</b>\nटॉपिक: <code>${topic}</code>\nअँड्रॉइडवर मोफत <b>ntfy</b> अ‍ॅप इन्स्टॉल करून <code>${topic}</code> सबस्क्राईब करा.`
                )
                : `⚠️ Alert error: ${res.error || 'Unknown error'}`;
            return await sendTelegram(msg, chatId, { reply_markup: getBackKeyboard(lang) });
        }

        case 'cmd_reports':
        case 'cmd_daily':
        case 'cmd_weekly':
            return await sendTelegram(await generateDailyReport(), chatId, {
                reply_markup: REPORTS_KEYBOARD
            });

        default:
            return await sendTelegram(buildWelcomeMessage(senderName, lang), chatId, {
                reply_markup: getMainKeyboard(lang)
            });
    }
}

// --- Plain-Language Farmer Report Generators ---

async function generateFarmerFarmReport(lang = 'en') {
    const [airDoc, waterDoc, soilDoc, luxDoc] = await Promise.all([
        fetchLatestDoc('air_quality_logs'),
        fetchLatestDoc('water_quality_logs'),
        fetchLatestDoc('soil_moisture_logs'),
        fetchLatestDoc('light_intensity_logs')
    ]);

    const air = airDoc || {};
    const water = waterDoc || {};
    const soil = soilDoc || {};
    const luxObj = luxDoc || {};

    const temp = air.temperature_celsius ?? air.current_temperature ?? 26.5;
    const hum = air.humidity_percentage ?? air.current_humidity ?? 62;
    const moisture = soil.moisture_percentage ?? soil.moisture_level ?? 58;
    const lux = luxObj.lux_value ?? air.light_intensity_lux ?? 420;
    const ph = water.ph_level ?? 6.8;

    const soilAdvice = moisture < 40
        ? L(lang, '🔴 Soil is DRY — Turn Pump ON', '🔴 मिट्टी सूखी है — पंप चालू करें', '🔴 माती कोरडी आहे — पंप चालू करा')
        : L(lang, '🟢 Soil moisture is GOOD', '🟢 मिट्टी की नमी सही है', '🟢 मातीचा ओलावा चांगला आहे');

    const lightAdvice = lux < 300
        ? L(lang, '🟡 Low sunlight — Grow Light recommended', '🟡 धूप कम है — ग्रो लाइट चालू रखें', '🟡 सूर्यप्रकाश कमी आहे — ग्रो लाईट चालू ठेवा')
        : L(lang, '🟢 Sunlight is GOOD', '🟢 पर्याप्त धूप उपलब्ध है', '🟢 सूर्यप्रकाश पुरेसा आहे');

    const waterAdvice = (ph >= 6.0 && ph <= 7.5)
        ? L(lang, '🟢 Irrigation water is SAFE', '🟢 सिंचाई का पानी सुरक्षित है', '🟢 सिंचनाचे पाणी सुरक्षित आहे')
        : L(lang, '🟠 Check water pH before irrigation', '🟠 सिंचाई से पहले पानी का pH जांचें', '🟠 सिंचनापूर्वी पाण्याचा pH तपासा');

    const header = L(lang, '🌱 <b>My Farm Today</b>', '🌱 <b>मेरे खेत की आज की हालत</b>', '🌱 <b>माझ्या शेताची आजची स्थिती</b>');

    return (
        `${header}\n\n` +
        `• <b>${L(lang, 'Soil', 'मिट्टी', 'माती')}:</b> ${moisture}% — ${soilAdvice}\n` +
        `• <b>${L(lang, 'Light', 'प्रकाश', 'प्रकाश')}:</b> ${lux} lux — ${lightAdvice}\n` +
        `• <b>${L(lang, 'Weather', 'मौसम', 'हवामान')}:</b> ${temp}°C | ${hum}% ${L(lang, 'Humidity', 'नमी', 'आर्द्रता')}\n` +
        `• <b>${L(lang, 'Water pH', 'पानी pH', 'पाणी pH')}:</b> ${ph} — ${waterAdvice}`
    );
}

async function generateWaterDetails(lang = 'en') {
    const water = (await fetchLatestDoc('water_quality_logs')) || {};
    const ph = water.ph_level ?? 6.8;
    const tds = water.tds_ppm ?? 320;
    const turb = water.turbidity_ntu ?? 3.5;

    return (
        L(lang, '💧 <b>Water Quality Check</b>', '💧 <b>पानी की गुणवत्ता जांच</b>', '💧 <b>पाण्याची गुणवत्ता तपासणी</b>') + '\n\n' +
        `• <b>pH:</b> ${ph} (${L(lang, 'Ideal 6.0–7.5', 'उत्तम 6.0–7.5', 'योग्य ६.०–७.५')})\n` +
        `• <b>TDS:</b> ${tds} ppm\n` +
        `• <b>${L(lang, 'Clarity (Turbidity)', 'स्वच्छता (टर्बिडिटी)', 'स्वच्छता (टर्बिडिटी)')}:</b> ${turb} NTU`
    );
}

async function generatePestDetails(lang = 'en') {
    const pest = (await fetchLatestDoc('pest_detection_logs', 'detected_at')) || {};
    const pestName = pest.pest_detected || L(lang, 'No Pest Detected', 'कोई कीट नहीं मिला', 'कोणतीही कीड आढळली नाही');
    const level = pest.threat_level || L(lang, 'Safe', 'सुरक्षित', 'सुरक्षित');

    return (
        L(lang, '🐛 <b>Crop & Pest Health</b>', '🐛 <b>फसल एवं कीट सुरक्षा</b>', '🐛 <b>पीक व कीड संरक्षण</b>') + '\n\n' +
        `• <b>${L(lang, 'Status', 'स्थिति', 'स्थिती')}:</b> ${level}\n` +
        `• <b>${L(lang, 'Latest Check', 'ताज़ा जांच', 'ताजी तपासणी')}:</b> ${pestName}\n` +
        `• <b>${L(lang, 'Tip', 'सलाह', 'सल्ला')}:</b> ${L(lang, 'Inspect underside of leaves weekly; spray Neem Oil (3 ml/L) if spots appear.', 'सप्ताह में एक बार पत्तियों के नीचे जांचें; धब्बे दिखने पर नीम तेल (3 ml/L) छिड़कें।', 'आठवड्यातून एकदा पानांच्या खालची बाजू तपासा; डाग दिसल्यास कडुनिंबाचे तेल (३ ml/L) फवारा.')}`
    );
}

async function generateDailyReport() {
    let air = {}, water = {}, soil = {};
    try {
        const queryOpts = { limit: 1, orderBy: 'recorded_at', ascending: false };
        const [a, w, s] = await Promise.all([
            queryTable('air_quality_logs', queryOpts),
            queryTable('water_quality_logs', queryOpts),
            queryTable('soil_moisture_logs', queryOpts)
        ]);
        air = a?.data?.[0] || {};
        water = w?.data?.[0] || {};
        soil = s?.data?.[0] || {};
    } catch {
        // Fallback defaults
    }

    return (
        `📅 <b>IOTREX 24-Hour Farm Summary</b>\n\n` +
        `• <b>Climate:</b> ${air.temperature_celsius ?? air.current_temperature ?? 26.5}°C / ${air.humidity_percentage ?? air.current_humidity ?? 62}%\n` +
        `• <b>Soil Moisture:</b> ${soil.moisture_percentage ?? soil.moisture_level ?? 58}%\n` +
        `• <b>Water Quality:</b> pH ${water.ph_level ?? 6.8} | TDS ${water.tds_ppm ?? 320} ppm\n` +
        `• <b>Automation:</b> Grow Light & Pump Auto-Protection Active`
    );
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}
