// Comprehensive English -> Marathi (मराठी) translation engine for EnviroX / IOTrex
// Covers all dashboard headings, Overview cards, statuses, units, recommendations, alerts, events, and Devanagari numerals.

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

export function toMarathiDigits(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[0-9]/g, (d) => DEVANAGARI_DIGITS[Number(d)]);
}

// Ordered longest-first at runtime so multi-word phrases always match before single words
const PHRASE_MAP = [
    // Section Headings & Navigation
    ['AIR & POLLUTION MONITORING', 'हवा आणि प्रदूषण निरीक्षण'],
    ['WATER QUALITY MONITORING', 'पाणी गुणवत्ता निरीक्षण'],
    ['PLANT HEALTH & GROWTH MONITORING', 'पीक आरोग्य आणि वाढ निरीक्षण'],
    ['PEST MONITORING', 'कीड निरीक्षण'],
    ['D. AIR INTELLIGENCE & RECOMMENDATIONS', 'हवा बुद्धिमत्ता आणि कृषी सल्ला'],
    ['D. WATER INTELLIGENCE & RECOMMENDATIONS', 'पाणी बुद्धिमत्ता आणि कृषी सल्ला'],
    ['D. PLANT INTELLIGENCE & RECOMMENDATIONS', 'पीक बुद्धिमत्ता आणि कृषी सल्ला'],
    ['D. PEST INTELLIGENCE & RECOMMENDATIONS', 'कीड बुद्धिमत्ता आणि कृषी सल्ला'],
    ['AIR QUALITY ALERTS & SYSTEM EVENTS', 'हवा गुणवत्ता इशारे आणि सिस्टम नोंदी'],
    ['WATER QUALITY ALERTS & SYSTEM EVENTS', 'पाणी गुणवत्ता इशारे आणि सिस्टम नोंदी'],
    ['PLANT HEALTH ALERTS & SYSTEM EVENTS', 'पीक आरोग्य इशारे आणि सिस्टम नोंदी'],
    ['PEST DETECTION ALERTS & SYSTEM EVENTS', 'कीड शोध इशारे आणि सिस्टम नोंदी'],
    ['PLANT INTELLIGENCE & RECOMMENDATIONS', 'पीक बुद्धिमत्ता आणि कृषी सल्ला'],
    ['PEST INTELLIGENCE & RECOMMENDATIONS', 'कीड बुद्धिमत्ता आणि कृषी सल्ला'],
    ['NOTIFICATIONS & ALERTS', 'सूचना आणि इशारे'],
    ['CROP AI DETECTION', 'पीक एआय तपासणी'],
    ['PEST AI DETECTION', 'कीड एआय तपासणी'],
    ['AI DIAGNOSTICS', 'एआय निदान'],
    ['MANUAL VERIFICATION', 'मॅन्युअल तपासणी'],
    ['LIVE CANOPY', 'थेट पीक कॅमेरा'],
    ['DOWNLOAD REPORTS', 'अहवाल डाउनलोड करा'],
    ['Download Reports', 'अहवाल डाउनलोड करा'],
    ['OVERVIEW', 'आढावा'],
    ['GRAPHS', 'आलेख'],

    // Air Overview Cards
    ['ENVIRONMENT STATUS', 'पर्यावरण स्थिती'],
    ['GAS / SMOKE', 'गॅस / धूर'],
    ['GAS/SMOKE', 'गॅस / धूर'],
    ['GROW LIGHT', 'ग्रो लाईट'],
    ['HEAT INDEX', 'उष्णता निर्देशांक'],
    ['RAIN SENSOR', 'पाऊस सेन्सर'],
    ['DROUGHT & ET₀ LOSS', 'दुष्काळ आणि बाष्पोत्सर्जन (ET₀) हानी'],
    ['DROUGHT & ET0 LOSS', 'दुष्काळ आणि बाष्पोत्सर्जन (ET0) हानी'],
    ['LIGHT INTENSITY', 'प्रकाश तीव्रता'],
    ['CURRENT TEMPERATURE', 'सध्याचे तापमान'],
    ['AVERAGE TEMPERATURE', 'सरासरी तापमान'],
    ['MIN TEMPERATURE', 'किमान तापमान'],
    ['MAX TEMPERATURE', 'कमाल तापमान'],
    ['CURRENT HUMIDITY', 'सध्याची आर्द्रता'],
    ['AVERAGE HUMIDITY', 'सरासरी आर्द्रता'],
    ['MIN HUMIDITY', 'किमान आर्द्रता'],
    ['MAX HUMIDITY', 'कमाल आर्द्रता'],

    // Water Overview Cards
    ['WATER SYSTEM STATUS', 'पाणी प्रणाली स्थिती'],
    ['WATER QUALITY SCORE', 'पाणी गुणवत्ता गुणांक'],
    ['PH LEVEL', 'पीएच पातळी'],
    ['CURRENT PH', 'सध्याचा पीएच'],
    ['AVERAGE PH', 'सरासरी पीएच'],
    ['MIN PH', 'किमान पीएच'],
    ['MAX PH', 'कमाल पीएच'],
    ['TOTAL DISSOLVED SOLIDS', 'एकूण विरघळलेले क्षार (TDS)'],
    ['TDS LEVEL', 'टीडीएस पातळी'],
    ['TURBIDITY', 'गढूळपणा (टर्बिडिटी)'],
    ['PUMP STATUS', 'पंप स्थिती'],
    ['WATER PUMP', 'पाण्याचा पंप'],

    // Plant & Pest Overview Cards
    ['CROP HEALTH', 'पीक आरोग्य'],
    ['TYPE OF PLANT', 'पिकाचा प्रकार'],
    ['PLANT HEALTH SCORE', 'पीक आरोग्य गुणांक'],
    ['DISEASE RISK', 'रोगाचा धोका'],
    ['CURRENT SOIL MOISTURE', 'सध्याचा मातीतील ओलावा'],
    ['AVERAGE SOIL MOISTURE', 'सरासरी मातीतील ओलावा'],
    ['MIN SOIL MOISTURE', 'किमान मातीतील ओलावा'],
    ['MAX SOIL MOISTURE', 'कमाल मातीतील ओलावा'],
    ['SOIL MOISTURE', 'मातीतील ओलावा'],
    ['PEST DETECTED', 'आढळलेली कीड'],
    ['PEST COUNT', 'कीड संख्या'],
    ['AI CONFIDENCE', 'एआय अचूकता'],
    ['LAST UPDATED', 'शेवटचे अपडेट'],
    ['SEVERITY', 'तीव्रता'],
    ['OVERALL SCORE:', 'एकूण गुणांक:'],
    ['OVERALL SCORE', 'एकूण गुणांक'],

    // Subtitles & Descriptions
    ['Automated climate control observations & actions', 'स्वयंचलित हवामान नियंत्रण निरीक्षणे आणि कृती सल्ला'],
    ['Atmospheric telemetry logs and threshold observations', 'वातावरणीय सेन्सर नोंदी आणि मर्यादा निरीक्षणे'],
    ['Automated agronomic observations & actions', 'स्वयंचलित कृषी निरीक्षणे आणि कृती सल्ला'],
    ['Automated agronomic observations and recommendations', 'स्वयंचलित कृषी निरीक्षणे आणि शिफारसी'],
    ['Automated pest mitigation observations and recommendations', 'स्वयंचलित कीड नियंत्रण निरीक्षणे आणि शिफारसी'],
    ['Telemetry logs and threshold observations', 'सेन्सर नोंदी आणि मर्यादा निरीक्षणे'],
    ['Canopy diagnostics and physiological anomaly observations', 'पानांचे निदान आणि शारीरिक बदल निरीक्षणे'],
    ['Entomological telemetry logs and optical detection observations', 'कीड सेन्सर नोंदी आणि कॅमेरा तपासणी निरीक्षणे'],
    ['Real-time water quality, nutrient concentration & telemetry', 'थेट पाणी गुणवत्ता, अन्नद्रव्य प्रमाण आणि सेन्सर माहिती'],
    ['Sensors are streaming nominal telemetry within agronomic targets.', 'सेन्सर कृषी मर्यादेत सामान्य माहिती पाठवत आहेत.'],
    ['Water quality & irrigation parameters are streaming within agronomic safety bounds.', 'पाणी गुणवत्ता आणि सिंचन घटक सुरक्षित कृषी मर्यादेत आहेत.'],
    ['Click or Drag Specimen Photo Here', 'पिकाचा फोटो येथे क्लिक करा किंवा ड्रॅग करा'],
    ['Supports JPG, PNG, WEBP (Max 15MB)', 'JPG, PNG, WEBP समर्थित (कमाल 15MB)'],
    ['READY FOR VERIFICATION', 'तपासणीसाठी तयार'],
    ['Awaiting Telemetry', 'सेन्सर माहितीची प्रतीक्षा'],
    ['Awaiting Input', 'इनपुटची प्रतीक्षा'],
    ['Waiting for camera...', 'कॅमेऱ्याची प्रतीक्षा आहे...'],
    ['Waiting for Pi Camera...', 'पाय कॅमेऱ्याची प्रतीक्षा आहे...'],
    ['Retry Stream', 'स्ट्रीम पुन्हा सुरू करा'],
    ['Change Image', 'फोटो बदला'],
    ['Recommended Action:', 'शिफारस केलेली कृती:'],
    ['Recommended Action', 'शिफारस केलेली कृती'],
    ['ACTION NEEDED', 'कृती आवश्यक'],
    ['ADVISORY', 'सल्ला'],

    // Recommendations & Dynamic Events
    ['Ambient temperature and humidity are within optimal growing thresholds.', 'सध्याचे तापमान आणि आर्द्रता पिकाच्या उत्तम वाढीसाठी योग्य मर्यादेत आहे.'],
    ['Air quality is clean with zero combustible gas or smoke detected.', 'हवेची गुणवत्ता स्वच्छ असून कोणताही धूर किंवा गॅस आढळला नाही.'],
    ['No rainfall detected. Greenhouse roof ventilation can operate normally.', 'पाऊस नाही. हरितगृहाचे वायुविजन नेहमीप्रमाणे सुरू ठेवता येईल.'],
    ['Check and correct the water solution pH to maintain nutrient availability.', 'अन्नद्रव्ये शोषणासाठी पाण्याचा पीएच तपासा आणि योग्य पातळीवर आणा.'],
    ['Water pH is currently within the configured safe operating range for crops.', 'पाण्याचा पीएच सध्या पिकांसाठी सुरक्षित मर्यादेत आहे.'],
    ['TDS mineral concentration is suitable for healthy vegetative growth.', 'टीडीएस क्षार प्रमाण पिकाच्या निरोगी वाढीसाठी योग्य आहे.'],
    ['Review nutrient concentration and reservoir dilution condition.', 'अन्नद्रव्यांचे प्रमाण आणि टाकीतील पाण्याचे संतुलन तपासा.'],
    ['Inspect the water intake and filtration system for suspended particles.', 'पाण्याचा फिल्टर आणि गाळण यंत्रणा स्वच्छ करा.'],
    ['WATER PH OUTSIDE SAFE RANGE', 'पाण्याचा पीएच सुरक्षित मर्यादेबाहेर'],
    ['WATER PUMP IS CURRENTLY RUNNING', 'पाण्याचा पंप सध्या सुरू आहे'],
    ['NODE 2 TELEMETRY STREAMING', 'नोड २ सेन्सर डेटा थेट सुरू आहे'],
    ['NODE 1 TELEMETRY STREAMING', 'नोड १ सेन्सर डेटा थेट सुरू आहे'],
    ['NODE 1 SENSOR CONNECTION LOST', 'नोड १ सेन्सर संपर्क तुटला'],
    ['NODE 2 SENSOR CONNECTION LOST', 'नोड २ सेन्सर संपर्क तुटला'],
    ['GAS / SMOKE LEVEL ABOVE THRESHOLD', 'गॅस / धुराची पातळी मर्यादेपेक्षा जास्त'],
    ['HIGH TDS CONCENTRATION DETECTED', 'जास्त टीडीएस क्षार पातळी आढळली'],
    ['GROW LIGHT ACTIVATED AUTOMATICALLY', 'ग्रो लाईट स्वयंचलितपणे सुरू झाली'],
    ['DISPLAYING PREVIOUS DATABASE TELEMETRY', 'मागील डेटाबेस सेन्सर नोंदी दाखवत आहे'],
    ['DATABASE HISTORICAL SYNC ACTIVE', 'डेटाबेस सिंक सक्रिय आहे'],
    ['Maintain routine crop monitoring and standard IPM schedule.', 'नियमित पीक निरीक्षण आणि एकात्मिक कीड व्यवस्थापन सुरू ठेवा.'],
    ['No Pathological Lesions or Active Pests Detected', 'कोणताही रोग किंवा सक्रिय कीड आढळली नाही'],
    ['SYSTEM HEALTH ALERT: ATMOSPHERIC PARAMETERS NOMINAL', 'सिस्टम आरोग्य स्थिती: हवामान घटक सामान्य आहेत'],
    ['SYSTEM HEALTH ALERT: WATER PARAMETERS OPTIMAL', 'सिस्टम आरोग्य स्थिती: पाण्याचे घटक उत्तम आहेत'],
    ['SYSTEM HEALTH ALERT: CANOPY & ROOT ZONE OPTIMAL', 'सिस्टम आरोग्य स्थिती: पीक आणि मुळांची स्थिती उत्तम आहे'],
    ['SYSTEM HEALTH ALERT: BIO-SECURITY RISK CONTROLLED', 'सिस्टम आरोग्य स्थिती: कीड धोका नियंत्रणात आहे'],
    ['CRITICAL ALERT: GAS / SMOKE LEVEL ABOVE THRESHOLD', 'तातडीचा इशारा: गॅस किंवा धुराची पातळी धोक्यापेक्षा जास्त'],
    ['METEOROLOGICAL ADVISORY: PRECIPITATION DETECTED', 'हवामान सल्ला: पाऊस सुरू झाल्याची नोंद'],
    ['THERMAL WATCH: ELEVATED CANOPY TEMPERATURE', 'उष्णता इशारा: पिकाचे तापमान वाढले आहे'],
    ['CHEMICAL ADVISORY: PH OUTSIDE SAFE OPERATING RANGE', 'रासायनिक सल्ला: पाण्याचा पीएच सुरक्षित मर्यादेबाहेर आहे'],

    // Chart Titles, Axis Labels & Legend Labels
    ['Temperature Profile (DHT22 - °C)', 'तापमान आलेख (DHT22 - °C)'],
    ['Humidity Profile (DHT22 - %)', 'आर्द्रता आलेख (DHT22 - %)'],
    ['Light Intensity Profile (BH1750 - Lux)', 'प्रकाश तीव्रता आलेख (BH1750 - लक्स)'],
    ['Climate Dynamics (Temperature vs Humidity)', 'हवामान तुलना (तापमान विरुद्ध आर्द्रता)'],
    ['Heat Index Trend (°C)', 'उष्णता निर्देशांक कल (°C)'],
    ['Dew Point Trend (°C)', 'दवबिंदू कल (°C)'],
    ['Vapor Pressure Deficit (VPD - kPa)', 'बाष्प दाब तफावत (VPD - kPa)'],
    ['pH Level Trend (Optimal: 6.5 - 7.5)', 'पीएच पातळी कल (उत्तम: 6.5 - 7.5)'],
    ['Total Dissolved Solids (TDS)', 'एकूण विरघळलेले क्षार (TDS)'],
    ['Water Turbidity Trend (NTU)', 'पाणी गढूळपणा कल (NTU)'],
    ['Composite Water Quality Score', 'एकूण पाणी गुणवत्ता गुणांक'],
    ['Soil Moisture Trend (%)', 'मातीतील ओलावा कल (%)'],
    ['Plant Health Score Trend', 'पीक आरोग्य गुणांक कल'],
    ['Crop Health Detection', 'पीक आरोग्य तपासणी'],
    ['Update Frequency', 'अपडेट वारंवारता'],
    ['Updates Logged', 'नोंदवलेले अपडेट्स'],
    ['Pest Detection Trend', 'कीड शोध कल'],
    ['Pest Type Distribution', 'कीड प्रकार वर्गीकरण'],
    ['Pest Severity Breakdown', 'कीड तीव्रता तपशील'],
    ['Pest Detections by Location', 'ठिकाणानुसार कीड नोंद'],
    ['Pest Activity by Time', 'वेळेनुसार कीड हालचाल'],
    ['Detected Pests', 'आढळलेली कीड'],
    ['Detection count', 'शोध संख्या'],
    ['Time / Date', 'वेळ / दिनांक'],
    ['Temperature (°C)', 'तापमान (°C)'],
    ['Humidity (%)', 'आर्द्रता (%)'],
    ['Light (Lux)', 'प्रकाश (लक्स)'],
    ['Heat Index (°C)', 'उष्णता निर्देशांक (°C)'],
    ['Dew Point (°C)', 'दवबिंदू (°C)'],
    ['VPD (kPa)', 'व्हीपीडी (kPa)'],
    ['pH Level', 'पीएच पातळी'],
    ['TDS (ppm)', 'टीडीएस (ppm)'],
    ['Turbidity (NTU)', 'गढूळपणा (NTU)'],
    ['Soil Moisture (%)', 'मातीतील ओलावा (%)'],
    ['Health Score', 'आरोग्य गुणांक'],
    ['At Risk', 'धोक्यात'],
    ['Infected', 'संक्रमित'],
    ['Updates', 'अपडेट्स'],
    ['Score', 'गुणांक'],
    ['Time', 'वेळ'],

    // Additional Recommendations across Air, Water, Plant & Pest
    ['Greenhouse temperature and humidity balance is within target vegetative thresholds.', 'हरितगृहातील तापमान आणि आर्द्रता संतुलन पिकाच्या वाढीसाठी योग्य आहे.'],
    ['Hydroponic and drip reservoir parameters are within optimal nutrient delivery bounds.', 'ठिबक आणि हायड्रोपोनिक पाण्याचे घटक उत्तम अन्नद्रव्य पुरवठ्यासाठी योग्य आहेत.'],
    ['Maintain weekly filter backwash to prevent emitter scaling and biofouling.', 'ठिबक नळ्या बंद होऊ नयेत म्हणून दर आठवड्याला फिल्टर स्वच्छ करा.'],
    ['TDS levels demonstrate consistent mineral replenishment without salt buildup.', 'टीडीएस पातळी क्षार साचू न देता संतुलित खनिज पुरवठा दर्शवते.'],
    ['Maintain current automated soil moisture threshold (target 65-70%).', 'सध्याची स्वयंचलित मातीतील ओलावा मर्यादा (लक्ष्य 65-70%) कायम ठेवा.'],
    ['Canopy leaf pigmentation indicates optimal chlorophyll synthesis.', 'पानांचा हिरवा रंग उत्तम हरितद्रव्य निर्मिती दर्शवतो.'],
    ['Continue routine bio-fertilizer Jeevamrut application during next fertigation cycle.', 'पुढील सिंचन चक्रात नियमित जीवामृत जैव-खताचा वापर सुरू ठेवा.'],
    ['Deploy targeted biological control agents (Neem extract 2% spray) in affected sectors.', 'प्रभावित भागात २% निंबोळी अर्काची फवारणी करा.'],
    ['Maintain sticky yellow insect traps around greenhouse perimeter vents.', 'हरितगृहाच्या भोवती पिवळे चिकट सापळे लावा.'],
    ['Monitor beneficial predators (Ladybird beetles, Encarsia formosa) in adjacent crop bays.', 'पिकांमध्ये मित्र कीटकांचे (लेडीबर्ड बीटल) निरीक्षण करा.'],
    ['Canopy light intensity is currently low. Grow lights can supplement photosynthesis.', 'प्रकाश तीव्रता कमी आहे. प्रकाश संश्लेषणासाठी ग्रो लाईट सुरू करा.'],
    ['Lighting conditions are adequate for healthy vegetative growth.', 'पिकाच्या निरोगी वाढीसाठी प्रकाश पुरेसा आहे.'],
    ['High temperature detected. Increase ventilation and misting frequency.', 'जास्त तापमान आढळले आहे. वायुविजन आणि पाण्याची फवारणी वाढवा.'],
    ['High humidity detected. Ensure proper airflow to prevent fungal growth.', 'जास्त आर्द्रता आढळली आहे. बुरशीजन्य रोग टाळण्यासाठी हवा खेळती ठेवा.'],
    ['Check Node 1 network/power connection.', 'नोड १ चे नेटवर्क आणि वीज कनेक्शन तपासा.'],
    ['Check Node 2 network/power connection.', 'नोड २ चे नेटवर्क आणि वीज कनेक्शन तपासा.'],

    // Speech-friendly & additional status/unit words
    ['N/A', 'उपलब्ध नाही'],
    ['out of 100', '100 पैकी'],
    ['degrees Celsius', 'डिग्री सेल्सिअस'],
    ['millimeters per day', 'मिलीमीटर प्रति दिन'],
    ['percent', 'टक्के'],
    ['not available', 'उपलब्ध नाही'],
    ['Manual scan at', 'मॅन्युअल तपासणी वेळ'],
    ['Live Pi AI at', 'थेट एआय वेळ'],
    ['Awaiting Pi AI Telemetry', 'एआय डेटाची प्रतीक्षा आहे'],
    ['No Pest Detected', 'कोणतीही कीड आढळली नाही'],
    ['Pest Detected', 'कीड आढळली'],
    ['Optimal', 'उत्तम'],
    ['Favorable', 'अनुकूल'],
    ['Moderate', 'मध्यम'],
    ['Critical', 'गंभीर'],
    ['ppm', 'पीपीएम'],
    ['NTU', 'एनटीयू'],
    ['lux', 'लक्स'],
    ['pH', 'पीएच'],

    // Status Badges, Units & Controls
    ['NO RAIN', 'पाऊस नाही'],
    ['RAIN DETECTED', 'पाऊस सुरू'],
    ['GAS DETECTED', 'गॅस आढळला'],
    ['VERY CLEAR', 'अतिशय स्वच्छ'],
    ['SLIGHTLY TURBID', 'किंचित गढूळ'],
    ['VERY TURBID', 'अतिशय गढूळ'],
    ['TURBID', 'गढूळ'],
    ['CLEAR', 'स्वच्छ'],
    ['ALKALINE', 'क्षारीय'],
    ['ACIDIC', 'आम्लयुक्त'],
    ['NEUTRAL', 'तटस्थ'],
    ['OPTIMAL', 'उत्तम'],
    ['FAVORABLE', 'अनुकूल'],
    ['MODERATE', 'मध्यम'],
    ['CRITICAL', 'गंभीर'],
    ['NORMAL', 'सामान्य'],
    ['WARNING', 'इशारा'],
    ['DANGER', 'धोका'],
    ['HEALTHY', 'निरोगी'],
    ['Healthy Canopy', 'निरोगी पीक'],
    ['Healthy', 'निरोगी'],
    ['DRY', 'कोरडे'],
    ['WET', 'ओले'],
    ['MOIST', 'ओलसर'],
    ['COLD', 'थंड'],
    ['VERY HOT', 'अतिशय गरम'],
    ['ONLINE', 'ऑनलाईन'],
    ['OFFLINE', 'ऑफलाईन'],
    ['CONNECTED', 'जोडलेले'],
    ['DISCONNECTED', 'डिस्कनेक्ट'],
    ['ACTIVE', 'सक्रिय'],
    ['MANUAL', 'मॅन्युअल'],
    ['AUTO', 'ऑटो'],
    ['DAILY', 'दैनिक'],
    ['WEEKLY', 'साप्ताहिक'],
    ['MONTHLY', 'मासिक'],
    ['Daily', 'दैनिक'],
    ['Weekly', 'साप्ताहिक'],
    ['Monthly', 'मासिक'],
    ['Celsius', 'सेल्सिअस'],
    ['Percentage', 'टक्केवारी'],
    ['Feels Like', 'जाणवणारे तापमान'],
    ['Read All', 'सर्व ऐका'],
    ['Listen', 'ऐका'],
    ['Speak Overview', 'आढावा ऐका'],
    ['Speak Events', 'नोंदी ऐका'],
    ['Speak Alert', 'इशारा ऐका'],
    ['Alerts Audio', 'इशारे ऐका'],
    ['Voice', 'आवाज'],
    ['LOW', 'कमी'],
    ['MEDIUM', 'मध्यम'],
    ['HIGH', 'जास्त'],
    ['NONE', 'नाही'],
    ['NULL', 'शून्य (NULL)'],
    ['LIGHT', 'प्रकाश'],
    ['OFF', 'बंद'],
    ['ON', 'सुरू'],
];

const SORTED_PHRASES = [...PHRASE_MAP].sort((a, b) => b[0].length - a[0].length);

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const COMPILED_RULES = SORTED_PHRASES.map(([en, mr]) => {
    const escaped = escapeRegex(en);
    const needsWordBoundary = /^[a-zA-Z0-9]+$/.test(en);
    const pattern = needsWordBoundary ? new RegExp(`\\b${escaped}\\b`, 'gi') : new RegExp(escaped, 'gi');
    return [pattern, mr];
});

export function translateTextToMarathi(input, convertDigits = true) {
    if (!input || typeof input !== 'string') return input;
    let result = input;
    for (const [regex, mr] of COMPILED_RULES) {
        if (regex.test(result)) {
            regex.lastIndex = 0;
            result = result.replace(regex, mr);
        }
    }
    if (convertDigits) {
        result = toMarathiDigits(result);
    }
    return result;
}

export function prepareMarathiSpeechText(input) {
    if (!input || typeof input !== 'string') return '';
    let spoken = translateTextToMarathi(input, false);
    spoken = spoken
        .replace(/(\d+)\s*\/\s*100/g, '100 पैकी $1')
        .replace(/°C/g, ' डिग्री सेल्सिअस')
        .replace(/%/g, ' टक्के')
        .replace(/ET₀|ET0/gi, 'बाष्पोत्सर्जन')
        .replace(/\bNULL\b|शून्य \(NULL\)/gi, 'माहिती उपलब्ध नाही')
        .replace(/\s*\|\s*/g, '. ')
        .replace(/:\s*/g, ', ')
        .replace(/\s+/g, ' ')
        .trim();
    return spoken;
}
