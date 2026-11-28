import { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { speakAdvisory, stopSpeech } from '../utils/speechService';
import { fetchLatestSensorData } from '../api/dataService';
import './AskIotrexVoice.css';

const QUICK_PROMPTS = {
    en: [
        'Give me today’s farm summary',
        'Should I turn on irrigation pump?',
        'Is water pH and TDS safe?',
        'Any disease or spray advice?'
    ],
    hi: [
        'आज के खेत का पूरा हाल बताएं',
        'क्या अभी पानी का पंप चलाऊँ?',
        'क्या पानी का पीएच और टीडीएस सही है?',
        'रोग और छिड़काव की सलाह दें'
    ],
    mr: [
        'आजच्या शेताचा संपूर्ण आढावा सांगा',
        'आता पाण्याचा पंप सुरू करू का?',
        'पाण्याचा पीएच आणि टीडीएस योग्य आहे का?',
        'रोग आणि फवारणीचा सल्ला द्या'
    ]
};

function buildVoiceAnswer(question, sensor, lang) {
    const q = String(question || '').toLowerCase();
    const temp = sensor?.temperature ?? sensor?.telemetry?.temperature ?? null;
    const hum = sensor?.humidity ?? sensor?.telemetry?.humidity ?? null;
    const soil = sensor?.soil_moisture ?? sensor?.telemetry?.soil_moisture ?? null;
    const ph = sensor?.ph ?? sensor?.telemetry?.ph ?? null;
    const tds = sensor?.tds_ppm ?? sensor?.telemetry?.tds_ppm ?? null;
    const rain = Boolean(sensor?.rainDetected || sensor?.rain_detected || sensor?.telemetry?.rainDetected);
    const gas = Boolean(sensor?.gasDetected || sensor?.gas_detected || sensor?.telemetry?.gasDetected);

    const fmt = (v, unit = '') => (v !== null && v !== undefined && !isNaN(Number(v)) ? `${Number(v).toFixed(1)}${unit}` : (lang === 'hi' ? 'उपलब्ध नहीं' : lang === 'mr' ? 'उपलब्ध नाही' : 'N/A'));

    // 1. Irrigation / Pump / Soil question
    if (/pump|irrigat|water.*plant|soil|moist|पंप|सिंचाई|नमी|पानी चला|सिंचन|ओलावा|पाणी दे/.test(q)) {
        const soilNum = soil !== null ? Number(soil) : null;
        if (rain) {
            return lang === 'hi'
                ? `अभी बारिश का पता चला है और मिट्टी की नमी ${fmt(soil, '%')} है। सिंचाई पंप बंद रखें ताकि जलभराव न हो।`
                : lang === 'mr'
                    ? `सध्या पाऊस सुरू आहे आणि मातीतील ओलावा ${fmt(soil, '%')} आहे. पाणी साचू नये म्हणून पंप बंद ठेवा.`
                    : `Active rain is detected and soil moisture is ${fmt(soil, '%')}. Keep the irrigation pump OFF to prevent waterlogging.`;
        }
        if (soilNum !== null && soilNum < 35) {
            return lang === 'hi'
                ? `मिट्टी की नमी केवल ${soilNum.toFixed(0)}% है, जो कम है। तुरंत 10 से 15 मिनट के लिए ड्रिप सिंचाई पंप चालू करें।`
                : lang === 'mr'
                    ? `मातीतील ओलावा फक्त ${soilNum.toFixed(0)}% आहे, जो कमी आहे. त्वरित १० ते १५ मिनिटांसाठी ठिबक सिंचन पंप सुरू करा.`
                    : `Soil moisture is low at ${soilNum.toFixed(0)}%. Turn ON the drip irrigation pump for 10 to 15 minutes right away.`;
        }
        if (soilNum !== null && soilNum > 80) {
            return lang === 'hi'
                ? `मिट्टी की नमी ${soilNum.toFixed(0)}% है, जो काफी अधिक है। अभी पंप बंद रखें और जड़ों को हवा मिलने दें।`
                : lang === 'mr'
                    ? `मातीतील ओलावा ${soilNum.toFixed(0)}% आहे, जो खूप जास्त आहे. सध्या पंप बंद ठेवा जेणेकरून मुळे सडणार नाहीत.`
                    : `Soil moisture is high at ${soilNum.toFixed(0)}%. Keep the pump OFF until moisture drops below 70% to protect roots.`;
        }
        return lang === 'hi'
            ? `मिट्टी की नमी ${fmt(soil, '%')} है, जो संतुलित है। पंप को ऑटो मोड में रखें।`
            : lang === 'mr'
                ? `मातीतील ओलावा ${fmt(soil, '%')} असून संतुलित आहे. पंप ऑटो मोडवर ठेवा.`
                : `Soil moisture is balanced at ${fmt(soil, '%')}. Keep your DC pump in AUTO mode.`;
    }

    // 2. Water Quality / pH / TDS question
    if (/ph|tds|turbid|water quality|पीएच|टीडीएस|जल|पाणी गुणवत्ता|क्षार/.test(q)) {
        const phNum = ph !== null ? Number(ph) : null;
        if (phNum !== null && (phNum >= 12.5 || phNum <= 1.5)) {
            return lang === 'hi'
                ? `पीएच रीडिंग ${phNum.toFixed(1)} दिखा रही है, जिसका मतलब है कि पीएच सेंसर सूखा है या कैलिब्रेशन की ज़रूरत है। पहले प्रोब को पानी में डुबोकर जाँचें।`
                : lang === 'mr'
                    ? `पीएच वाचन ${phNum.toFixed(1)} दिसत आहे, म्हणजे पीएच सेन्सर कोरडा किंवा अनकॅलिब्रेटेड असू शकतो. आधी प्रोब पाण्यात बुडवून तपासा.`
                    : `Water pH reads ${phNum.toFixed(1)}, which indicates a dry or uncalibrated probe. Submerge the probe and run the Calibration Wizard in Kisan Hub.`;
        }
        const phStatus = phNum === null ? '' : (phNum < 6.0 ? (lang === 'hi' ? 'अम्लीय है' : lang === 'mr' ? 'आम्लयुक्त आहे' : 'is acidic') : phNum > 7.5 ? (lang === 'hi' ? 'क्षारीय है' : lang === 'mr' ? 'क्षारीय आहे' : 'is alkaline') : (lang === 'hi' ? 'बिल्कुल सुरक्षित है' : lang === 'mr' ? 'पूर्णपणे सुरक्षित आहे' : 'is safe'));
        return lang === 'hi'
            ? `पानी का पीएच ${fmt(ph)} है जो ${phStatus}, और टीडीएस ${fmt(tds, ' पीपीएम')} है। फसलों के लिए आदर्श पीएच 6.5 से 7.5 के बीच होता है।`
            : lang === 'mr'
                ? `पाण्याचा पीएच ${fmt(ph)} असून तो ${phStatus}, आणि टीडीएस ${fmt(tds, ' पीपीएम')} आहे. पिकांसाठी योग्य पीएच ६.५ ते ७.५ दरम्यान असतो.`
                : `Water pH is ${fmt(ph)} (${phStatus}) and TDS is ${fmt(tds, ' ppm')}. Optimal irrigation pH is between 6.5 and 7.5.`;
    }

    // 3. Disease / Pest / Spray question
    if (/disease|pest|spray|neem|blight|fung|रोग|कीट|छिड़काव|दवा|फवारणी|कीड|करपा/.test(q)) {
        const humNum = hum !== null ? Number(hum) : null;
        if (rain) {
            return lang === 'hi'
                ? `अभी बारिश हो रही है, इसलिए किसी भी दवा या नीम तेल का छिड़काव न करें वरना दवा धुल जाएगी। मौसम साफ होने के बाद शाम 5 बजे छिड़काव करें।`
                : lang === 'mr'
                    ? `सध्या पाऊस सुरू असल्याने कोणतीही फवारणी करू नका, नाहीतर औषध धुवून जाईल. पाऊस थांबल्यावर सायंकाळी ५ नंतर फवारणी करा.`
                    : `Avoid spraying right now because rain is detected — it will wash away the spray. Wait for clear weather and spray after 5 PM.`;
        }
        if (humNum !== null && humNum > 80) {
            return lang === 'hi'
                ? `आर्द्रता ${humNum.toFixed(0)}% है जिससे फफूंद रोग का खतरा है। हवा का प्रवाह बढ़ाएं और शाम को ट्राइकोडर्मा (5 ग्राम प्रति लीटर) या 2% नीम तेल का छिड़काव करें।`
                : lang === 'mr'
                    ? `आर्द्रता ${humNum.toFixed(0)}% असल्याने बुरशीजन्य रोगाचा धोका आहे. हवा खेळती ठेवा आणि सायंकाळी ट्रायकोडर्मा (५ ग्रॅम/लिटर) किंवा २% निंबोळी तेल फवारा.`
                    : `Humidity is high at ${humNum.toFixed(0)}%, increasing fungal risk. Improve airflow and apply preventive Trichoderma (5 g/L) or 2% Neem oil after 5 PM.`;
        }
        return lang === 'hi'
            ? `मौसम छिड़काव के लिए अनुकूल है। कीट बचाव के लिए शाम 5 बजे के बाद 2% नीम तेल का छिड़काव करें और पीले चिपचिपे जाल लगाएं।`
            : lang === 'mr'
                ? `फवारणीसाठी हवामान अनुकूल आहे. कीड नियंत्रणासाठी सायंकाळी ५ नंतर २% निंबोळी तेलाची फवारणी करा आणि पिवळे चिकट सापळे लावा.`
                : `Weather is favorable for spraying. For organic pest protection, apply 2% Neem oil after 5 PM so pollinators stay safe, and maintain yellow sticky traps.`;
    }

    // 4. Default / Complete Farm Summary
    if (lang === 'hi') {
        return `आज के खेत का सारांश: तापमान ${fmt(temp, ' डिग्री सेल्सियस')}, आर्द्रता ${fmt(hum, ' प्रतिशत')}, मिट्टी की नमी ${fmt(soil, ' प्रतिशत')}, और पानी का पीएच ${fmt(ph)} है। ${gas ? 'चेतावनी: गैस या धुएँ का पता चला है, तुरंत वेंटिलेशन चालू करें।' : 'वायु गुणवत्ता स्वच्छ है।'} ${rain ? 'बारिश हो रही है, सिंचाई बंद रखें।' : 'मौसम सामान्य है।'}`;
    }
    if (lang === 'mr') {
        return `आजच्या शेताचा आढावा: तापमान ${fmt(temp, ' डिग्री सेल्सिअस')}, आर्द्रता ${fmt(hum, ' टक्के')}, मातीतील ओलावा ${fmt(soil, ' टक्के')}, आणि पाण्याचा पीएच ${fmt(ph)} आहे. ${gas ? 'तातडीचा इशारा: गॅस किंवा धूर आढळला आहे, त्वरित वायुविजन सुरू करा.' : 'हवेची गुणवत्ता स्वच्छ आहे.'} ${rain ? 'पाऊस सुरू आहे, सिंचन बंद ठेवा.' : 'हवामान सामान्य आहे.'}`;
    }
    return `Today's Farm Summary: Temperature is ${fmt(temp, '°C')}, Humidity is ${fmt(hum, '%')}, Soil Moisture is ${fmt(soil, '%')}, and Water pH is ${fmt(ph)}. ${gas ? 'CRITICAL: Gas or smoke detected — ventilate immediately!' : 'Air quality is clean.'} ${rain ? 'Rain detected — keep irrigation paused.' : 'Growing conditions are steady.'}`;
}

const AskIotrexVoice = () => {
    const { language } = useLanguage();
    const [open, setOpen] = useState(false);
    const [listening, setListening] = useState(false);
    const [inputText, setInputText] = useState('');
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(false);
    const recognitionRef = useRef(null);

    useEffect(() => {
        return () => {
            if (recognitionRef.current) {
                try { recognitionRef.current.stop(); } catch (_e) { }
            }
        };
    }, []);

    const handleAsk = async (questionText) => {
        const q = String(questionText || inputText).trim();
        if (!q) return;

        setInputText('');
        setMessages(prev => [...prev, { role: 'user', text: q }]);
        setLoading(true);

        let sensor = null;
        try {
            sensor = await fetchLatestSensorData();
            if (sensor) {
                localStorage.setItem('iotrex_offline_last_sensor', JSON.stringify({ data: sensor, savedAt: new Date().getTime() }));
            }
        } catch (_e) {
            try {
                const cached = JSON.parse(localStorage.getItem('iotrex_offline_last_sensor') || 'null');
                sensor = cached?.data || null;
            } catch (_e2) { }
        }

        const answer = buildVoiceAnswer(q, sensor, language);
        setMessages(prev => [...prev, { role: 'assistant', text: answer }]);
        setLoading(false);

        const langTag = language === 'hi' ? 'hi-IN' : language === 'mr' ? 'mr-IN' : 'en-IN';
        speakAdvisory(answer, langTag, null, 'ask-iotrex-voice');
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
            return;
        }

        stopSpeech();
        const rec = new SpeechRecognition();
        rec.lang = language === 'hi' ? 'hi-IN' : language === 'mr' ? 'mr-IN' : 'en-IN';
        rec.interimResults = false;
        rec.maxAlternatives = 1;

        rec.onstart = () => setListening(true);
        rec.onend = () => setListening(false);
        rec.onerror = () => setListening(false);
        rec.onresult = (event) => {
            const transcript = event.results?.[0]?.[0]?.transcript;
            if (transcript) {
                handleAsk(transcript);
            }
        };

        recognitionRef.current = rec;
        rec.start();
    };

    const title = language === 'hi' ? 'IOTREX से पूछें (वॉइस)' : language === 'mr' ? 'IOTREX ला विचारा (आवाज)' : 'Ask IOTREX (Voice)';
    const placeholder = language === 'hi' ? 'बोलें या अपना सवाल लिखें...' : language === 'mr' ? 'बोला किंवा तुमचा प्रश्न लिहा...' : 'Speak or type your farm question...';
    const prompts = QUICK_PROMPTS[language] || QUICK_PROMPTS.en;

    return (
        <div className="ask-iotrex-root" data-no-translate="true">
            {open && (
                <div className="ask-iotrex-panel">
                    <div className="ask-iotrex-header">
                        <div>
                            <strong>{title}</strong>
                            <span className="ask-iotrex-sub">
                                {language === 'hi' ? 'हिन्दी • मराठी • English न्यूरल आवाज़' : language === 'mr' ? 'मराठी • हिन्दी • English नैसर्गिक आवाज' : 'Live Sensor + Neural Human Voice'}
                            </span>
                        </div>
                        <button type="button" className="ask-close-btn" onClick={() => { stopSpeech(); setOpen(false); }}>✕</button>
                    </div>

                    <div className="ask-iotrex-chips">
                        {prompts.map((p, i) => (
                            <button key={i} type="button" className="ask-chip" onClick={() => handleAsk(p)}>
                                {p}
                            </button>
                        ))}
                    </div>

                    <div className="ask-iotrex-messages">
                        {messages.length === 0 && (
                            <div className="ask-empty">
                                {language === 'hi'
                                    ? 'माइक दबाएं या ऊपर कोई सवाल चुनें — मैं आपके लाइव सेंसर देखकर जवाब बोलकर सुनाऊँगी!'
                                    : language === 'mr'
                                        ? 'माईक दाबा किंवा वरील प्रश्न निवडा — मी तुमचे थेट सेन्सर पाहून आवाजात उत्तर देईन!'
                                        : 'Tap the mic or pick a quick question — I will analyze your live sensors and speak the answer!'}
                            </div>
                        )}
                        {messages.map((m, idx) => (
                            <div key={idx} className={`ask-msg ask-msg-${m.role}`}>
                                <span>{m.text}</span>
                            </div>
                        ))}
                        {loading && <div className="ask-msg ask-msg-assistant">...</div>}
                    </div>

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
                            title="Speak"
                        >
                            {listening ? 'STOP' : 'MIC'}
                        </button>
                        <input
                            type="text"
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            placeholder={placeholder}
                        />
                        <button type="submit" className="ask-send-btn">GO</button>
                    </form>
                </div>
            )}

            <button
                type="button"
                className={`ask-iotrex-fab ${open ? 'is-open' : ''}`}
                onClick={() => setOpen(prev => !prev)}
                title={title}
            >
                <span>{language === 'hi' ? 'IOTREX से पूछें' : language === 'mr' ? 'IOTREX ला विचारा' : 'Ask IOTREX'}</span>
            </button>
        </div>
    );
};

export default AskIotrexVoice;
