import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { speakAdvisory, stopSpeech } from '../utils/speechService';
import { fetchLatestSensorData } from '../api/dataService';
import './AskIotrexVoice.css';

const QUICK_PROMPTS = {
    en: [
        'Full farm health report',
        'Should I water crops now?',
        'Turn on grow light',
        'Today’s tomato & onion rates',
        'Water pH & TDS check',
        'Pest & spray guidance'
    ],
    hi: [
        'खेत की पूरी रिपोर्ट बताएं',
        'क्या अभी पानी का पंप चलाऊँ?',
        'ग्रो लाइट चालू करें',
        'आज के टमाटर और प्याज के भाव',
        'पानी का पीएच और टीडीएस जाँचें',
        'कीट और छिड़काव की सलाह'
    ],
    mr: [
        'शेताचा संपूर्ण अहवाल सांगा',
        'आता पाण्याचा पंप सुरू करू का?',
        'ग्रो लाईट सुरू करा',
        'आजचे टोमॅटो व कांद्याचे दर',
        'पाण्याचा पीएच आणि टीडीएस तपासा',
        'कीड आणि फवारणीचा सल्ला'
    ]
};

function extractSensorMetrics(sensor) {
    const temp = sensor?.temperature ?? sensor?.telemetry?.temperature ?? sensor?.atmosphere?.temperature_c ?? null;
    const hum = sensor?.humidity ?? sensor?.telemetry?.humidity ?? sensor?.atmosphere?.humidity_percent ?? null;
    const soil = sensor?.soil_moisture ?? sensor?.telemetry?.soil_moisture ?? sensor?.soil?.moisture_percent ?? null;
    const ph = sensor?.ph ?? sensor?.telemetry?.ph ?? sensor?.water?.ph ?? null;
    const tds = sensor?.tds_ppm ?? sensor?.telemetry?.tds_ppm ?? sensor?.water?.tds_ppm ?? null;
    const lux = sensor?.lux ?? sensor?.telemetry?.lux ?? sensor?.atmosphere?.light_lux ?? null;
    const rain = Boolean(sensor?.rainDetected || sensor?.rain_detected || sensor?.telemetry?.rainDetected || sensor?.atmosphere?.rain_status === 'RAIN DETECTED');
    const gas = Boolean(sensor?.gasDetected || sensor?.gas_detected || sensor?.telemetry?.gasDetected || sensor?.atmosphere?.mq2_status === 'DANGER' || sensor?.atmosphere?.mq2_status === 'WARNING');
    return { temp, hum, soil, ph, tds, lux, rain, gas };
}

function computeFarmScore(m) {
    let score = 100;
    if (m.temp !== null) {
        const t = Number(m.temp);
        if (t < 15 || t > 38) score -= 22;
        else if (t < 20 || t > 33) score -= 10;
    }
    if (m.hum !== null) {
        const h = Number(m.hum);
        if (h < 30 || h > 85) score -= 18;
        else if (h < 45 || h > 78) score -= 8;
    }
    if (m.soil !== null) {
        const s = Number(m.soil);
        if (s < 30 || s > 90) score -= 15;
    }
    if (m.ph !== null) {
        const p = Number(m.ph);
        if (p < 5.5 || p > 8.2) score -= 18;
    }
    if (m.gas) score -= 35;
    return Math.max(0, Math.min(100, Math.round(score)));
}

async function sendRelayCommand(actuatorType, action) {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('iotrex_token') : null;
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch('/api/controls', {
        method: 'POST',
        headers,
        body: JSON.stringify({ actuator_type: actuatorType, action })
    });
    if (res.status === 401 || res.status === 403) {
        return { ok: false, authRequired: true };
    }
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, data: json };
}

async function buildInteractiveAnswer(question, sensor, lang, marketData) {
    const q = String(question || '').toLowerCase();
    const m = extractSensorMetrics(sensor);
    const L = (en, hi, mr) => (lang === 'hi' ? hi : lang === 'mr' ? mr : en);
    const fmt = (v, unit = '') =>
        v !== null && v !== undefined && Number.isFinite(Number(v))
            ? `${Number(v).toFixed(1)}${unit}`
            : L('N/A', 'उपलब्ध नहीं', 'उपलब्ध नाही');

    // 1. LIVE RELAY CONTROL: GROW LIGHT ON / OFF / AUTO
    if (/(light|लाइट|लाईट|lamp|bulb).*(on|off|auto|start|stop|चालू|बंद|सुरू|ऑटो)|(turn on|turn off|switch on|switch off|चालू कर|बंद कर|सुरू कर).*(light|लाइट|लाईट)/.test(q)) {
        const action = /off|stop|बंद/.test(q) ? 'OFF' : /auto|ऑटो/.test(q) ? 'AUTO' : 'ON';
        try {
            const r = await sendRelayCommand('grow_lights', action);
            if (r.authRequired) {
                return {
                    text: L(
                        'Please log in to your IOTREX operator account first so I can safely switch the Grow Light relay.',
                        'ग्रो लाइट रिले को सुरक्षित रूप से नियंत्रित करने के लिए कृपया पहले अपने IOTREX खाते में लॉगिन करें।',
                        'ग्रो लाईट रिले सुरक्षितपणे नियंत्रित करण्यासाठी कृपया आधी तुमच्या IOTREX खात्यात लॉगिन करा.'
                    ),
                    actions: [{ label: L('Open Login', 'लॉगिन खोलें', 'लॉगिन उघडा'), route: '/login' }]
                };
            }
            if (r.ok) {
                return {
                    text: L(
                        `Done! Grow Light relay (GPIO 1) has been switched to ${action}. Current ambient light is ${fmt(m.lux, ' lux')}.`,
                        `हो गया! ग्रो लाइट रिले (GPIO 1) को ${action === 'ON' ? 'चालू' : action === 'OFF' ? 'बंद' : 'ऑटो'} कर दिया गया है। वर्तमान प्रकाश ${fmt(m.lux, ' लक्स')} है।`,
                        `झाले! ग्रो लाईट रिले (GPIO 1) ${action === 'ON' ? 'सुरू' : action === 'OFF' ? 'बंद' : 'ऑटो'} केला आहे. सध्याचा प्रकाश ${fmt(m.lux, ' लक्स')} आहे.`
                    ),
                    actions: [
                        { label: action === 'ON' ? L('Turn Light OFF', 'लाइट बंद करें', 'लाईट बंद करा') : L('Turn Light ON', 'लाइट चालू करें', 'लाईट सुरू करा'), prompt: action === 'ON' ? 'Turn off grow light' : 'Turn on grow light' },
                        { label: L('Air Dashboard', 'वायु डैशबोर्ड', 'हवा डॅशबोर्ड'), route: '/dashboard/air' }
                    ]
                };
            }
        } catch (_err) { }
        return {
            text: L(
                'Could not reach the ESP32-S3 relay controller right now. Check hardware connection on Air & Pollution dashboard.',
                'अभी ESP32-S3 रिले कंट्रोलर से संपर्क नहीं हो सका। कृपया वायु डैशबोर्ड पर कनेक्शन जाँचें।',
                'सध्या ESP32-S3 रिले कंट्रोलरशी संपर्क होऊ शकला नाही. कृपया हवा डॅशबोर्डवर कनेक्शन तपासा.'
            ),
            actions: [{ label: L('Open Air Controls', 'वायु नियंत्रण खोलें', 'हवा नियंत्रणे उघडा'), route: '/dashboard/air' }]
        };
    }

    // 2. LIVE RELAY CONTROL: WATER PUMP ON / OFF / AUTO
    if (/(pump|पंप|motor|मोटर).*(on|off|auto|start|stop|चालू|बंद|सुरू|ऑटो)|(turn on|turn off|switch on|switch off|चालू कर|बंद कर|सुरू कर).*(pump|पंप|motor)/.test(q)) {
        const action = /off|stop|बंद/.test(q) ? 'OFF' : /auto|ऑटो/.test(q) ? 'AUTO' : 'ON';
        try {
            const r = await sendRelayCommand('water_pump', action);
            if (r.authRequired) {
                return {
                    text: L(
                        'Please log in to your IOTREX operator account first so I can control the Water Pump relay safely.',
                        'पानी के पंप को सुरक्षित रूप से नियंत्रित करने के लिए कृपया पहले अपने IOTREX खाते में लॉगिन करें।',
                        'पाण्याचा पंप सुरक्षितपणे नियंत्रित करण्यासाठी कृपया आधी तुमच्या IOTREX खात्यात लॉगिन करा.'
                    ),
                    actions: [{ label: L('Open Login', 'लॉगिन खोलें', 'लॉगिन उघडा'), route: '/login' }]
                };
            }
            if (r.ok) {
                return {
                    text: L(
                        `Done! Water Pump relay (GPIO 17) is now set to ${action}. Live soil moisture is ${fmt(m.soil, '%')}.`,
                        `हो गया! पानी का पंप रिले (GPIO 17) अब ${action === 'ON' ? 'चालू' : action === 'OFF' ? 'बंद' : 'ऑटो'} मोड में है। मिट्टी की नमी ${fmt(m.soil, '%')} है।`,
                        `झाले! पाण्याचा पंप रिले (GPIO 17) आता ${action === 'ON' ? 'सुरू' : action === 'OFF' ? 'बंद' : 'ऑटो'} मोडवर आहे. मातीतील ओलावा ${fmt(m.soil, '%')} आहे.`
                    ),
                    actions: [
                        { label: action === 'ON' ? L('Turn Pump OFF', 'पंप बंद करें', 'पंप बंद करा') : L('Turn Pump ON', 'पंप चालू करें', 'पंप सुरू करा'), prompt: action === 'ON' ? 'Turn off water pump' : 'Turn on water pump' },
                        { label: L('Water Dashboard', 'जल डैशबोर्ड', 'पाणी डॅशबोर्ड'), route: '/dashboard/water' }
                    ]
                };
            }
        } catch (_err) { }
    }

    // 3. FOUNDERS / ABOUT IOTREX
    if (/founder|who made|who built|who created|oswaldo|tarannum|about iotrex|संस्थापक|किसने बनाया|कोणी बनवले/.test(q)) {
        return {
            text: L(
                'IOTREX was founded by Oswaldo Peter Gracias (Founder — Technical & Business) and Tarannum Malik (Founder — Business Management & Marketing). It combines ESP32-S3 greenhouse telemetry, Raspberry Pi vision, Unified 3-Model YOLO11 AI, and multilingual farmer tools.',
                'IOTREX की स्थापना Oswaldo Peter Gracias (संस्थापक — तकनीकी एवं व्यवसाय) और Tarannum Malik (संस्थापक — व्यवसाय प्रबंधन एवं मार्केटिंग) द्वारा की गई है। यह ESP32-S3 सेंसर, रास्पबेरी पाई विज़न और यूनिफाइड YOLO11 AI को जोड़ता है।',
                'IOTREX ची स्थापना Oswaldo Peter Gracias (संस्थापक — तांत्रिक व व्यवसाय) आणि Tarannum Malik (संस्थापक — व्यवसाय व्यवस्थापन व मार्केटिंग) यांनी केली आहे. ही प्रणाली ESP32-S3 सेन्सर्स, रास्पबेरी पाय व्हिजन आणि युनिफाइड YOLO11 AI एकत्र आणते.'
            ),
            actions: [{ label: L('Meet the Founders', 'संस्थापकों से मिलें', 'संस्थापकांना भेटा'), route: '/about' }]
        };
    }

    // 4. NAVIGATION COMMANDS
    if (/(open|go to|show|खोल|दाखव|उघड).*(kisan|khata|किसान|खाता|खाते)/.test(q)) {
        return {
            text: L('Opening Kisan Hub & Govt-Rate Kisan Khata for you.', 'आपके लिए किसान हब और किसान खाता खोल रही हूँ।', 'तुमच्यासाठी किसान हब आणि किसान खाते उघडत आहे.'),
            navigateTo: '/dashboard/kisan-hub',
            actions: [{ label: L('Open Kisan Hub', 'किसान हब खोलें', 'किसान हब उघडा'), route: '/dashboard/kisan-hub' }]
        };
    }
    if (/(open|go to|show|खोल|दाखव|उघड).*(pest|कीट|कीड|camera|कैमरा|कॅमेरा)/.test(q)) {
        return {
            text: L('Opening Live Pest Detection & Raspberry Pi Camera diagnostics.', 'लाइव कीट पहचान और कैमरा डायग्नोस्टिक्स खोल रही हूँ।', 'थेट कीड ओळख आणि कॅमेरा तपासणी उघडत आहे.'),
            navigateTo: '/dashboard/pest',
            actions: [{ label: L('Pest AI Dashboard', 'कीट AI डैशबोर्ड', 'कीड AI डॅशबोर्ड'), route: '/dashboard/pest' }]
        };
    }
    if (/(open|go to|show|खोल|दाखव|उघड).*(plant|disease|crop|पौध|फसल|पीक|रोग)/.test(q)) {
        return {
            text: L('Opening Plant Health & Unified YOLO11 Disease Diagnostics.', 'फसल स्वास्थ्य और YOLO11 रोग पहचान डैशबोर्ड खोल रही हूँ।', 'पीक आरोग्य आणि YOLO11 रोग निदान डॅशबोर्ड उघडत आहे.'),
            navigateTo: '/dashboard/plant',
            actions: [{ label: L('Plant Health AI', 'फसल स्वास्थ्य AI', 'पीक आरोग्य AI'), route: '/dashboard/plant' }]
        };
    }

    // 5. LIVE GOVT MANDI / CROP / FERTILIZER RATES
    if (/rate|price|mandi|market|tomato|onion|potato|wheat|chilli|urea|dap|भाव|दर|मंडी|बाजार|टमाटर|प्याज|आलू|कांदा|टोमॅटो|बटाटा/.test(q)) {
        const crops = marketData?.crops || [];
        const matched = crops.filter(c => {
            const terms = [c.name, c.hi, c.mr, c.commodity].filter(Boolean).map(s => s.toLowerCase());
            return terms.some(term => q.includes(term.split(' ')[0]));
        });
        const list = matched.length > 0 ? matched.slice(0, 3) : crops.slice(0, 4);
        if (list.length > 0) {
            const summary = list
                .map(c => {
                    const cname = lang === 'hi' ? c.hi : lang === 'mr' ? c.mr : c.name;
                    return `${cname}: ₹${c.modalPriceKg}/kg`;
                })
                .join(' • ');
            return {
                text: L(
                    `Live Govt Mandi Reference Rates: ${summary}. Open Kisan Hub to add any crop or custom farmer price directly to your Khata.`,
                    `सरकारी मंडी संदर्भ दरें: ${summary}। किसी भी फसल या अपनी खुद की कीमत को सीधे किसान खाते में जोड़ने के लिए किसान हब खोलें।`,
                    `सरकारी बाजारभाव संदर्भ दर: ${summary}. कोणतेही पीक किंवा तुमचा स्वतःचा दर थेट किसान खात्यात जोडण्यासाठी किसान हब उघडा.`
                ),
                actions: [{ label: L('Open Kisan Khata', 'किसान खाता खोलें', 'किसान खाते उघडा'), route: '/dashboard/kisan-hub' }]
            };
        }
    }

    // 6. IRRIGATION / PUMP / SOIL ADVICE
    if (/pump|irrigat|water.*crop|water.*plant|soil|moist|पंप|सिंचाई|नमी|पानी चला|सिंचन|ओलावा|पाणी दे/.test(q)) {
        const soilNum = m.soil !== null ? Number(m.soil) : null;
        if (m.rain) {
            return {
                text: L(
                    `Active rainfall is detected and soil moisture is ${fmt(m.soil, '%')}. Keep the water pump OFF to prevent root waterlogging.`,
                    `अभी बारिश का पता चला है और मिट्टी की नमी ${fmt(m.soil, '%')} है। जलभराव से बचने के लिए पानी का पंप बंद रखें।`,
                    `सध्या पाऊस सुरू आहे आणि मातीतील ओलावा ${fmt(m.soil, '%')} आहे. पाणी साचू नये म्हणून पंप बंद ठेवा.`
                ),
                actions: [{ label: L('Set Pump OFF', 'पंप बंद करें', 'पंप बंद करा'), prompt: 'Turn off water pump' }]
            };
        }
        if (soilNum !== null && soilNum < 35) {
            return {
                text: L(
                    `Soil moisture is low at ${soilNum.toFixed(0)}%. Recommend running drip irrigation for 10 to 15 minutes right now.`,
                    `मिट्टी की नमी केवल ${soilNum.toFixed(0)}% है, जो कम है। तुरंत 10 से 15 मिनट के लिए ड्रिप सिंचाई पंप चालू करें।`,
                    `मातीतील ओलावा फक्त ${soilNum.toFixed(0)}% आहे, जो कमी आहे. त्वरित १० ते १५ मिनिटांसाठी ठिबक सिंचन पंप सुरू करा.`
                ),
                actions: [{ label: L('Turn Pump ON Now', 'पंप चालू करें', 'पंप सुरू करा'), prompt: 'Turn on water pump' }]
            };
        }
        if (soilNum !== null && soilNum > 80) {
            return {
                text: L(
                    `Soil moisture is high at ${soilNum.toFixed(0)}%. Keep irrigation OFF until moisture drops below 70% so roots stay oxygenated.`,
                    `मिट्टी की नमी ${soilNum.toFixed(0)}% है, जो काफी अधिक है। अभी सिंचाई बंद रखें ताकि जड़ों को हवा मिल सके।`,
                    `मातीतील ओलावा ${soilNum.toFixed(0)}% आहे, जो खूप जास्त आहे. सध्या सिंचन बंद ठेवा जेणेकरून मुळांना हवा मिळेल.`
                ),
                actions: [{ label: L('Water Dashboard', 'जल डैशबोर्ड', 'पाणी डॅशबोर्ड'), route: '/dashboard/water' }]
            };
        }
        return {
            text: L(
                `Soil moisture is balanced at ${fmt(m.soil, '%')}. Keep the irrigation pump in AUTO mode.`,
                `मिट्टी की नमी ${fmt(m.soil, '%')} है, जो संतुलित है। पंप को ऑटो मोड में रखें।`,
                `मातीतील ओलावा ${fmt(m.soil, '%')} असून संतुलित आहे. पंप ऑटो मोडवर ठेवा.`
            ),
            actions: [
                { label: L('Turn Pump ON', 'पंप चालू करें', 'पंप सुरू करा'), prompt: 'Turn on water pump' },
                { label: L('Set Pump AUTO', 'पंप ऑटो करें', 'पंप ऑटो करा'), prompt: 'Set water pump auto' }
            ]
        };
    }

    // 7. WATER QUALITY (pH / TDS / TURBIDITY)
    if (/ph|tds|turbid|water quality|पीएच|टीडीएस|जल|पाणी गुणवत्ता|क्षार/.test(q)) {
        const phNum = m.ph !== null ? Number(m.ph) : null;
        const phStatus = phNum === null
            ? ''
            : phNum < 6.0
                ? L('acidic', 'अम्लीय है', 'आम्लयुक्त आहे')
                : phNum > 7.5
                    ? L('alkaline', 'क्षारीय है', 'क्षारीय आहे')
                    : L('optimal and safe', 'बिल्कुल सुरक्षित है', 'पूर्णपणे सुरक्षित आहे');
        return {
            text: L(
                `Water pH is ${fmt(m.ph)} (${phStatus}) and TDS is ${fmt(m.tds, ' ppm')}. Ideal crop irrigation pH is 6.5 to 7.5 with TDS under 800 ppm.`,
                `पानी का पीएच ${fmt(m.ph)} (${phStatus}) और टीडीएस ${fmt(m.tds, ' पीपीएम')} है। फसलों के लिए आदर्श पीएच 6.5 से 7.5 और टीडीएस 800 पीपीएम से कम होना चाहिए।`,
                `पाण्याचा पीएच ${fmt(m.ph)} (${phStatus}) आणि टीडीएस ${fmt(m.tds, ' पीपीएम')} आहे. पिकांसाठी योग्य पीएच ६.५ ते ७.५ आणि टीडीएस ८०० पीपीएमपेक्षा कमी असावा.`
            ),
            actions: [{ label: L('Open Water Quality', 'जल गुणवत्ता खोलें', 'पाणी गुणवत्ता उघडा'), route: '/dashboard/water' }]
        };
    }

    // 8. LIGHT / LUX / PHOTOPERIOD
    if (/lux|light|sun|glow|प्रकाश|रोशनी|धूप|लक्स|उजेड/.test(q)) {
        const luxNum = m.lux !== null ? Number(m.lux) : null;
        const advice = luxNum !== null && luxNum < 200
            ? L('Ambient light is low — consider turning ON your grow light for vegetative growth.', 'प्रकाश कम है — फसल की वृद्धि के लिए ग्रो लाइट चालू करने पर विचार करें।', 'प्रकाश कमी आहे — पिकाच्या वाढीसाठी ग्रो लाईट सुरू करण्याचा विचार करा.')
            : L('Light intensity is healthy for greenhouse photosynthesis.', 'ग्रीनहाउस प्रकाश संश्लेषण के लिए प्रकाश तीव्रता अच्छी है।', 'हरितगृहातील प्रकाशसंश्लेषणासाठी प्रकाशाची तीव्रता योग्य आहे.');
        return {
            text: L(
                `BH1750 light intensity is ${fmt(m.lux, ' lux')}. ${advice}`,
                `BH1750 प्रकाश तीव्रता ${fmt(m.lux, ' लक्स')} है। ${advice}`,
                `BH1750 प्रकाश तीव्रता ${fmt(m.lux, ' लक्स')} आहे. ${advice}`
            ),
            actions: [
                { label: L('Turn Light ON', 'लाइट चालू करें', 'लाईट सुरू करा'), prompt: 'Turn on grow light' },
                { label: L('Turn Light OFF', 'लाइट बंद करें', 'लाईट बंद करा'), prompt: 'Turn off grow light' }
            ]
        };
    }

    // 9. DISEASE / PEST / SPRAY GUIDANCE
    if (/disease|pest|spray|neem|blight|fung|रोग|कीट|छिड़काव|दवा|फवारणी|कीड|करपा/.test(q)) {
        const humNum = m.hum !== null ? Number(m.hum) : null;
        if (m.rain) {
            return {
                text: L(
                    'Avoid spraying right now — rain is detected and will wash off the treatment. Wait for clear skies and spray after 5 PM.',
                    'अभी बारिश हो रही है, इसलिए छिड़काव न करें वरना दवा धुल जाएगी। मौसम साफ होने पर शाम 5 बजे के बाद छिड़काव करें।',
                    'सध्या पाऊस सुरू असल्याने फवारणी करू नका, औषध धुवून जाईल. पाऊस थांबल्यावर सायंकाळी ५ नंतर फवारणी करा.'
                ),
                actions: [{ label: L('Open Plant AI', 'फसल AI खोलें', 'पीक AI उघडा'), route: '/dashboard/plant' }]
            };
        }
        if (humNum !== null && humNum > 80) {
            return {
                text: L(
                    `Humidity is high at ${humNum.toFixed(0)}%, raising fungal blight risk. Improve ventilation and apply preventive Trichoderma (5 g/L) or 2% Neem oil after 5 PM.`,
                    `आर्द्रता ${humNum.toFixed(0)}% है जिससे फफूंद रोग का खतरा बढ़ता है। वेंटिलेशन बढ़ाएं और शाम 5 बजे के बाद ट्राइकोडर्मा (5 ग्राम/लीटर) या 2% नीम तेल का छिड़काव करें।`,
                    `आर्द्रता ${humNum.toFixed(0)}% असल्याने बुरशीजन्य रोगाचा धोका आहे. हवा खेळती ठेवा आणि सायंकाळी ५ नंतर ट्रायकोडर्मा (५ ग्रॅम/लिटर) किंवा २% निंबोळी तेल फवारा.`
                ),
                actions: [
                    { label: L('Scan Leaf Disease', 'पत्ती रोग स्कैन करें', 'पान रोग स्कॅन करा'), route: '/dashboard/plant' },
                    { label: L('Scan Pests Live', 'लाइव कीट स्कैन', 'थेट कीड स्कॅन'), route: '/dashboard/pest' }
                ]
            };
        }
        return {
            text: L(
                'Conditions are ideal for preventive spraying. Apply 2% Neem oil after 5 PM to protect pollinators, and run a quick live YOLO11 camera scan.',
                'बचाव के लिए छिड़काव का मौसम अनुकूल है। परागण करने वाले कीटों की सुरक्षा के लिए शाम 5 बजे के बाद 2% नीम तेल का छिड़काव करें और YOLO11 कैमरा स्कैन चलाएं।',
                'प्रतिबंधात्मक फवारणीसाठी हवामान अनुकूल आहे. सायंकाळी ५ नंतर २% निंबोळी तेलाची फवारणी करा आणि थेट YOLO11 कॅमेरा स्कॅन तपासा.'
            ),
            actions: [
                { label: L('Plant Health AI', 'फसल स्वास्थ्य AI', 'पीक आरोग्य AI'), route: '/dashboard/plant' },
                { label: L('Pest Detection AI', 'कीट पहचान AI', 'कीड ओळख AI'), route: '/dashboard/pest' }
            ]
        };
    }

    // 10. COMPLETE FARM HEALTH SUMMARY (DEFAULT)
    const score = computeFarmScore(m);
    const rating = score >= 85
        ? L('Optimal', 'उत्तम', 'उत्तम')
        : score >= 70
            ? L('Favorable', 'अनुकूल', 'अनुकूल')
            : score >= 50
                ? L('Moderate', 'मध्यम', 'मध्यम')
                : L('Needs Attention', 'ध्यान आवश्यक', 'लक्ष आवश्यक');

    return {
        text: L(
            `Farm Health Score: ${score}/100 (${rating}). Temperature is ${fmt(m.temp, '°C')}, Humidity ${fmt(m.hum, '%')}, Light ${fmt(m.lux, ' lux')}, Soil Moisture ${fmt(m.soil, '%')}, Water pH ${fmt(m.ph)}, TDS ${fmt(m.tds, ' ppm')}. ${m.gas ? 'CRITICAL: Gas/smoke detected — ventilate immediately!' : 'Air quality is clean.'} ${m.rain ? 'Rain detected — keep irrigation paused.' : 'Greenhouse conditions are stable.'}`,
            `खेत स्वास्थ्य स्कोर: 100 में से ${score} (${rating})। तापमान ${fmt(m.temp, '°C')}, आर्द्रता ${fmt(m.hum, '%')}, प्रकाश ${fmt(m.lux, ' लक्स')}, मिट्टी की नमी ${fmt(m.soil, '%')}, पीएच ${fmt(m.ph)}, टीडीएस ${fmt(m.tds, ' पीपीएम')} है। ${m.gas ? 'चेतावनी: गैस/धुआँ मिला है, तुरंत वेंटिलेशन चलाएं!' : 'वायु गुणवत्ता स्वच्छ है।'} ${m.rain ? 'बारिश हो रही है, सिंचाई बंद रखें।' : 'ग्रीनहाउस स्थिति स्थिर है।'}`,
            `शेत आरोग्य गुणांक: १०० पैकी ${score} (${rating}). तापमान ${fmt(m.temp, '°C')}, आर्द्रता ${fmt(m.hum, '%')}, प्रकाश ${fmt(m.lux, ' लक्स')}, मातीतील ओलावा ${fmt(m.soil, '%')}, पीएच ${fmt(m.ph)}, टीडीएस ${fmt(m.tds, ' पीपीएम')} आहे. ${m.gas ? 'तातडीचा इशारा: गॅस/धूर आढळला, त्वरित हवा खेळती करा!' : 'हवा स्वच्छ आहे.'} ${m.rain ? 'पाऊस सुरू आहे, सिंचन बंद ठेवा.' : 'हरितगृह स्थिती स्थिर आहे.'}`
        ),
        actions: [
            { label: L('Mandi Rates', 'मंडी भाव', 'बाजारभाव'), prompt: 'Today’s tomato & onion rates' },
            { label: L('Turn Light ON', 'लाइट चालू करें', 'लाईट सुरू करा'), prompt: 'Turn on grow light' },
            { label: L('Pest AI', 'कीट AI', 'कीड AI'), route: '/dashboard/pest' }
        ]
    };
}

const AskIotrexVoice = () => {
    const { language, setLanguage } = useLanguage();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [listening, setListening] = useState(false);
    const [speaking, setSpeaking] = useState(false);
    const [autoSpeak, setAutoSpeak] = useState(true);
    const [interimText, setInterimText] = useState('');
    const [inputText, setInputText] = useState('');
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(false);
    const [liveMetrics, setLiveMetrics] = useState(null);
    const recognitionRef = useRef(null);
    const messagesEndRef = useRef(null);
    const marketCacheRef = useRef(null);

    const refreshLiveTelemetry = useCallback(async () => {
        try {
            const sensor = await fetchLatestSensorData();
            if (sensor) {
                localStorage.setItem('iotrex_offline_last_sensor', JSON.stringify({ data: sensor, savedAt: new Date().getTime() }));
                setLiveMetrics(extractSensorMetrics(sensor));
                return sensor;
            }
        } catch (_e) {
            try {
                const cached = JSON.parse(localStorage.getItem('iotrex_offline_last_sensor') || 'null');
                if (cached?.data) {
                    setLiveMetrics(extractSensorMetrics(cached.data));
                    return cached.data;
                }
            } catch (_e2) { }
        }
        return null;
    }, []);

    useEffect(() => {
        if (!open) return;
        Promise.resolve().then(refreshLiveTelemetry);
        const id = setInterval(refreshLiveTelemetry, 8000);
        return () => clearInterval(id);
    }, [open, refreshLiveTelemetry]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, loading, interimText]);

    useEffect(() => {
        return () => {
            if (recognitionRef.current) {
                try { recognitionRef.current.stop(); } catch (_e) { }
            }
            stopSpeech();
        };
    }, []);

    const speakText = useCallback((text, langCode) => {
        const langTag = langCode === 'hi' ? 'hi-IN' : langCode === 'mr' ? 'mr-IN' : 'en-IN';
        setSpeaking(true);
        speakAdvisory(text, langTag, () => setSpeaking(false), 'ask-iotrex-voice');
    }, []);

    const handleAsk = async (questionText) => {
        const q = String(questionText || inputText).trim();
        if (!q) return;

        setInputText('');
        setInterimText('');
        setMessages(prev => [...prev, { role: 'user', text: q }]);
        setLoading(true);

        const sensor = await refreshLiveTelemetry();
        let marketData = marketCacheRef.current;
        if (!marketData && /rate|price|mandi|market|tomato|onion|potato|wheat|chilli|urea|dap|भाव|दर|मंडी|बाजार|टमाटर|प्याज|कांदा|टोमॅटो/i.test(q)) {
            try {
                const res = await fetch('/api/govt/market-rates');
                if (res.ok) {
                    marketData = await res.json();
                    marketCacheRef.current = marketData;
                }
            } catch (_mErr) { }
        }

        const reply = await buildInteractiveAnswer(q, sensor, language, marketData);
        setMessages(prev => [...prev, { role: 'assistant', text: reply.text, actions: reply.actions || [] }]);
        setLoading(false);

        if (reply.navigateTo) {
            navigate(reply.navigateTo);
        }
        if (autoSpeak) {
            speakText(reply.text, language);
        }
    };

    const toggleMic = () => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            const msg = language === 'hi'
                ? 'इस ब्राउज़र में माइक समर्थित नहीं है। कृपया नीचे अपना प्रश्न लिखें।'
                : language === 'mr'
                    ? 'या ब्राउझरमध्ये माईक उपलब्ध नाही. कृपया खाली तुमचा प्रश्न टाइप करा.'
                    : 'Voice mic is not supported in this browser. Please type your question below.';
            setMessages(prev => [...prev, { role: 'assistant', text: msg }]);
            return;
        }

        if (listening && recognitionRef.current) {
            recognitionRef.current.stop();
            setListening(false);
            setInterimText('');
            return;
        }

        stopSpeech();
        setSpeaking(false);
        const rec = new SpeechRecognition();
        rec.lang = language === 'hi' ? 'hi-IN' : language === 'mr' ? 'mr-IN' : 'en-IN';
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        rec.onstart = () => setListening(true);
        rec.onend = () => {
            setListening(false);
            setInterimText('');
        };
        rec.onerror = () => {
            setListening(false);
            setInterimText('');
        };
        rec.onresult = (event) => {
            let finalTranscript = '';
            let liveInterim = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const piece = event.results[i][0]?.transcript || '';
                if (event.results[i].isFinal) finalTranscript += piece;
                else liveInterim += piece;
            }
            setInterimText(liveInterim);
            if (finalTranscript.trim()) {
                handleAsk(finalTranscript.trim());
            }
        };

        recognitionRef.current = rec;
        try {
            rec.start();
        } catch (_err) {
            setListening(false);
            setInterimText('');
        }
    };

    const title = language === 'hi' ? 'IOTREX AI सहायक' : language === 'mr' ? 'IOTREX AI सहाय्यक' : 'IOTREX AI Copilot';
    const placeholder = language === 'hi' ? 'बोलें या कमांड लिखें (जैसे: ग्रो लाइट चालू करें)...' : language === 'mr' ? 'बोला किंवा कमांड लिहा (उदा. ग्रो लाईट सुरू करा)...' : 'Ask or command (e.g. "Turn on grow light")...';
    const prompts = QUICK_PROMPTS[language] || QUICK_PROMPTS.en;
    const farmScore = liveMetrics ? computeFarmScore(liveMetrics) : null;

    return (
        <div className="ask-iotrex-root" data-no-translate="true">
            {open && (
                <div className="ask-iotrex-panel" role="dialog" aria-label={title}>
                    {/* Header */}
                    <div className="ask-iotrex-header">
                        <div className="ask-header-brand">
                            <span className={`ask-status-dot ${listening ? 'is-listening' : speaking ? 'is-speaking' : ''}`} />
                            <div>
                                <strong>{title}</strong>
                                <span className="ask-iotrex-sub">
                                    {listening
                                        ? (language === 'hi' ? 'सुन रही हूँ...' : language === 'mr' ? 'ऐकत आहे...' : 'Listening live...')
                                        : speaking
                                            ? (language === 'hi' ? 'न्यूरल आवाज़ बोल रही है...' : language === 'mr' ? 'न्यूरल आवाज बोलत आहे...' : 'Speaking response...')
                                            : (language === 'hi' ? 'लाइव सेंसर • रिले कंट्रोल • मंडी भाव' : language === 'mr' ? 'थेट सेन्सर • रिले कंट्रोल • बाजारभाव' : 'Live Sensors • Relay Control • Mandi AI')}
                                </span>
                            </div>
                        </div>

                        <div className="ask-header-controls">
                            <div className="ask-lang-mini">
                                {['en', 'hi', 'mr'].map(code => (
                                    <button
                                        key={code}
                                        type="button"
                                        className={language === code ? 'active' : ''}
                                        onClick={() => setLanguage(code)}
                                    >
                                        {code === 'en' ? 'EN' : code === 'hi' ? 'हि' : 'म'}
                                    </button>
                                ))}
                            </div>
                            <button
                                type="button"
                                className={`ask-icon-btn ${autoSpeak ? 'is-on' : ''}`}
                                onClick={() => {
                                    if (autoSpeak) { stopSpeech(); setSpeaking(false); }
                                    setAutoSpeak(prev => !prev);
                                }}
                                title={autoSpeak ? 'Mute auto voice' : 'Enable auto voice'}
                            >
                                {autoSpeak ? 'VOL' : 'MUTE'}
                            </button>
                            {messages.length > 0 && (
                                <button
                                    type="button"
                                    className="ask-icon-btn"
                                    onClick={() => { stopSpeech(); setSpeaking(false); setMessages([]); }}
                                    title="Clear chat"
                                >
                                    CLR
                                </button>
                            )}
                            <button
                                type="button"
                                className="ask-close-btn"
                                onClick={() => { stopSpeech(); setSpeaking(false); setOpen(false); }}
                                aria-label="Close"
                            >
                                ✕
                            </button>
                        </div>
                    </div>

                    {/* Live Sensor Vitals Strip */}
                    {liveMetrics && (
                        <div className="ask-vitals-strip">
                            <span className="ask-vital-pill">
                                <b>{farmScore}/100</b> {language === 'hi' ? 'स्कोर' : language === 'mr' ? 'गुण' : 'Score'}
                            </span>
                            <span className="ask-vital-pill">
                                {liveMetrics.temp !== null ? `${Number(liveMetrics.temp).toFixed(1)}°C` : '--'}
                            </span>
                            <span className="ask-vital-pill">
                                {liveMetrics.hum !== null ? `${Number(liveMetrics.hum).toFixed(0)}% RH` : '--'}
                            </span>
                            <span className="ask-vital-pill">
                                {liveMetrics.soil !== null ? `Soil ${Number(liveMetrics.soil).toFixed(0)}%` : '--'}
                            </span>
                            <span className="ask-vital-pill">
                                {liveMetrics.ph !== null ? `pH ${Number(liveMetrics.ph).toFixed(1)}` : '--'}
                            </span>
                        </div>
                    )}

                    {/* Quick Smart Prompts */}
                    <div className="ask-iotrex-chips">
                        {prompts.map((p, i) => (
                            <button key={i} type="button" className="ask-chip" onClick={() => handleAsk(p)}>
                                {p}
                            </button>
                        ))}
                    </div>

                    {/* Conversation Feed */}
                    <div className="ask-iotrex-messages">
                        {messages.length === 0 && (
                            <div className="ask-empty">
                                <strong>{language === 'hi' ? 'नमस्ते! मैं IOTREX AI हूँ।' : language === 'mr' ? 'नमस्कार! मी IOTREX AI आहे.' : 'Hello! I am your IOTREX AI Copilot.'}</strong>
                                <p>
                                    {language === 'hi'
                                        ? 'मुझसे लाइव सेंसर पूछें, ग्रो लाइट/पंप चालू-बंद करवाएं, मंडी भाव जानें या किसी भी डैशबोर्ड पर जाएं।'
                                        : language === 'mr'
                                            ? 'मला थेट सेन्सर विचारा, ग्रो लाईट/पंप सुरू-बंद करा, बाजारभाव पहा किंवा कोणत्याही डॅशबोर्डवर जा.'
                                            : 'Ask about live sensors, control Grow Light or Water Pump by voice, check Govt Mandi rates, or navigate dashboards.'}
                                </p>
                            </div>
                        )}
                        {messages.map((m, idx) => (
                            <div key={idx} className={`ask-msg ask-msg-${m.role}`}>
                                <div className="ask-msg-text">{m.text}</div>
                                {m.role === 'assistant' && (
                                    <div className="ask-msg-footer">
                                        <div className="ask-msg-actions">
                                            {(m.actions || []).map((act, aIdx) => (
                                                <button
                                                    key={aIdx}
                                                    type="button"
                                                    className="ask-inline-action"
                                                    onClick={() => {
                                                        if (act.route) navigate(act.route);
                                                        else if (act.prompt) handleAsk(act.prompt);
                                                    }}
                                                >
                                                    {act.label}
                                                </button>
                                            ))}
                                        </div>
                                        <button
                                            type="button"
                                            className="ask-replay-btn"
                                            onClick={() => speakText(m.text, language)}
                                            title="Replay voice"
                                        >
                                            SPEAK
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                        {interimText && (
                            <div className="ask-msg ask-msg-interim">
                                {interimText}...
                            </div>
                        )}
                        {loading && (
                            <div className="ask-msg ask-msg-assistant ask-typing">
                                <span className="ask-dot" /><span className="ask-dot" /><span className="ask-dot" />
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Speaking / Listening Wave Bar */}
                    {(listening || speaking) && (
                        <div className={`ask-wave-bar ${listening ? 'is-listening' : 'is-speaking'}`}>
                            <div className="ask-wave-bars">
                                <span /><span /><span /><span /><span />
                            </div>
                            <span className="ask-wave-label">
                                {listening
                                    ? (language === 'hi' ? 'माइक सक्रिय — बोलिए...' : language === 'mr' ? 'माईक सुरू — बोला...' : 'Listening — speak now...')
                                    : (language === 'hi' ? 'IOTREX बोल रही है' : language === 'mr' ? 'IOTREX बोलत आहे' : 'IOTREX is speaking')}
                            </span>
                            {speaking && (
                                <button
                                    type="button"
                                    className="ask-stop-voice-btn"
                                    onClick={() => { stopSpeech(); setSpeaking(false); }}
                                >
                                    STOP
                                </button>
                            )}
                        </div>
                    )}

                    {/* Input Row */}
                    <form
                        className="ask-iotrex-input-row"
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleAsk(inputText);
                        }}
                    >
                        <button
                            type="button"
                            className={`ask-mic-btn ${listening ? 'is-listening' : ''}`}
                            onClick={toggleMic}
                            title="Voice input"
                        >
                            <svg viewBox="0 0 24 24" className="ask-svg-icon" aria-hidden="true">
                                <path fill="currentColor" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a1 1 0 1 0-2 0 3 3 0 0 1-6 0 1 1 0 1 0-2 0 5 5 0 0 0 4 4.9V19H8a1 1 0 1 0 0 2h8a1 1 0 1 0 0-2h-3v-3.1A5 5 0 0 0 17 11Z" />
                            </svg>
                        </button>
                        <input
                            type="text"
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            placeholder={placeholder}
                        />
                        <button type="submit" className="ask-send-btn" title="Send">
                            <svg viewBox="0 0 24 24" className="ask-svg-icon" aria-hidden="true">
                                <path fill="currentColor" d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                            </svg>
                        </button>
                    </form>
                </div>
            )}

            <button
                type="button"
                className={`ask-iotrex-fab ${open ? 'is-open' : ''}`}
                onClick={() => setOpen(prev => !prev)}
                title={title}
            >
                <svg viewBox="0 0 24 24" className="ask-fab-icon" aria-hidden="true">
                    <path fill="currentColor" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a1 1 0 1 0-2 0 3 3 0 0 1-6 0 1 1 0 1 0-2 0 5 5 0 0 0 4 4.9V19H8a1 1 0 1 0 0 2h8a1 1 0 1 0 0-2h-3v-3.1A5 5 0 0 0 17 11Z" />
                </svg>
                <span>{language === 'hi' ? 'IOTREX AI' : language === 'mr' ? 'IOTREX AI' : 'Ask IOTREX AI'}</span>
            </button>
        </div>
    );
};

export default AskIotrexVoice;
