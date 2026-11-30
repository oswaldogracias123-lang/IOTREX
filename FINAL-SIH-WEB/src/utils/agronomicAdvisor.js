// Smart Trilingual (EN / HI / MR) Agronomic Recommendations & Alerts Engine for IOTrex
// Produces prioritized, sensor-driven, actionable farmer advisories and rich threshold alerts.

export const PRIORITY_META = {
    CRITICAL: {
        color: '#b91c1c',
        bg: '#fef2f2',
        border: '#fca5a5',
        label: { en: 'CRITICAL', hi: 'गंभीर', mr: 'तातडीचे' }
    },
    ACTION: {
        color: '#b45309',
        bg: '#fffbeb',
        border: '#fcd34d',
        label: { en: 'ACTION NEEDED', hi: 'कार्रवाई आवश्यक', mr: 'कृती आवश्यक' }
    },
    ADVISORY: {
        color: '#0369a1',
        bg: '#f0f9ff',
        border: '#7dd3fc',
        label: { en: 'ADVISORY', hi: 'सुझाव', mr: 'सल्ला' }
    },
    OPTIMAL: {
        color: '#15803d',
        bg: '#f0fdf4',
        border: '#86efac',
        label: { en: 'OPTIMAL', hi: 'सर्वोत्तम', mr: 'उत्तम' }
    }
};

export function pickLang(obj, lang = 'en') {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[lang] || obj.en || '';
}

function toFiniteNum(val) {
    if (val === null || val === undefined || val === '') return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
}

export function formatRecommendationSpeech(items, lang = 'en') {
    return items
        .map((item) => {
            const p = PRIORITY_META[item.priority]?.label?.[lang] || item.priority;
            const title = pickLang(item.title, lang);
            const action = pickLang(item.action, lang);
            return `${p}: ${title}. ${action}`;
        })
        .join(' ');
}

export function formatEventsSpeech(events, headerObj, lang = 'en') {
    const head = pickLang(headerObj, lang);
    const body = events
        .map((ev) => {
            const title = pickLang(ev.title, lang);
            const lines = Array.isArray(ev.details) ? ev.details : (ev.details?.[lang] || ev.details?.en || []);
            const hint = ev.actionHint ? pickLang(ev.actionHint, lang) : '';
            return `${title}. ${lines.join('. ')}${hint ? ` ${hint}` : ''}`;
        })
        .join(' ');
    return `${head}. ${body}`;
}

/**
 * 1. AIR & CLIMATE INTELLIGENCE
 */
export function buildAirIntelligence(telemetry, heatIndex, etData) {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const hasData = telemetry.node1Online || telemetry.isPreviousData;

    if (!hasData) {
        return {
            events: [
                {
                    time: nowTime,
                    icon: '',
                    level: 'high',
                    title: {
                        en: 'NODE 1 SENSOR CONNECTION LOST',
                        hi: 'नोड 1 सेंसर संपर्क टूटा',
                        mr: 'नोड १ सेन्सर संपर्क तुटला'
                    },
                    details: {
                        en: ['Node 1 (Atmospheric) is offline or unreachable.', 'No live temperature, humidity, or gas readings received.'],
                        hi: ['नोड 1 (वायुमंडलीय) ऑफ़लाइन है।', 'लाइव तापमान, आर्द्रता या गैस डेटा प्राप्त नहीं हो रहा है।'],
                        mr: ['नोड १ (वातावरणीय) ऑफलाईन आहे.', 'थेट तापमान, आर्द्रता किंवा गॅस माहिती मिळत नाही.']
                    },
                    actionHint: {
                        en: 'Check ESP32 power adapter, USB/Wi-Fi link, and reset Node 1.',
                        hi: 'ESP32 पावर सप्लाई, वाई-फाई कनेक्शन जाँचें और नोड 1 रीस्टार्ट करें।',
                        mr: 'ESP32 वीज पुरवठा व वाय-फाय तपासा आणि नोड १ पुन्हा सुरू करा.'
                    }
                }
            ],
            recommendations: [
                {
                    priority: 'CRITICAL',
                    title: { en: 'Restore Atmospheric Node 1 Connectivity', hi: 'वायुमंडलीय नोड 1 कनेक्शन बहाल करें', mr: 'नोड १ सेन्सर कनेक्शन पुन्हा जोडा' },
                    action: {
                        en: 'Verify 5V power supply and Wi-Fi signal strength near Node 1 so climate automation can resume.',
                        hi: 'नोड 1 की 5V पावर सप्लाई और वाई-फाई सिग्नल की जाँच करें ताकि स्वचालित जलवायु नियंत्रण फिर शुरू हो सके।',
                        mr: 'स्वयंचलित हवामान नियंत्रण सुरू राहण्यासाठी नोड १ चा ५V वीज पुरवठा आणि वाय-फाय सिग्नल तपासा.'
                    }
                }
            ]
        };
    }

    const temp = toFiniteNum(telemetry.temperature);
    const hum = toFiniteNum(telemetry.humidity);
    const lux = toFiniteNum(telemetry.lux);
    const hiVal = toFiniteNum(heatIndex);
    const et0 = toFiniteNum(etData?.et0);

    const events = [];
    const recs = [];

    if (telemetry.isPreviousData) {
        events.push({
            time: telemetry.lastSeenTime || nowTime,
            icon: '',
            level: 'medium',
            title: {
                en: 'DISPLAYING LAST SYNCED DATABASE TELEMETRY',
                hi: 'पिछला सिंक किया गया डेटाबेस डेटा दिखाया जा रहा है',
                mr: 'मागील जतन केलेला डेटाबेस सेन्सर डेटा दाखवत आहे'
            },
            details: {
                en: ['Live hardware stream paused; showing verified MongoDB snapshot.', `Last Sync: ${telemetry.lastSeenTime || 'Latest'}`],
                hi: ['लाइव हार्डवेयर स्ट्रीम रुकी है; सत्यापित डेटाबेस रिकॉर्ड दिखाया जा रहा है।', `अंतिम सिंक: ${telemetry.lastSeenTime || 'नवीनतम'}`],
                mr: ['थेट हार्डवेअर स्ट्रीम थांबली आहे; शेवटची सत्यापित नोंद दाखवत आहे.', `शेवटचे सिंक: ${telemetry.lastSeenTime || 'ताजे'}`]
            },
            actionHint: {
                en: 'Reconnect ESP32 bridge to resume 2-second live updates.',
                hi: '2-सेकंड लाइव अपडेट के लिए ESP32 ब्रिज पुनः जोड़ें।',
                mr: 'थेट अपडेटसाठी ESP32 ब्रिज पुन्हा जोडा.'
            }
        });
    }

    if (telemetry.gasDetected) {
        events.push({
            time: nowTime,
            icon: '',
            level: 'high',
            title: { en: 'CRITICAL: GAS / SMOKE DETECTED', hi: 'गंभीर: गैस / धुआँ पाया गया', mr: 'तातडीचा इशारा: गॅस किंवा धूर आढळला' },
            details: {
                en: ['MQ-2 combustible gas/smoke threshold exceeded.', 'Immediate ventilation and physical inspection required.'],
                hi: ['MQ-2 गैस/धुआँ सेंसर सीमा से ऊपर है।', 'तुरंत वेंटिलेशन चालू करें और स्थल का निरीक्षण करें।'],
                mr: ['MQ-2 गॅस/धूर सेन्सरची पातळी धोक्यापेक्षा जास्त आहे.', 'त्वरित वायुविजन सुरू करा आणि प्रत्यक्ष तपासणी करा.']
            },
            actionHint: {
                en: 'Open all greenhouse vents, switch on exhaust fans, and shut off nearby ignition sources.',
                hi: 'सभी वेंट खोलें, एग्जॉस्ट फैन चालू करें और पास के आग/बिजली के स्रोत बंद करें।',
                mr: 'सर्व खिडक्या/वेंट्स उघडा, एक्झॉस्ट फॅन सुरू करा आणि जवळचे ज्वलनशील स्रोत बंद करा.'
            }
        });
        recs.push({
            priority: 'CRITICAL',
            title: { en: 'Emergency Ventilation for Gas / Smoke', hi: 'गैस / धुएँ के लिए आपातकालीन वेंटिलेशन', mr: 'गॅस / धुरासाठी तातडीचे वायुविजन' },
            action: {
                en: 'Immediately open roof/side vents and inspect for crop-residue smoke, heater leak, or electrical short.',
                hi: 'तुरंत छत व साइड के वेंट खोलें और धुएँ, हीटर लीक या शॉर्ट-सर्किट की जाँच करें।',
                mr: 'त्वरित हरितगृहाचे वेंट्स उघडा आणि धूर, गळती किंवा शॉर्ट-सर्किटची तपासणी करा.'
            }
        });
    }

    if (temp !== null) {
        if (temp > 35) {
            events.push({
                time: nowTime,
                icon: '',
                level: 'high',
                title: { en: `HEAT STRESS ALERT (${temp.toFixed(1)}°C)`, hi: `अत्यधिक गर्मी अलर्ट (${temp.toFixed(1)}°C)`, mr: `उष्णता ताण इशारा (${temp.toFixed(1)}°C)` },
                details: {
                    en: [`Canopy temperature is ${(temp - 32).toFixed(1)}°C above optimal (20–32°C).`, hiVal ? `Feels-like Heat Index: ${hiVal}°C.` : 'Pollen viability and leaf turgor at risk.'],
                    hi: [`तापमान सर्वोत्तम सीमा (20–32°C) से ${(temp - 32).toFixed(1)}°C अधिक है।`, hiVal ? `हीट इंडेक्स: ${hiVal}°C।` : 'परागकण और पत्तियों पर गर्मी का दबाव है।'],
                    mr: [`तापमान योग्य मर्यादेपेक्षा (20–32°C) ${(temp - 32).toFixed(1)}°C जास्त आहे.`, hiVal ? `उष्णता निर्देशांक: ${hiVal}°C.` : 'फुले गळणे व पाने कोमेजण्याचा धोका आहे.']
                },
                actionHint: {
                    en: 'Deploy 50% shade-net and run 3-minute cooling foggers.',
                    hi: '50% शेड-नेट लगाएं और 3 मिनट के लिए कूलिंग फॉगर चलाएं।',
                    mr: '५०% शेड-नेट लावा आणि ३ मिनिटे कूलिंग फॉगर चालवा.'
                }
            });
            recs.push({
                priority: 'ACTION',
                title: { en: `Reduce Heat Stress (${temp.toFixed(1)}°C)`, hi: `गर्मी का तनाव कम करें (${temp.toFixed(1)}°C)`, mr: `उष्णतेचा ताण कमी करा (${temp.toFixed(1)}°C)` },
                action: {
                    en: 'Pull 50% green shade-net, increase exhaust airflow, and trigger short overhead misting cycles to bring canopy below 32°C.',
                    hi: '50% शेड-नेट खींचें, एग्जॉस्ट फैन तेज करें और तापमान 32°C से नीचे लाने के लिए हल्का मिस्टिंग छिड़काव करें।',
                    mr: '५०% हिरवे शेड-नेट ओढा, वायुविजन वाढवा आणि तापमान ३२°C खाली आणण्यासाठी हलके फॉगिंग करा.'
                }
            });
        } else if (temp < 15) {
            events.push({
                time: nowTime,
                icon: '',
                level: 'medium',
                title: { en: `COLD STRESS WATCH (${temp.toFixed(1)}°C)`, hi: `ठंड का तनाव अलर्ट (${temp.toFixed(1)}°C)`, mr: `थंडीचा ताण इशारा (${temp.toFixed(1)}°C)` },
                details: {
                    en: ['Temperature dropped below 15°C optimal threshold.', 'Root nutrient uptake slows under cold nights.'],
                    hi: ['तापमान 15°C की न्यूनतम सीमा से नीचे चला गया है।', 'ठंडी रातों में जड़ों का पोषक तत्व अवशोषण धीमा हो जाता है।'],
                    mr: ['तापमान १५°C च्या खाली गेले आहे.', 'थंड हवामानात मुळांद्वारे अन्नद्रव्य शोषण मंदावते.']
                },
                actionHint: {
                    en: 'Close side curtains before sunset and avoid late-evening watering.',
                    hi: 'सूर्यास्त से पहले साइड पर्दे बंद करें और शाम को सिंचाई से बचें।',
                    mr: 'सूर्यास्तापूर्वी बाजूचे पडदे बंद करा आणि सायंकाळी पाणी देणे टाळा.'
                }
            });
            recs.push({
                priority: 'ACTION',
                title: { en: `Protect Crops from Cold (${temp.toFixed(1)}°C)`, hi: `फसलों को ठंड से बचाएं (${temp.toFixed(1)}°C)`, mr: `पिकांचे थंडीपासून संरक्षण करा (${temp.toFixed(1)}°C)` },
                action: {
                    en: 'Close greenhouse side curtains at dusk, mulch root zone with dry straw, and shift irrigation to mid-morning.',
                    hi: 'शाम को पर्दे बंद रखें, जड़ों पर सूखी घास की मल्चिंग करें और सिंचाई सुबह 10 बजे करें।',
                    mr: 'सायंकाळी पडदे बंद ठेवा, मुळांजवळ वाळलेल्या गवताचे आच्छादन करा आणि सिंचन सकाळी करा.'
                }
            });
        } else {
            recs.push({
                priority: 'OPTIMAL',
                title: { en: `Temperature Ideal (${temp.toFixed(1)}°C)`, hi: `तापमान सर्वोत्तम है (${temp.toFixed(1)}°C)`, mr: `तापमान उत्तम आहे (${temp.toFixed(1)}°C)` },
                action: {
                    en: 'Canopy temperature is inside the 20–32°C sweet spot for strong photosynthesis and fruit set.',
                    hi: 'तापमान 20–32°C की सर्वोत्तम सीमा में है, जो प्रकाश संश्लेषण और फल बनने के लिए उत्तम है।',
                    mr: 'तापमान २०–३२°C या आदर्श मर्यादेत असून पिकाच्या वाढीसाठी आणि फळधारणेसाठी उत्तम आहे.'
                }
            });
        }
    }

    if (hum !== null) {
        if (hum > 80) {
            events.push({
                time: nowTime,
                icon: '',
                level: 'medium',
                title: { en: `HIGH HUMIDITY — FUNGAL RISK (${hum.toFixed(0)}%)`, hi: `उच्च आर्द्रता — फफूंद जोखिम (${hum.toFixed(0)}%)`, mr: `जास्त आर्द्रता — बुरशीचा धोका (${hum.toFixed(0)}%)` },
                details: {
                    en: ['Humidity exceeds 80%; leaf wetness promotes Late Blight & Powdery Mildew.'],
                    hi: ['आर्द्रता 80% से अधिक है; पत्तियों पर नमी से झुलसा और चूर्णिल आसिता रोग का खतरा बढ़ता है।'],
                    mr: ['आर्द्रता ८०% पेक्षा जास्त आहे; पानांवरील ओलाव्यामुळे करपा व भुरी रोगाचा धोका वाढतो.']
                },
                actionHint: {
                    en: 'Run circulation fans, pause misting, and inspect lower leaves.',
                    hi: 'एयर सर्कुलेशन फैन चलाएं, मिस्टिंग रोकें और निचली पत्तियाँ जाँचें।',
                    mr: 'हवा खेळती ठेवा, फॉगिंग थांबवा आणि खालच्या पानांची तपासणी करा.'
                }
            });
            recs.push({
                priority: 'ACTION',
                title: { en: `Prevent Fungal Outbreak (${hum.toFixed(0)}% RH)`, hi: `फफूंद रोग से बचाव करें (${hum.toFixed(0)}% RH)`, mr: `बुरशीजन्य रोगापासून संरक्षण करा (${hum.toFixed(0)}% RH)` },
                action: {
                    en: 'Increase cross-ventilation, stop overhead misting, and apply preventive Trichoderma viride (5g/L) if humidity stays >80% for 6+ hours.',
                    hi: 'हवा का प्रवाह बढ़ाएं, ऊपर से छिड़काव बंद करें और 6+ घंटे उच्च नमी रहने पर ट्राइकोडर्मा विरिडी (5g/L) का छिड़काव करें।',
                    mr: 'हवा खेळती ठेवा, वरून फवारणी बंद करा आणि ६ तासांपेक्षा जास्त आर्द्रता राहिल्यास ट्रायकोडर्मा (५ ग्रॅम/लिटर) फवारा.'
                }
            });
        } else if (hum < 35) {
            recs.push({
                priority: 'ADVISORY',
                title: { en: `Low Humidity / Dry Air (${hum.toFixed(0)}% RH)`, hi: `कम आर्द्रता / शुष्क हवा (${hum.toFixed(0)}% RH)`, mr: `कमी आर्द्रता / कोरडी हवा (${hum.toFixed(0)}% RH)` },
                action: {
                    en: 'Dry air accelerates transpiration and spider-mite spread. Pulse foggers for 2 minutes or wet greenhouse pathways.',
                    hi: 'शुष्क हवा से वाष्पोत्सर्जन और माइट्स बढ़ते हैं। 2 मिनट फॉगर चलाएं या रास्तों पर पानी छिड़कें।',
                    mr: 'कोरड्या हवेमुळे बाष्पीभवन व कोळी किडीचा प्रादुर्भाव वाढतो. २ मिनिटे फॉगर चालवा किंवा वाटांवर पाणी शिंपडा.'
                }
            });
        }
    }

    if (telemetry.rainDetected) {
        events.push({
            time: nowTime,
            icon: '',
            level: 'medium',
            title: { en: 'ACTIVE RAINFALL DETECTED', hi: 'वर्षा का पता चला', mr: 'पाऊस सुरू झाल्याची नोंद' },
            details: {
                en: ['Rain sensor triggered. Pause open-field drip cycles to avoid waterlogging.'],
                hi: ['वर्षा सेंसर सक्रिय हुआ। जलभराव से बचने के लिए खुली सिंचाई रोकें।'],
                mr: ['पाऊस सेन्सर सक्रिय झाला आहे. पाणी साचू नये म्हणून ठिबक सिंचन तात्पुरते थांबवा.']
            },
            actionHint: {
                en: 'Close top vents and check field drainage channels.',
                hi: 'ऊपरी वेंट बंद करें और जल निकासी नालियाँ जाँचें।',
                mr: 'वरील वेंट्स बंद करा आणि शेतातील पाणी निचऱ्याचे मार्ग तपासा.'
            }
        });
        recs.push({
            priority: 'ADVISORY',
            title: { en: 'Pause Irrigation & Close Roof Louvers', hi: 'सिंचाई रोकें और छत के वेंट बंद करें', mr: 'सिंचन थांबवा आणि छताचे वेंट्स बंद करा' },
            action: {
                en: 'Active rain detected. Defer scheduled fertigation and check perimeter drains to protect roots from waterlogging.',
                hi: 'बारिश हो रही है। निर्धारित सिंचाई टालें और जड़ों को जलभराव से बचाने के लिए नालियाँ साफ रखें।',
                mr: 'पाऊस सुरू आहे. नियोजित सिंचन पुढे ढकला आणि मुळांजवळ पाणी साचू नये म्हणून निचरा तपासा.'
            }
        });
    }

    if (lux !== null && lux < 150) {
        recs.push({
            priority: 'ADVISORY',
            title: { en: `Low Canopy Light (${lux.toFixed(0)} lux)`, hi: `कम प्रकाश तीव्रता (${lux.toFixed(0)} लक्स)`, mr: `कमी प्रकाश तीव्रता (${lux.toFixed(0)} लक्स)` },
            action: {
                en: 'Keep Grow Light in AUTO mode to supplement photosynthesis during cloudy or low-light periods.',
                hi: 'कम रोशनी या बादल के समय प्रकाश संश्लेषण के लिए ग्रो लाइट को AUTO मोड में रखें।',
                mr: 'ढगाळ हवामानात किंवा कमी प्रकाशात प्रकाश संश्लेषणासाठी ग्रो लाईट AUTO मोडवर ठेवा.'
            }
        });
    }

    if (et0 !== null && et0 > 4.5) {
        recs.push({
            priority: 'ADVISORY',
            title: { en: `High Water Loss Rate (ET₀: ${et0} mm/day)`, hi: `उच्च वाष्पोत्सर्जन हानि (ET₀: ${et0} mm/दिन)`, mr: `जास्त बाष्पोत्सर्जन हानी (ET₀: ${et0} मिमी/दिन)` },
            action: {
                en: `Crops are losing ~${et0} mm/day of moisture. Increase drip runtime by 15–20% early morning to avoid wilting.`,
                hi: `फसलें प्रतिदिन ~${et0} मिमी नमी खो रही हैं। मुरझाने से बचाने के लिए सुबह ड्रिप सिंचाई 15–20% बढ़ाएं।`,
                mr: `पिकांमधून दररोज ~${et0} मिमी ओलावा कमी होत आहे. पीक कोमेजू नये म्हणून सकाळचे ठिबक सिंचन १५–२०% वाढवा.`
            }
        });
    }

    events.push({
        time: nowTime,
        icon: '',
        level: 'positive',
        title: {
            en: telemetry.isPreviousData ? 'DATABASE HISTORICAL SYNC ACTIVE' : 'NODE 1 TELEMETRY STREAMING LIVE',
            hi: telemetry.isPreviousData ? 'डेटाबेस सिंक सक्रिय है' : 'नोड 1 लाइव टेलीमेट्री सक्रिय',
            mr: telemetry.isPreviousData ? 'डेटाबेस सिंक सक्रिय आहे' : 'नोड १ सेन्सर डेटा थेट सुरू आहे'
        },
        details: {
            en: [
                `Temp: ${temp !== null ? temp + '°C' : 'N/A'} | Humidity: ${hum !== null ? hum + '%' : 'N/A'}`,
                `Light: ${lux !== null ? lux + ' lux' : 'N/A'} | Gas: ${telemetry.gasDetected ? 'ALERT' : 'CLEAR'}`
            ],
            hi: [
                `तापमान: ${temp !== null ? temp + '°C' : 'N/A'} | आर्द्रता: ${hum !== null ? hum + '%' : 'N/A'}`,
                `प्रकाश: ${lux !== null ? lux + ' लक्स' : 'N/A'} | गैस: ${telemetry.gasDetected ? 'चेतावनी' : 'स्वच्छ'}`
            ],
            mr: [
                `तापमान: ${temp !== null ? temp + '°C' : 'उपलब्ध नाही'} | आर्द्रता: ${hum !== null ? hum + '%' : 'उपलब्ध नाही'}`,
                `प्रकाश: ${lux !== null ? lux + ' लक्स' : 'उपलब्ध नाही'} | गॅस: ${telemetry.gasDetected ? 'इशारा' : 'स्वच्छ'}`
            ]
        }
    });

    if (recs.length === 0) {
        recs.push({
            priority: 'OPTIMAL',
            title: { en: 'All Atmospheric Parameters Optimal', hi: 'सभी वायुमंडलीय पैरामीटर सर्वोत्तम हैं', mr: 'सर्व हवामान घटक उत्तम आहेत' },
            action: {
                en: 'Climate, air safety, and lighting are balanced. Keep automated schedules active.',
                hi: 'जलवायु, वायु सुरक्षा और प्रकाश संतुलित हैं। स्वचालित शेड्यूल चालू रखें।',
                mr: 'हवामान, हवेची शुद्धता आणि प्रकाश संतुलित आहेत. स्वयंचलित वेळापत्रक सुरू ठेवा.'
            }
        });
    }

    return { events, recommendations: recs };
}

/**
 * 2. WATER QUALITY INTELLIGENCE
 */
export function buildWaterIntelligence(telemetry) {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const hasData = telemetry.node2Online || telemetry.isPreviousData;

    if (!hasData) {
        return {
            events: [
                {
                    time: nowTime,
                    icon: '',
                    level: 'high',
                    title: { en: 'NODE 2 WATER NODE OFFLINE', hi: 'नोड 2 जल सेंसर ऑफ़लाइन', mr: 'नोड २ पाणी सेन्सर ऑफलाईन' },
                    details: {
                        en: ['Node 2 (pH, TDS, Turbidity, Pump) is unreachable.'],
                        hi: ['नोड 2 (पीएच, टीडीएस, टर्बिडिटी, पंप) से संपर्क नहीं हो रहा है।'],
                        mr: ['नोड २ (पीएच, टीडीएस, गढूळपणा, पंप) शी संपर्क होत नाही.']
                    },
                    actionHint: {
                        en: 'Check Node 2 power and Wi-Fi link.',
                        hi: 'नोड 2 की पावर और वाई-फाई कनेक्शन जाँचें।',
                        mr: 'नोड २ चा वीज पुरवठा आणि वाय-फाय तपासा.'
                    }
                }
            ],
            recommendations: [
                {
                    priority: 'CRITICAL',
                    title: { en: 'Reconnect Water Quality Node 2', hi: 'जल गुणवत्ता नोड 2 पुनः जोड़ें', mr: 'पाणी गुणवत्ता नोड २ पुन्हा जोडा' },
                    action: {
                        en: 'Check ESP32 Node 2 power supply and probe wiring to restore pH/TDS monitoring.',
                        hi: 'पीएच/टीडीएस निगरानी फिर शुरू करने के लिए नोड 2 पावर और सेंसर वायरिंग जाँचें।',
                        mr: 'पीएच/टीडीएस निरीक्षण पुन्हा सुरू करण्यासाठी नोड २ ची वीज आणि सेन्सर वायरिंग तपासा.'
                    }
                }
            ]
        };
    }

    const ph = toFiniteNum(telemetry.ph);
    const tds = toFiniteNum(telemetry.tds);
    const turb = toFiniteNum(telemetry.turbidity);

    const events = [];
    const recs = [];

    if (telemetry.isPreviousData) {
        events.push({
            time: telemetry.lastSeenTime || nowTime,
            icon: '',
            level: 'medium',
            title: { en: 'DISPLAYING LAST SYNCED WATER TELEMETRY', hi: 'पिछला डेटाबेस जल डेटा दिखाया जा रहा है', mr: 'मागील जतन केलेली पाणी माहिती दाखवत आहे' },
            details: {
                en: [`Showing verified MongoDB snapshot from ${telemetry.lastSeenTime || 'Latest Sync'}.`],
                hi: [`${telemetry.lastSeenTime || 'नवीनतम सिंक'} का सत्यापित डेटाबेस रिकॉर्ड दिखाया जा रहा है।`],
                mr: [`${telemetry.lastSeenTime || 'शेवटच्या सिंक'} ची सत्यापित नोंद दाखवत आहे.`]
            }
        });
    }

    if (ph !== null) {
        if (ph >= 12.5 || ph <= 1.5) {
            events.push({
                time: nowTime,
                icon: '',
                level: 'high',
                title: { en: `EXTREME pH READING (${ph.toFixed(2)}) — CHECK PROBE`, hi: `अत्यधिक पीएच मान (${ph.toFixed(2)}) — प्रोब जाँचें`, mr: `अतिरेकी पीएच वाचन (${ph.toFixed(2)}) — सेन्सर तपासा` },
                details: {
                    en: ['Reading is pinned at sensor rail limit.', 'Probe may be dry, disconnected, or needs pH 7.0 buffer calibration.'],
                    hi: ['रीडिंग सेंसर की अधिकतम सीमा पर अटकी है।', 'प्रोब सूखा हो सकता है या pH 7.0 बफर से कैलिब्रेशन की आवश्यकता है।'],
                    mr: ['वाचन सेन्सरच्या अंतिम मर्यादेवर अडकले आहे.', 'प्रोब कोरडा किंवा डिस्कनेक्ट असू शकतो; pH 7.0 द्रावणाने कॅलिब्रेट करा.']
                },
                actionHint: {
                    en: 'Submerge pH probe in reservoir water and verify BNC connector.',
                    hi: 'पीएच प्रोब को पानी में डुबोएं और BNC कनेक्टर जाँचें।',
                    mr: 'पीएच प्रोब पाण्यात बुडवा आणि BNC कनेक्टर घट्ट बसवा.'
                }
            });
            recs.push({
                priority: 'CRITICAL',
                title: { en: `Inspect & Calibrate pH Probe (${ph.toFixed(2)})`, hi: `पीएच प्रोब की जाँच व कैलिब्रेशन करें (${ph.toFixed(2)})`, mr: `पीएच प्रोब तपासा आणि कॅलिब्रेट करा (${ph.toFixed(2)})` },
                action: {
                    en: 'A reading of ' + ph.toFixed(2) + ' indicates a dry or uncalibrated probe. Immerse probe in water and recalibrate with pH 7.0 / 4.0 buffers before adjusting tank chemistry.',
                    hi: ph.toFixed(2) + ' की रीडिंग सूखे या अन-कैलिब्रेटेड प्रोब का संकेत है। टैंक में कोई रसायन डालने से पहले प्रोब को पानी में डुबोकर pH 7.0 बफर से जाँचें।',
                    mr: ph.toFixed(2) + ' हे वाचन कोरड्या किंवा अनकॅलिब्रेटेड प्रोबचे लक्षण आहे. टाकीत कोणतेही रसायन टाकण्यापूर्वी प्रोब पाण्यात बुडवून pH 7.0 बफरने तपासा.'
                }
            });
        } else if (ph < 6.0) {
            events.push({
                time: nowTime,
                icon: '',
                level: 'high',
                title: { en: `ACIDIC WATER ALERT (pH ${ph.toFixed(2)})`, hi: `अम्लीय जल अलर्ट (pH ${ph.toFixed(2)})`, mr: `आम्लयुक्त पाणी इशारा (pH ${ph.toFixed(2)})` },
                details: {
                    en: ['pH below 6.0 locks out Calcium, Magnesium & Phosphorus uptake.'],
                    hi: ['6.0 से कम पीएच में कैल्शियम, मैग्नीशियम और फास्फोरस का अवशोषण रुक जाता है।'],
                    mr: ['६.० पेक्षा कमी पीएचमुळे कॅल्शियम, मॅग्नेशियम आणि फॉस्फरस शोषण थांबते.']
                },
                actionHint: {
                    en: 'Dose Potassium Bicarbonate or agricultural lime gradually to reach 6.5.',
                    hi: 'पीएच 6.5 तक लाने के लिए धीरे-धीरे कृषि चूना या पोटैशियम बाइकार्बोनेट मिलाएं।',
                    mr: 'पीएच ६.५ पर्यंत आणण्यासाठी हळूहळू कृषी चुना किंवा पोटॅशियम बायकार्बोनेट मिसळा.'
                }
            });
            recs.push({
                priority: 'ACTION',
                title: { en: `Raise Acidic Water pH (${ph.toFixed(2)} → 6.5)`, hi: `अम्लीय पानी का पीएच बढ़ाएं (${ph.toFixed(2)} → 6.5)`, mr: `आम्लयुक्त पाण्याचा पीएच वाढवा (${ph.toFixed(2)} → 6.5)` },
                action: {
                    en: 'Add pH-Up (potassium bicarbonate 0.5 g/10L) or agricultural lime, stir reservoir for 10 mins, and recheck until 6.3–7.0.',
                    hi: 'टैंक में पोटैशियम बाइकार्बोनेट (0.5g/10L) या कृषि चूना मिलाएं, 10 मिनट हिलाएं और 6.3–7.0 तक जाँचें।',
                    mr: 'टाकीत पोटॅशियम बायकार्बोनेट (०.५ ग्रॅम/१० लिटर) किंवा कृषी चुना मिसळा, १० मिनिटे ढवळा आणि ६.३–७.० पर्यंत तपासा.'
                }
            });
        } else if (ph > 7.5) {
            events.push({
                time: nowTime,
                icon: '',
                level: 'high',
                title: { en: `ALKALINE WATER ALERT (pH ${ph.toFixed(2)})`, hi: `क्षारीय जल अलर्ट (pH ${ph.toFixed(2)})`, mr: `क्षारीय पाणी इशारा (pH ${ph.toFixed(2)})` },
                details: {
                    en: ['pH above 7.5 causes Iron & Zinc chlorosis (yellowing of young leaves).'],
                    hi: ['7.5 से अधिक पीएच से आयरन और जिंक की कमी (नई पत्तियों का पीलापन) होती है।'],
                    mr: ['७.५ पेक्षा जास्त पीएचमुळे लोह व जस्ताची कमतरता (नवीन पाने पिवळी पडणे) होते.']
                },
                actionHint: {
                    en: 'Add food-grade citric acid (1–2 g/100L) to bring pH down to 6.5–7.0.',
                    hi: 'पीएच 6.5–7.0 लाने के लिए साइट्रिक एसिड (1–2g/100L) मिलाएं।',
                    mr: 'पीएच ६.५–७.० आणण्यासाठी सायट्रिक आम्ल (१–२ ग्रॅम/१०० लिटर) मिसळा.'
                }
            });
            recs.push({
                priority: 'ACTION',
                title: { en: `Lower Alkaline Water pH (${ph.toFixed(2)} → 6.8)`, hi: `क्षारीय पानी का पीएच कम करें (${ph.toFixed(2)} → 6.8)`, mr: `क्षारीय पाण्याचा पीएच कमी करा (${ph.toFixed(2)} → 6.8)` },
                action: {
                    en: 'Buffer reservoir with citric acid or organic jeevamrut/compost tea to prevent iron lock-out and drip emitter scaling.',
                    hi: 'आयरन की कमी और ड्रिप स्केलिंग रोकने के लिए साइट्रिक एसिड या जीवामृत मिलाकर पीएच 6.5–7.0 करें।',
                    mr: 'लोह कमतरता व ठिबक नळ्यांतील क्षार रोखण्यासाठी सायट्रिक आम्ल किंवा जीवामृत वापरून पीएच ६.५–७.० करा.'
                }
            });
        } else {
            recs.push({
                priority: 'OPTIMAL',
                title: { en: `Water pH Balanced (${ph.toFixed(2)})`, hi: `पानी का पीएच संतुलित है (${ph.toFixed(2)})`, mr: `पाण्याचा पीएच संतुलित आहे (${ph.toFixed(2)})` },
                action: {
                    en: 'pH is in the ideal 6.0–7.5 window for maximum NPK and micronutrient absorption.',
                    hi: 'पीएच 6.0–7.5 की आदर्श सीमा में है, जिससे सभी पोषक तत्व आसानी से अवशोषित होते हैं।',
                    mr: 'पीएच ६.०–७.५ या आदर्श मर्यादेत असल्याने सर्व अन्नद्रव्ये मुळांना सहज मिळतात.'
                }
            });
        }
    }

    if (tds !== null) {
        if (tds > 1000) {
            events.push({
                time: nowTime,
                icon: '',
                level: 'high',
                title: { en: `HIGH SALINITY / TDS (${tds} ppm)`, hi: `उच्च लवणता / टीडीएस (${tds} ppm)`, mr: `जास्त क्षारता / टीडीएस (${tds} ppm)` },
                details: {
                    en: ['TDS exceeds 1000 ppm; risk of root osmotic burn & leaf tip scorching.'],
                    hi: ['टीडीएस 1000 ppm से अधिक है; जड़ों के जलने और पत्तियों के किनारे सूखने का खतरा है।'],
                    mr: ['टीडीएस १००० ppm पेक्षा जास्त आहे; मुळांना क्षाराचा धक्का बसण्याचा धोका आहे.']
                },
                actionHint: {
                    en: 'Dilute tank with 30% fresh low-TDS water and flush drip lines.',
                    hi: 'टैंक में 30% ताजा पानी मिलाएं और ड्रिप लाइन फ्लश करें।',
                    mr: 'टाकीत ३०% ताजे गोडे पाणी मिसळा आणि ठिबक नळ्या फ्लश करा.'
                }
            });
            recs.push({
                priority: 'ACTION',
                title: { en: `Dilute High-Salt Reservoir (${tds} ppm)`, hi: `उच्च क्षार टैंक को पतला करें (${tds} ppm)`, mr: `जास्त क्षाराचे पाणी सौम्य करा (${tds} ppm)` },
                action: {
                    en: 'Top up reservoir with fresh rainwater/RO water to bring TDS into 400–800 ppm and prevent root burn.',
                    hi: 'जड़ों को बचाने के लिए टैंक में ताजा पानी मिलाकर टीडीएस 400–800 ppm के बीच लाएं।',
                    mr: 'मुळांचे रक्षण करण्यासाठी टाकीत ताजे पाणी मिसळून टीडीएस ४००–८०० ppm दरम्यान आणा.'
                }
            });
        } else if (tds < 150) {
            recs.push({
                priority: 'ADVISORY',
                title: { en: `Very Low Dissolved Nutrients (${tds} ppm)`, hi: `कम घुलित पोषक तत्व (${tds} ppm)`, mr: `कमी अन्नद्रव्य प्रमाण (${tds} ppm)` },
                action: {
                    en: 'Water is very soft (or TDS probe is out of water). For active fruiting crops, enrich fertigation with balanced 19:19:19 NPK or Jeevamrut.',
                    hi: 'पानी में खनिज बहुत कम हैं (या टीडीएस प्रोब पानी से बाहर है)। फसल के लिए संतुलित 19:19:19 NPK या जीवामृत जोड़ें।',
                    mr: 'पाण्यात क्षार खूप कमी आहेत (किंवा टीडीएस सेन्सर पाण्याबाहेर आहे). पिकासाठी १९:१९:१९ खत किंवा जीवामृत वापरा.'
                }
            });
        }
    }

    if (turb !== null && turb > 5.0) {
        recs.push({
            priority: 'ACTION',
            title: { en: `High Water Turbidity (${turb} NTU)`, hi: `पानी अधिक गंदला है (${turb} NTU)`, mr: `पाणी जास्त गढूळ आहे (${turb} NTU)` },
            action: {
                en: 'Backwash the 120-mesh disc/screen filter immediately to prevent drip emitter clogging.',
                hi: 'ड्रिप एमिटर को जाम होने से बचाने के लिए 120-मेश डिस्क/स्क्रीन फिल्टर तुरंत साफ करें।',
                mr: 'ठिबक तोट्या बंद होऊ नयेत म्हणून १२०-मेश डिस्क फिल्टर त्वरित स्वच्छ करा.'
            }
        });
    }

    if (telemetry.pumpState === 'ON') {
        events.push({
            time: nowTime,
            icon: '',
            level: 'positive',
            title: { en: 'DC IRRIGATION PUMP RUNNING', hi: 'डीसी सिंचाई पंप चल रहा है', mr: 'डीसी सिंचन पंप सुरू आहे' },
            details: {
                en: ['Irrigation relay is active. Monitoring reservoir flow and soil saturation.'],
                hi: ['सिंचाई रिले सक्रिय है। पानी के प्रवाह और मिट्टी की नमी की निगरानी जारी है।'],
                mr: ['सिंचन रिले सुरू आहे. पाण्याचा प्रवाह आणि मातीतील ओलाव्याचे निरीक्षण सुरू आहे.']
            }
        });
    }

    events.push({
        time: nowTime,
        icon: '',
        level: 'positive',
        title: {
            en: telemetry.isPreviousData ? 'DATABASE HISTORICAL SYNC ACTIVE' : 'NODE 2 TELEMETRY STREAMING LIVE',
            hi: telemetry.isPreviousData ? 'डेटाबेस सिंक सक्रिय है' : 'नोड 2 लाइव टेलीमेट्री सक्रिय',
            mr: telemetry.isPreviousData ? 'डेटाबेस सिंक सक्रिय आहे' : 'नोड २ सेन्सर डेटा थेट सुरू आहे'
        },
        details: {
            en: [`pH: ${ph !== null ? ph.toFixed(2) : 'N/A'} | TDS: ${tds !== null ? tds + ' ppm' : 'N/A'} | Turbidity: ${turb !== null ? turb + ' NTU' : 'N/A'}`],
            hi: [`पीएच: ${ph !== null ? ph.toFixed(2) : 'N/A'} | टीडीएस: ${tds !== null ? tds + ' ppm' : 'N/A'} | गंदलापन: ${turb !== null ? turb + ' NTU' : 'N/A'}`],
            mr: [`पीएच: ${ph !== null ? ph.toFixed(2) : 'उपलब्ध नाही'} | टीडीएस: ${tds !== null ? tds + ' ppm' : 'उपलब्ध नाही'} | गढूळपणा: ${turb !== null ? turb + ' NTU' : 'उपलब्ध नाही'}`]
        }
    });

    return { events, recommendations: recs };
}

/**
 * 3. PLANT HEALTH & SOIL INTELLIGENCE
 */
export function buildPlantIntelligence(sensorData, aiResult, waterloggingData) {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const moist = sensorData?.soil_moisture ?? sensorData?.moisture ?? null;
    const moistNum = toFiniteNum(moist);
    const wlMoistNum = toFiniteNum(waterloggingData?.soil_moisture_percent);
    const isRaining = Boolean(sensorData?.rain_detected || sensorData?.rainDetected);

    const events = [];
    const recs = [];

    if (waterloggingData?.flood_risk_level && waterloggingData.flood_risk_level !== 'NONE') {
        events.push({
            time: nowTime,
            icon: '',
            level: waterloggingData.flood_risk_level === 'CRITICAL' ? 'high' : 'medium',
            title: {
                en: `${waterloggingData.flood_risk_level} WATERLOGGING / ROOT ROT RISK`,
                hi: `${waterloggingData.flood_risk_level === 'CRITICAL' ? 'गंभीर' : 'मध्यम'} जलभराव एवं जड़ सड़न जोखिम`,
                mr: `${waterloggingData.flood_risk_level === 'CRITICAL' ? 'तातडीचा' : 'मध्यम'} पाणी साचण्याचा आणि मूळकुजव्याचा धोका`
            },
            details: {
                en: [`Soil Moisture: ${(moistNum ?? wlMoistNum) !== null ? `${moistNum ?? wlMoistNum}%` : 'N/A'} | Rain: ${isRaining ? 'Active' : 'None'}`],
                hi: [`मिट्टी की नमी: ${(moistNum ?? wlMoistNum) !== null ? `${moistNum ?? wlMoistNum}%` : 'N/A'} | वर्षा: ${isRaining ? 'सक्रिय' : 'नहीं'}`],
                mr: [`मातीतील ओलावा: ${(moistNum ?? wlMoistNum) !== null ? `${moistNum ?? wlMoistNum}%` : 'उपलब्ध नाही'} | पाऊस: ${isRaining ? 'सुरू' : 'नाही'}`]
            },
            actionHint: {
                en: 'Halt irrigation, open drainage trenches, and apply Trichoderma drench after draining.',
                hi: 'सिंचाई बंद करें, जल निकासी नालियाँ खोलें और पानी निकलने के बाद ट्राइकोडर्मा ड्रेंचिंग करें।',
                mr: 'सिंचन बंद करा, निचऱ्याचे चर मोकळे करा आणि पाणी निघाल्यावर ट्रायकोडर्मा आळवणी करा.'
            }
        });
    }

    if (aiResult && aiResult.disease_name && !/healthy|no disease|normal/i.test(aiResult.disease_name)) {
        const conf = aiResult.confidence_score ?? '--';
        events.push({
            time: nowTime,
            icon: '',
            level: 'high',
            title: {
                en: `AI DISEASE DETECTED: ${aiResult.disease_name.toUpperCase()} (${conf}%)`,
                hi: `एआई रोग पहचान: ${aiResult.disease_name} (${conf}%)`,
                mr: `एआय रोग निदान: ${aiResult.disease_name} (${conf}%)`
            },
            details: {
                en: [aiResult.treatment_advice || 'Inspect affected leaves and isolate symptomatic foliage.'],
                hi: [aiResult.treatment_advice || 'प्रभावित पत्तियों की जाँच करें और संक्रमित पत्तियों को अलग करें।'],
                mr: [aiResult.treatment_advice || 'प्रभावित पानांची तपासणी करा आणि रोगग्रस्त पाने वेगळी करा.']
            }
        });
        recs.push({
            priority: 'CRITICAL',
            title: { en: `Treat ${aiResult.disease_name}`, hi: `${aiResult.disease_name} का उपचार करें`, mr: `${aiResult.disease_name} वर उपचार करा` },
            action: {
                en: aiResult.treatment_advice || 'Prune heavily infected leaves, avoid evening overhead watering, and spray Neem oil (2%) or Copper Oxychloride (2.5 g/L).',
                hi: 'संक्रमित पत्तियों को हटाएं, शाम को ऊपर से पानी न दें और नीम तेल (2%) या कॉपर ऑक्सीक्लोराइड (2.5g/L) का छिड़काव करें।',
                mr: 'जास्त रोगग्रस्त पाने काढून टाका, सायंकाळी वरून पाणी देऊ नका आणि २% निंबोळी तेल किंवा कॉपर ऑक्सिक्लोराईड (२.५ ग्रॅम/लिटर) फवारा.'
            }
        });
    }

    if (moistNum !== null) {
        if (moistNum < 30) {
            events.push({
                time: nowTime,
                icon: '',
                level: 'high',
                title: { en: `LOW SOIL MOISTURE (${moistNum}%) — DROUGHT STRESS`, hi: `कम मिट्टी नमी (${moistNum}%) — सूखा तनाव`, mr: `कमी मातीतील ओलावा (${moistNum}%) — पाण्याचा ताण` },
                details: {
                    en: ['Root zone moisture is critically below 40% target.'],
                    hi: ['जड़ क्षेत्र की नमी 40% लक्ष्य से काफी नीचे है।'],
                    mr: ['मुळांजवळील ओलावा ४०% मर्यादेपेक्षा खूप कमी झाला आहे.']
                },
                actionHint: {
                    en: 'Start DC irrigation pump for 10–15 minutes immediately.',
                    hi: 'तुरंत 10–15 मिनट के लिए सिंचाई पंप चालू करें।',
                    mr: 'त्वरित १०–१५ मिनिटांसाठी सिंचन पंप सुरू करा.'
                }
            });
            recs.push({
                priority: 'CRITICAL',
                title: { en: `Irrigate Immediately (Soil ${moistNum}%)`, hi: `तुरंत सिंचाई करें (नमी ${moistNum}%)`, mr: `त्वरित सिंचन करा (ओलावा ${moistNum}%)` },
                action: {
                    en: 'Soil is dry. Run drip irrigation until moisture returns to 55–65%, and add organic straw mulch to retain water.',
                    hi: 'मिट्टी सूखी है। नमी 55–65% तक आने तक ड्रिप सिंचाई चलाएं और मल्चिंग करें।',
                    mr: 'माती कोरडी आहे. ओलावा ५५–६५% होईपर्यंत ठिबक सिंचन चालवा आणि आच्छादन करा.'
                }
            });
        } else if (moistNum > 85) {
            recs.push({
                priority: 'ACTION',
                title: { en: `Soil Oversaturated (${moistNum}%) — Pause Irrigation`, hi: `मिट्टी अधिक गीली (${moistNum}%) — सिंचाई रोकें`, mr: `मातीत अतिओलावा (${moistNum}%) — सिंचन थांबवा` },
                action: {
                    en: 'Root oxygen drops above 85% moisture, inviting Pythium/Fusarium root rot. Keep pump OFF until moisture falls below 70% (also verify soil probe is not shorted).',
                    hi: '85% से अधिक नमी पर जड़ों को ऑक्सीजन कम मिलती है। नमी 70% से नीचे आने तक पंप बंद रखें और सेंसर प्रोब जाँचें।',
                    mr: '८५% पेक्षा जास्त ओलाव्यामुळे मुळांना ऑक्सिजन कमी पडतो व मूळकुजवा होतो. ओलावा ७०% खाली येईपर्यंत पंप बंद ठेवा व सेन्सर तपासा.'
                }
            });
        } else {
            recs.push({
                priority: 'OPTIMAL',
                title: { en: `Root-Zone Moisture Balanced (${moistNum}%)`, hi: `जड़ क्षेत्र की नमी संतुलित है (${moistNum}%)`, mr: `मुळांजवळील ओलावा संतुलित आहे (${moistNum}%)` },
                action: {
                    en: 'Soil moisture is in the healthy 40–75% band. Continue scheduled morning fertigation and bi-weekly Jeevamrut drench.',
                    hi: 'मिट्टी की नमी 40–75% की स्वस्थ सीमा में है। नियमित सुबह सिंचाई और पाक्षिक जीवामृत जारी रखें।',
                    mr: 'मातीतील ओलावा ४०–७५% या उत्तम मर्यादेत आहे. सकाळचे नियमित सिंचन आणि दर १५ दिवसांनी जीवामृत सुरू ठेवा.'
                }
            });
        }
    }

    recs.push({
        priority: 'ADVISORY',
        title: { en: 'Preventive Canopy & Bio-Fertilizer Care', hi: 'निवारक पर्ण एवं जैव-उर्वरक देखभाल', mr: 'प्रतिबंधात्मक पीक व जैव-खत काळजी' },
        action: {
            en: 'Apply 200L/acre Jeevamrut or 1% humic + seaweed foliar spray every 15 days in early morning for strong chlorophyll and disease resistance.',
            hi: 'मजबूत क्लोरोफिल और रोग प्रतिरोधक क्षमता के लिए हर 15 दिन में सुबह जीवामृत या सीवीड अर्क का छिड़काव करें।',
            mr: 'चांगल्या हरितद्रव्यासाठी आणि रोगप्रतिकारक शक्तीसाठी दर १५ दिवसांनी सकाळी जीवामृत किंवा सीवीड अर्काची फवारणी करा.'
        }
    });

    if (events.length === 0) {
        events.push({
            time: nowTime,
            icon: '',
            level: 'positive',
            title: { en: 'CANOPY & ROOT ZONE MONITORING NOMINAL', hi: 'कैनोपी एवं जड़ क्षेत्र निगरानी सामान्य', mr: 'पीक आणि मुळांचे निरीक्षण सामान्य आहे' },
            details: {
                en: [`Soil Moisture: ${moistNum !== null ? moistNum + '%' : 'N/A'}`, 'No acute physiological stress or fungal lesions detected.'],
                hi: [`मिट्टी की नमी: ${moistNum !== null ? moistNum + '%' : 'N/A'}`, 'कोई गंभीर रोग या तनाव नहीं पाया गया।'],
                mr: [`मातीतील ओलावा: ${moistNum !== null ? moistNum + '%' : 'उपलब्ध नाही'}`, 'कोणताही गंभीर रोग किंवा ताण आढळला नाही.']
            }
        });
    }

    return { events, recommendations: recs };
}

/**
 * 4. PEST BIO-SECURITY INTELLIGENCE
 */
export function buildPestIntelligence(pestName, pestCount, severity, confidence) {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const count = toFiniteNum(pestCount) ?? 0;
    const sev = (severity || 'LOW').toUpperCase();
    const events = [];
    const recs = [];

    if (count > 0 && pestName && !/no pest/i.test(pestName)) {
        events.push({
            time: nowTime,
            icon: '',
            level: sev === 'HIGH' || sev === 'CRITICAL' ? 'high' : 'medium',
            title: {
                en: `ACTIVE PEST ALERT: ${pestName.toUpperCase()} (×${count}, ${sev})`,
                hi: `सक्रिय कीट अलर्ट: ${pestName} (संख्या ${count}, ${sev})`,
                mr: `सक्रिय कीड इशारा: ${pestName} (संख्या ${count}, ${sev})`
            },
            details: {
                en: [`AI Vision Confidence: ${confidence || '--'}`, 'Targeted Integrated Pest Management (IPM) action advised.'],
                hi: [`एआई विश्वसनीयता: ${confidence || '--'}`, 'तुरंत एकीकृत कीट प्रबंधन (IPM) उपाय अपनाएं।'],
                mr: [`एआय अचूकता: ${confidence || '--'}`, 'त्वरित एकात्मिक कीड व्यवस्थापन (IPM) उपाययोजना करा.']
            },
            actionHint: {
                en: 'Spray 2% Azadirachtin (Neem Oil) + mild soap in late evening after pollinators leave.',
                hi: 'शाम को परागण कीटों के जाने के बाद 2% नीम तेल (एज़ाडिरेक्टिन) का छिड़काव करें।',
                mr: 'सायंकाळी मधमाश्या गेल्यावर २% निंबोळी तेल (अ‍ॅझाडिरेक्टिन) ची फवारणी करा.'
            }
        });

        recs.push({
            priority: sev === 'HIGH' || sev === 'CRITICAL' ? 'CRITICAL' : 'ACTION',
            title: { en: `Targeted Organic Control for ${pestName}`, hi: `${pestName} के लिए लक्षित जैविक नियंत्रण`, mr: `${pestName} साठी जैविक कीड नियंत्रण` },
            action: {
                en: `Spray cold-pressed Neem Oil (3–5 ml/L) + 1 ml/L natural soap emulsifier on leaf undersides after 5 PM. Repeat in 5 days if count stays above threshold.`,
                hi: `शाम 5 बजे के बाद पत्तियों की निचली सतह पर नीम तेल (3–5 ml/L) का छिड़काव करें। यदि कीट बने रहें तो 5 दिन बाद दोहराएं।`,
                mr: `सायंकाळी ५ नंतर पानांच्या खालच्या बाजूला निंबोळी तेल (३–५ मिली/लिटर) फवारा. कीड राहिल्यास ५ दिवसांनी पुन्हा फवारणी करा.`
            }
        });

        recs.push({
            priority: 'ADVISORY',
            title: { en: 'Deploy Mechanical & Biological Traps', hi: 'यांत्रिक और जैविक जाल लगाएं', mr: 'चिकट सापळे आणि मित्र कीटक वापरा' },
            action: {
                en: 'Install 8–10 yellow sticky traps (whiteflies/aphids) and blue traps (thrips) per 1,000 sq ft, and conserve Ladybird beetles.',
                hi: 'प्रति 1,000 वर्ग फुट में 8–10 पीले चिपचिपे जाल (सफेद मक्खी/माहू) और नीले जाल (थ्रिप्स) लगाएं।',
                mr: 'दर १,००० चौ.फूट जागेत ८–१० पिवळे चिकट सापळे (पांढरी माशी/मावा) व निळे सापळे (फुलकिडे) लावा.'
            }
        });
    } else {
        events.push({
            time: nowTime,
            icon: '',
            level: 'positive',
            title: { en: 'BIO-SECURITY CLEAR — ZERO ACTIVE PESTS', hi: 'जैव-सुरक्षा सुरक्षित — कोई सक्रिय कीट नहीं', mr: 'पीक सुरक्षित — कोणतीही सक्रिय कीड नाही' },
            details: {
                en: ['Optical AI scan shows clean canopy with zero threshold pest clusters.'],
                hi: ['एआई कैमरा स्कैन में कोई हानिकारक कीट समूह नहीं पाया गया।'],
                mr: ['एआय कॅमेरा तपासणीत कोणताही हानिकारक कीड प्रादुर्भाव आढळला नाही.']
            }
        });
        recs.push({
            priority: 'OPTIMAL',
            title: { en: 'Canopy Bio-Security Stable', hi: 'फसल जैव-सुरक्षा स्थिर है', mr: 'पीक जैव-सुरक्षा स्थिर आहे' },
            action: {
                en: 'No active pests detected. Keep yellow sticky perimeter traps clean and inspect leaf undersides twice a week.',
                hi: 'कोई सक्रिय कीट नहीं पाया गया। पीले चिपचिपे जाल साफ रखें और सप्ताह में दो बार पत्तियों के नीचे जाँचें।',
                mr: 'कोणतीही सक्रिय कीड नाही. पिवळे चिकट सापळे स्वच्छ ठेवा आणि आठवड्यातून दोनदा पानांची खालची बाजू तपासा.'
            }
        });
        recs.push({
            priority: 'ADVISORY',
            title: { en: 'Weekly Preventive Neem Shield', hi: 'साप्ताहिक निवारक नीम सुरक्षा', mr: 'साप्ताहिक प्रतिबंधात्मक निंबोळी फवारणी' },
            action: {
                en: 'A light preventive 1% Neem extract spray every 10–14 days deters aphids, whiteflies, and leaf miners without harming beneficial pollinators.',
                hi: 'हर 10–14 दिन में 1% नीम अर्क का हल्का छिड़काव माहू, सफेद मक्खी और लीफ माइनर को दूर रखता है।',
                mr: 'दर १०–१४ दिवसांनी १% निंबोळी अर्काची फवारणी केल्यास मावा, पांढरी माशी व नागअळी दूर राहते.'
            }
        });
    }

    return { events, recommendations: recs };
}

/**
 * 5. RECOMMENDED ACTION HINT FOR DATABASE NOTIFICATIONS
 */
export function getAlertActionHint(alertItem, lang = 'en') {
    const combined = `${alertItem?.sensor || ''} ${alertItem?.title || alertItem?.alert_title || ''} ${alertItem?.message || alertItem?.alert_message || ''}`.toLowerCase();

    if (/gas|smoke|mq-2|co2/.test(combined)) {
        return pickLang({
            en: 'Open vents immediately, run exhaust fans, and inspect for smoke or leaks.',
            hi: 'तुरंत वेंट खोलें, एग्जॉस्ट फैन चलाएं और धुएँ या गैस रिसाव की जाँच करें।',
            mr: 'त्वरित वेंट्स उघडा, एक्झॉस्ट फॅन सुरू करा आणि धूर किंवा गॅस गळती तपासा.'
        }, lang);
    }
    if (/ph|acid|alkal/.test(combined)) {
        return pickLang({
            en: 'Check pH probe submersion/calibration and buffer water toward 6.5–7.0.',
            hi: 'पीएच प्रोब जाँचें और पानी का पीएच 6.5–7.0 के बीच संतुलित करें।',
            mr: 'पीएच प्रोब तपासा आणि पाण्याचा पीएच ६.५–७.० दरम्यान संतुलित करा.'
        }, lang);
    }
    if (/tds|salin|ec/.test(combined)) {
        return pickLang({
            en: 'Flush reservoir with fresh water if high (>1000 ppm), or top up nutrients if low.',
            hi: 'अधिक टीडीएस (>1000 ppm) पर ताजा पानी मिलाएं, कम होने पर पोषक तत्व जोड़ें।',
            mr: 'जास्त टीडीएस (>१००० ppm) असल्यास ताजे पाणी मिसळा, कमी असल्यास अन्नद्रव्ये वाढवा.'
        }, lang);
    }
    if (/temp|heat|hot/.test(combined)) {
        return pickLang({
            en: 'Engage shade-net, increase airflow, and run brief cooling misting.',
            hi: 'शेड-नेट लगाएं, हवा का प्रवाह बढ़ाएं और हल्का मिस्टिंग चलाएं।',
            mr: 'शेड-नेट लावा, हवा खेळती ठेवा आणि हलके फॉगिंग सुरू करा.'
        }, lang);
    }
    if (/humid|fung|blight|mildew/.test(combined)) {
        return pickLang({
            en: 'Boost ventilation and pause overhead watering to curb fungal spread.',
            hi: 'वेंटिलेशन बढ़ाएं और फफूंद रोकने के लिए ऊपर से छिड़काव रोकें।',
            mr: 'वायुविजन वाढवा आणि बुरशी रोखण्यासाठी वरून पाणी देणे थांबवा.'
        }, lang);
    }
    if (/soil|moist|waterlog|flood|rain/.test(combined)) {
        return pickLang({
            en: 'Adjust drip irrigation runtime and verify soil drainage & probe contact.',
            hi: 'ड्रिप सिंचाई समय समायोजित करें और जल निकासी व सेंसर प्रोब जाँचें।',
            mr: 'ठिबक सिंचनाचा वेळ बदला आणि पाण्याचा निचरा व सेन्सर प्रोब तपासा.'
        }, lang);
    }
    if (/pest|aphid|whitefly|insect/.test(combined)) {
        return pickLang({
            en: 'Inspect affected bay and apply evening 2% Neem oil spray + sticky traps.',
            hi: 'प्रभावित क्षेत्र जाँचें और शाम को 2% नीम तेल स्प्रे व चिपचिपे जाल लगाएं।',
            mr: 'प्रभावित भाग तपासा आणि सायंकाळी २% निंबोळी तेल फवारा व चिकट सापळे लावा.'
        }, lang);
    }
    return pickLang({
        en: 'Review live sensor trends on the dashboard and confirm hardware status.',
        hi: 'डैशबोर्ड पर लाइव सेंसर ट्रेंड देखें और हार्डवेयर स्थिति की पुष्टि करें।',
        mr: 'डॅशबोर्डवर थेट सेन्सर कल पहा आणि हार्डवेअर स्थितीची खात्री करा.'
    }, lang);
}
