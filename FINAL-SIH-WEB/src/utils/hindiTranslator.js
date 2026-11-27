import { translateTextToMarathi } from './marathiTranslator';

// Comprehensive English -> Hindi translation engine for EnviroX / IOTrex
// Covers all dashboard headings, Overview cards, statuses, units, recommendations, events, and Devanagari numerals.

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

export function toDevanagariDigits(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[0-9]/g, (d) => DEVANAGARI_DIGITS[Number(d)]);
}

// Ordered longest-first at runtime so multi-word phrases always match before single words
const PHRASE_MAP = [
    // Section Headings & Navigation
    ['AIR & POLLUTION MONITORING', 'वायु एवं प्रदूषण निगरानी'],
    ['WATER QUALITY MONITORING', 'जल गुणवत्ता निगरानी'],
    ['PLANT HEALTH & GROWTH MONITORING', 'पौधा स्वास्थ्य एवं वृद्धि निगरानी'],
    ['PEST MONITORING', 'कीट निगरानी'],
    ['D. AIR INTELLIGENCE & RECOMMENDATIONS', 'वायु बुद्धिमत्ता एवं सुझाव'],
    ['D. WATER INTELLIGENCE & RECOMMENDATIONS', 'जल बुद्धिमत्ता एवं सुझाव'],
    ['AIR QUALITY ALERTS & SYSTEM EVENTS', 'वायु गुणवत्ता अलर्ट एवं सिस्टम घटनाएं'],
    ['WATER QUALITY ALERTS & SYSTEM EVENTS', 'जल गुणवत्ता अलर्ट एवं सिस्टम घटनाएं'],
    ['PLANT HEALTH ALERTS & SYSTEM EVENTS', 'पौधा स्वास्थ्य अलर्ट एवं सिस्टम घटनाएं'],
    ['PEST DETECTION ALERTS & SYSTEM EVENTS', 'कीट पहचान अलर्ट एवं सिस्टम घटनाएं'],
    ['PLANT INTELLIGENCE & RECOMMENDATIONS', 'पौधा बुद्धिमत्ता एवं सुझाव'],
    ['PEST INTELLIGENCE & RECOMMENDATIONS', 'कीट बुद्धिमत्ता एवं सुझाव'],
    ['CROP AI DETECTION', 'फसल एआई पहचान'],
    ['PEST AI DETECTION', 'कीट एआई पहचान'],
    ['AI DIAGNOSTICS', 'एआई निदान'],
    ['MANUAL VERIFICATION', 'मैनुअल सत्यापन'],
    ['LIVE CANOPY', 'लाइव कैनोपी कैमरा'],
    ['DOWNLOAD REPORTS', 'रिपोर्ट डाउनलोड करें'],
    ['Download Reports', 'रिपोर्ट डाउनलोड करें'],
    ['OVERVIEW', 'अवलोकन'],
    ['GRAPHS', 'ग्राफ'],

    // Air Overview Cards
    ['ENVIRONMENT STATUS', 'पर्यावरण स्थिति'],
    ['GAS / SMOKE', 'गैस / धुआँ'],
    ['GAS/SMOKE', 'गैस / धुआँ'],
    ['GROW LIGHT', 'ग्रो लाइट'],
    ['HEAT INDEX', 'हीट इंडेक्स'],
    ['RAIN SENSOR', 'वर्षा सेंसर'],
    ['DROUGHT & ET₀ LOSS', 'सूखा एवं वाष्पोत्सर्जन (ET₀) हानि'],
    ['DROUGHT & ET0 LOSS', 'सूखा एवं वाष्पोत्सर्जन (ET0) हानि'],
    ['LIGHT INTENSITY', 'प्रकाश तीव्रता'],
    ['CURRENT TEMPERATURE', 'वर्तमान तापमान'],
    ['AVERAGE TEMPERATURE', 'औसत तापमान'],
    ['MIN TEMPERATURE', 'न्यूनतम तापमान'],
    ['MAX TEMPERATURE', 'अधिकतम तापमान'],
    ['CURRENT HUMIDITY', 'वर्तमान आर्द्रता'],
    ['AVERAGE HUMIDITY', 'औसत आर्द्रता'],
    ['MIN HUMIDITY', 'न्यूनतम आर्द्रता'],
    ['MAX HUMIDITY', 'अधिकतम आर्द्रता'],

    // Water Overview Cards
    ['WATER SYSTEM STATUS', 'जल प्रणाली स्थिति'],
    ['WATER QUALITY SCORE', 'जल गुणवत्ता स्कोर'],
    ['PH LEVEL', 'पीएच स्तर'],
    ['CURRENT PH', 'वर्तमान पीएच'],
    ['AVERAGE PH', 'औसत पीएच'],
    ['MIN PH', 'न्यूनतम पीएच'],
    ['MAX PH', 'अधिकतम पीएच'],
    ['TOTAL DISSOLVED SOLIDS', 'कुल घुलित ठोस (TDS)'],
    ['TDS LEVEL', 'टीडीएस स्तर'],
    ['TURBIDITY', 'गंदलापन (टर्बिडिटी)'],
    ['PUMP STATUS', 'पंप स्थिति'],
    ['WATER PUMP', 'पानी का पंप'],

    // Plant & Pest Overview Cards
    ['CROP HEALTH', 'फसल स्वास्थ्य'],
    ['TYPE OF PLANT', 'पौधे का प्रकार'],
    ['PLANT HEALTH SCORE', 'पौधा स्वास्थ्य स्कोर'],
    ['DISEASE RISK', 'रोग का जोखिम'],
    ['CURRENT SOIL MOISTURE', 'वर्तमान मिट्टी की नमी'],
    ['AVERAGE SOIL MOISTURE', 'औसत मिट्टी की नमी'],
    ['MIN SOIL MOISTURE', 'न्यूनतम मिट्टी की नमी'],
    ['MAX SOIL MOISTURE', 'अधिकतम मिट्टी की नमी'],
    ['SOIL MOISTURE', 'मिट्टी की नमी'],
    ['PEST DETECTED', 'पाया गया कीट'],
    ['PEST COUNT', 'कीटों की संख्या'],
    ['AI CONFIDENCE', 'एआई विश्वसनीयता'],
    ['LAST UPDATED', 'अंतिम अपडेट'],
    ['SEVERITY', 'गंभीरता'],
    ['OVERALL SCORE:', 'कुल स्कोर:'],
    ['OVERALL SCORE', 'कुल स्कोर'],

    // Subtitles & Descriptions
    ['Automated climate control observations & actions', 'स्वचालित जलवायु नियंत्रण अवलोकन और सुझाव'],
    ['Atmospheric telemetry logs and threshold observations', 'वायुमंडलीय टेलीमेट्री लॉग और सीमा अवलोकन'],
    ['Automated agronomic observations & actions', 'स्वचालित कृषि अवलोकन और सुझाव'],
    ['Telemetry logs and threshold observations', 'टेलीमेट्री लॉग और सीमा अवलोकन'],
    ['Real-time water quality, nutrient concentration & telemetry', 'वास्तविक समय जल गुणवत्ता, पोषक तत्व सांद्रता एवं टेलीमेट्री'],
    ['Sensors are streaming nominal telemetry within agronomic targets.', 'सेंसर कृषि लक्ष्यों के भीतर सामान्य डेटा भेज रहे हैं।'],
    ['Water quality & irrigation parameters are streaming within agronomic safety bounds.', 'जल गुणवत्ता और सिंचाई पैरामीटर सुरक्षित कृषि सीमा के भीतर हैं।'],
    ['Click or Drag Specimen Photo Here', 'पौधे की फोटो यहाँ क्लिक करें या खींचें'],
    ['Supports JPG, PNG, WEBP (Max 15MB)', 'JPG, PNG, WEBP समर्थित (अधिकतम 15MB)'],
    ['READY FOR VERIFICATION', 'सत्यापन के लिए तैयार'],
    ['Awaiting Telemetry', 'टेलीमेट्री की प्रतीक्षा'],
    ['Awaiting Input', 'इनपुट की प्रतीक्षा'],
    ['Waiting for camera...', 'कैमरे की प्रतीक्षा है...'],
    ['Waiting for Pi Camera...', 'पाई कैमरे की प्रतीक्षा है...'],
    ['Retry Stream', 'स्ट्रीम पुनः प्रयास करें'],
    ['Change Image', 'फोटो बदलें'],

    // Recommendations & Dynamic Events
    ['Ambient temperature and humidity are within optimal growing thresholds.', 'परिवेश का तापमान और आर्द्रता फसल वृद्धि के लिए सर्वोत्तम सीमा में हैं।'],
    ['Air quality is clean with zero combustible gas or smoke detected.', 'वायु गुणवत्ता स्वच्छ है और कोई गैस या धुआँ नहीं पाया गया।'],
    ['No rainfall detected. Greenhouse roof ventilation can operate normally.', 'कोई वर्षा नहीं हुई। ग्रीनहाउस वेंटिलेशन सामान्य रूप से चल सकता है।'],
    ['Check and correct the water solution pH to maintain nutrient availability.', 'पोषक तत्वों की उपलब्धता बनाए रखने के लिए पानी का पीएच जाँचें और सुधारें।'],
    ['Water pH is currently within the configured safe operating range for crops.', 'पानी का पीएच वर्तमान में फसलों के लिए सुरक्षित सीमा के भीतर है।'],
    ['TDS mineral concentration is suitable for healthy vegetative growth.', 'टीडीएस खनिज सांद्रता स्वस्थ पौधों की वृद्धि के लिए उपयुक्त है।'],
    ['Review nutrient concentration and reservoir dilution condition.', 'पोषक तत्व सांद्रता और जलाशय के पानी की जांच करें।'],
    ['Inspect the water intake and filtration system for suspended particles.', 'जल फिल्टर प्रणाली की जांच करें।'],
    ['WATER PH OUTSIDE SAFE RANGE', 'पानी का पीएच सुरक्षित सीमा से बाहर'],
    ['WATER PUMP IS CURRENTLY RUNNING', 'पानी का पंप अभी चल रहा है'],
    ['NODE 2 TELEMETRY STREAMING', 'नोड 2 टेलीमेट्री लाइव है'],
    ['NODE 1 TELEMETRY STREAMING', 'नोड 1 टेलीमेट्री लाइव है'],
    ['DISPLAYING PREVIOUS DATABASE TELEMETRY', 'पिछला डेटाबेस टेलीमेट्री दिखाया जा रहा है'],
    ['DATABASE HISTORICAL SYNC ACTIVE', 'डेटाबेस सिंक सक्रिय है'],
    ['Maintain routine crop monitoring and standard IPM schedule.', 'नियमित फसल निगरानी और मानक कीट प्रबंधन जारी रखें।'],
    ['No Pathological Lesions or Active Pests Detected', 'कोई रोग या सक्रिय कीट नहीं पाया गया'],

    // Chart Titles, Axis Labels & Legend Labels (All 4 Dashboards)
    ['Temperature Profile (DHT22 - °C)', 'तापमान प्रोफ़ाइल (DHT22 - °C)'],
    ['Humidity Profile (DHT22 - %)', 'आर्द्रता प्रोफ़ाइल (DHT22 - %)'],
    ['Light Intensity Profile (BH1750 - Lux)', 'प्रकाश तीव्रता प्रोफ़ाइल (BH1750 - लक्स)'],
    ['Climate Dynamics (Temperature vs Humidity)', 'जलवायु गतिशीलता (तापमान बनाम आर्द्रता)'],
    ['Heat Index Trend (°C)', 'हीट इंडेक्स प्रवृत्ति (°C)'],
    ['Dew Point Trend (°C)', 'ओस बिंदु प्रवृत्ति (°C)'],
    ['Vapor Pressure Deficit (VPD - kPa)', 'वाष्प दबाव घाटा (VPD - kPa)'],
    ['pH Level Trend (Optimal: 6.5 - 7.5)', 'पीएच स्तर प्रवृत्ति (सर्वोत्तम: 6.5 - 7.5)'],
    ['Total Dissolved Solids (TDS)', 'कुल घुलित ठोस (TDS)'],
    ['Water Turbidity Trend (NTU)', 'जल गंदलापन प्रवृत्ति (NTU)'],
    ['Composite Water Quality Score', 'समग्र जल गुणवत्ता स्कोर'],
    ['Soil Moisture Trend (%)', 'मिट्टी की नमी प्रवृत्ति (%)'],
    ['Plant Health Score Trend', 'पौधा स्वास्थ्य स्कोर प्रवृत्ति'],
    ['Crop Health Detection', 'फसल स्वास्थ्य पहचान'],
    ['Update Frequency', 'अपडेट आवृत्ति'],
    ['Updates Logged', 'दर्ज अपडेट'],
    ['Pest Detection Trend', 'कीट पहचान प्रवृत्ति'],
    ['Pest Type Distribution', 'कीट प्रकार वितरण'],
    ['Pest Severity Breakdown', 'कीट गंभीरता विवरण'],
    ['Pest Detections by Location', 'स्थान के अनुसार कीट पहचान'],
    ['Pest Activity by Time', 'समय के अनुसार कीट गतिविधि'],
    ['Detected Pests', 'पाए गए कीट'],
    ['Detection count', 'पहचान संख्या'],
    ['Time / Date', 'समय / दिनांक'],
    ['Temperature (°C)', 'तापमान (°C)'],
    ['Humidity (%)', 'आर्द्रता (%)'],
    ['Light (Lux)', 'प्रकाश (लक्स)'],
    ['Heat Index (°C)', 'हीट इंडेक्स (°C)'],
    ['Dew Point (°C)', 'ओस बिंदु (°C)'],
    ['VPD (kPa)', 'वीपीडी (kPa)'],
    ['pH Level', 'पीएच स्तर'],
    ['TDS (ppm)', 'टीडीएस (ppm)'],
    ['Turbidity (NTU)', 'गंदलापन (NTU)'],
    ['Soil Moisture (%)', 'मिट्टी की नमी (%)'],
    ['Health Score', 'स्वास्थ्य स्कोर'],
    ['At Risk', 'जोखिम में'],
    ['Infected', 'संक्रमित'],
    ['Updates', 'अपडेट'],
    ['Score', 'स्कोर'],
    ['Time', 'समय'],

    // Additional Recommendations across Air, Water, Plant & Pest
    ['Greenhouse temperature and humidity balance is within target vegetative thresholds.', 'ग्रीनहाउस तापमान और आर्द्रता का संतुलन लक्ष्य सीमा के भीतर है।'],
    ['Hydroponic and drip reservoir parameters are within optimal nutrient delivery bounds.', 'हाइड्रोपोनिक और ड्रिप जलाशय पैरामीटर सर्वोत्तम पोषक तत्व सीमा के भीतर हैं।'],
    ['Maintain weekly filter backwash to prevent emitter scaling and biofouling.', 'फिल्टर को साप्ताहिक रूप से साफ करें ताकि रुकावट न हो।'],
    ['TDS levels demonstrate consistent mineral replenishment without salt buildup.', 'टीडीएस स्तर बिना नमक जमाव के संतुलित खनिज आपूर्ति दर्शाते हैं।'],
    ['Maintain current automated soil moisture threshold (target 65-70%).', 'वर्तमान स्वचालित मिट्टी नमी सीमा (लक्ष्य 65-70%) बनाए रखें।'],
    ['Canopy leaf pigmentation indicates optimal chlorophyll synthesis.', 'पत्तियों का रंग सर्वोत्तम क्लोरोफिल निर्माण दर्शाता है।'],
    ['Continue routine bio-fertilizer Jeevamrut application during next fertigation cycle.', 'अगले चक्र में नियमित जैव-उर्वरक जीवामृत का उपयोग जारी रखें।'],
    ['Deploy targeted biological control agents (Neem extract 2% spray) in affected sectors.', 'प्रभावित क्षेत्रों में नीम अर्क 2% स्प्रे का छिड़काव करें।'],
    ['Maintain sticky yellow insect traps around greenhouse perimeter vents.', 'ग्रीनहाउस के चारों ओर पीले चिपचिपे कीट जाल लगाए रखें।'],
    ['Monitor beneficial predators (Ladybird beetles, Encarsia formosa) in adjacent crop bays.', 'फसल क्षेत्रों में लाभकारी कीटों (लेडीबर्ड बीटल) की निगरानी करें।'],
    ['Canopy light intensity is currently low. Grow lights can supplement photosynthesis.', 'कैनोपी प्रकाश तीव्रता कम है। प्रकाश संश्लेषण के लिए ग्रो लाइट चालू की जा सकती है।'],
    ['Lighting conditions are adequate for healthy vegetative growth.', 'स्वस्थ पौधों की वृद्धि के लिए प्रकाश की स्थिति पर्याप्त है।'],
    ['High temperature detected. Increase ventilation and misting frequency.', 'उच्च तापमान पाया गया। वेंटिलेशन और छिड़काव बढ़ाएं।'],
    ['High humidity detected. Ensure proper airflow to prevent fungal growth.', 'उच्च आर्द्रता पाई गई। फफूंद रोकने के लिए हवा का प्रवाह सुनिश्चित करें।'],
    ['Check Node 1 network/power connection.', 'नोड 1 नेटवर्क/पावर कनेक्शन की जांच करें।'],
    ['Check Node 2 network/power connection.', 'नोड 2 नेटवर्क/पावर कनेक्शन की जांच करें।'],

    // Speech-friendly & additional status/unit words
    ['N/A', 'उपलब्ध नहीं'],
    ['out of 100', '100 में से'],
    ['degrees Celsius', 'डिग्री सेल्सियस'],
    ['millimeters per day', 'मिलीमीटर प्रति दिन'],
    ['percent', 'प्रतिशत'],
    ['not available', 'उपलब्ध नहीं'],
    ['Manual scan at', 'मैनुअल स्कैन समय'],
    ['Live Pi AI at', 'लाइव एआई समय'],
    ['Awaiting Pi AI Telemetry', 'एआई डेटा की प्रतीक्षा है'],
    ['No Pest Detected', 'कोई कीट नहीं पाया गया'],
    ['Pest Detected', 'कीट पाया गया'],
    ['Optimal', 'सर्वोत्तम'],
    ['Favorable', 'अनुकूल'],
    ['Moderate', 'मध्यम'],
    ['Critical', 'गंभीर'],
    ['ppm', 'पीपीएम'],
    ['NTU', 'एनटीयू'],
    ['lux', 'लक्स'],
    ['pH', 'पीएच'],

    // Status Badges, Units & Controls
    ['NO RAIN', 'कोई वर्षा नहीं'],
    ['RAIN DETECTED', 'वर्षा का पता चला'],
    ['GAS DETECTED', 'गैस का पता चला'],
    ['VERY CLEAR', 'बहुत साफ'],
    ['SLIGHTLY TURBID', 'हल्का गंदला'],
    ['VERY TURBID', 'बहुत गंदला'],
    ['TURBID', 'गंदला'],
    ['CLEAR', 'साफ'],
    ['ALKALINE', 'क्षारीय'],
    ['ACIDIC', 'अम्लीय'],
    ['NEUTRAL', 'उदासीन'],
    ['OPTIMAL', 'सर्वोत्तम'],
    ['FAVORABLE', 'अनुकूल'],
    ['MODERATE', 'मध्यम'],
    ['CRITICAL', 'गंभीर'],
    ['NORMAL', 'सामान्य'],
    ['WARNING', 'चेतावनी'],
    ['DANGER', 'खतरा'],
    ['HEALTHY', 'स्वस्थ'],
    ['Healthy Canopy', 'स्वस्थ कैनोपी'],
    ['Healthy', 'स्वस्थ'],
    ['DRY', 'सूखा'],
    ['WET', 'गीला'],
    ['MOIST', 'नम'],
    ['COLD', 'ठंडा'],
    ['VERY HOT', 'बहुत गर्म'],
    ['ONLINE', 'ऑनलाइन'],
    ['OFFLINE', 'ऑफ़लाइन'],
    ['CONNECTED', 'कनेक्टेड'],
    ['DISCONNECTED', 'डिस्कनेक्टेड'],
    ['ACTIVE', 'सक्रिय'],
    ['MANUAL', 'मैनुअल'],
    ['AUTO', 'ऑटो'],
    ['DAILY', 'दैनिक'],
    ['WEEKLY', 'साप्ताहिक'],
    ['MONTHLY', 'मासिक'],
    ['Daily', 'दैनिक'],
    ['Weekly', 'साप्ताहिक'],
    ['Monthly', 'मासिक'],
    ['Celsius', 'सेल्सियस'],
    ['Percentage', 'प्रतिशत'],
    ['Feels Like', 'महसूस तापमान'],
    ['Read All', 'सभी सुनें'],
    ['Listen', 'सुनें'],
    ['Speak Overview', 'अवलोकन सुनें'],
    ['Speak Events', 'घटनाएं सुनें'],
    ['Speak Alert', 'अलर्ट सुनें'],
    ['LOW', 'कम'],
    ['MEDIUM', 'मध्यम'],
    ['HIGH', 'उच्च'],
    ['NONE', 'कोई नहीं'],
    ['NULL', 'शून्य (NULL)'],
    ['LIGHT', 'प्रकाश'],
    ['OFF', 'बंद'],
    ['ON', 'चालू'],
];

// Sort once by English phrase length descending for accurate matching
const SORTED_PHRASES = [...PHRASE_MAP].sort((a, b) => b[0].length - a[0].length);

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Precompile regexes with smart boundaries
const COMPILED_RULES = SORTED_PHRASES.map(([en, hi]) => {
    const escaped = escapeRegex(en);
    const needsWordBoundary = /^[a-zA-Z0-9]+$/.test(en);
    const pattern = needsWordBoundary ? new RegExp(`\\b${escaped}\\b`, 'gi') : new RegExp(escaped, 'gi');
    return [pattern, hi];
});

export function translateTextToHindi(input, convertDigits = true) {
    if (!input || typeof input !== 'string') return input;
    let result = input;
    for (const [regex, hi] of COMPILED_RULES) {
        if (regex.test(result)) {
            regex.lastIndex = 0;
            result = result.replace(regex, hi);
        }
    }
    if (convertDigits) {
        result = toDevanagariDigits(result);
    }
    return result;
}

export function prepareHindiSpeechText(input) {
    if (!input || typeof input !== 'string') return '';
    let spoken = translateTextToHindi(input, false);
    spoken = spoken
        .replace(/(\d+)\s*\/\s*100/g, '100 में से $1')
        .replace(/°C/g, ' डिग्री सेल्सियस')
        .replace(/%/g, ' प्रतिशत')
        .replace(/ET₀|ET0/gi, 'वाष्पोत्सर्जन')
        .replace(/\bNULL\b|शून्य \(NULL\)/gi, 'कोई डेटा उपलब्ध नहीं')
        .replace(/\s*\|\s*/g, '। ')
        .replace(/:\s*/g, ', ')
        .replace(/\s+/g, ' ')
        .trim();
    return spoken;
}

let chartPluginRegistered = false;

export function registerHindiChartPlugin(Chart) {
    if (chartPluginRegistered || !Chart) return;
    chartPluginRegistered = true;

    Chart.register({
        id: 'enviroxHindiCharts',
        beforeUpdate(chart) {
            const lang = localStorage.getItem('envirox_language') || 'en';
            const translateChartText = (txt) => {
                if (lang === 'hi') return translateTextToHindi(txt, true);
                if (lang === 'mr') return translateTextToMarathi(txt, true);
                return txt;
            };

            // 1. Chart Title
            const titleCfg = chart.options?.plugins?.title;
            if (titleCfg && typeof titleCfg.text === 'string') {
                if (chart._origTitle === undefined) chart._origTitle = titleCfg.text;
                titleCfg.text = translateChartText(chart._origTitle);
            }

            // 2. Dataset Labels
            if (Array.isArray(chart.data?.datasets)) {
                chart.data.datasets.forEach((ds) => {
                    if (typeof ds.label === 'string') {
                        if (ds._origLabel === undefined) ds._origLabel = ds.label;
                        ds.label = translateChartText(ds._origLabel);
                    }
                });
            }

            // 3. Axis Titles & Tick Numerals
            const scales = chart.options?.scales;
            if (scales && typeof scales === 'object') {
                Object.values(scales).forEach((scale) => {
                    if (!scale) return;
                    if (scale.title && typeof scale.title.text === 'string') {
                        if (scale._origTitleText === undefined) scale._origTitleText = scale.title.text;
                        scale.title.text = translateChartText(scale._origTitleText);
                    }
                    if (!scale.ticks) scale.ticks = {};
                    scale.ticks.callback = function (value) {
                        const rawLabel = typeof this?.getLabelForValue === 'function' ? this.getLabelForValue(value) : String(value);
                        const str = rawLabel !== undefined && rawLabel !== null ? String(rawLabel) : String(value);
                        return translateChartText(str);
                    };
                });
            }
        }
    });
}
