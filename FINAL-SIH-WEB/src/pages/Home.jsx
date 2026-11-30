import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Nav from '../components/Nav';
import Footer from '../components/Footer';
import { useLanguage } from '../context/LanguageContext';
import './Home.css';

const Home = () => {
    const { language, t } = useLanguage();
    const L = (en, hi, mr) => (language === 'hi' ? hi : language === 'mr' ? mr : en);

    return (
        <div className="home-page-container">
            <Header />
            <Nav />

            {/* ================================================================= */}
            {/* 1. HERO SECTION                                                   */}
            {/* ================================================================= */}
            <section className="home-hero-section">
                <div className="hero-backdrop-image">
                    <img src="/Photos/hero.jpg" alt="IOTREX Smart Agriculture Field" />
                    <div className="hero-scrim-gradient"></div>
                </div>

                <div className="hero-content-wrapper">
                    <div className="hero-text-block">
                        <span className="hero-eyebrow-tag">
                            {L('IOTREX · PRECISION AGRICULTURE & AI', 'IOTREX · स्मार्ट कृषि एवं AI', 'IOTREX · स्मार्ट कृषी व AI')}
                        </span>

                        <h1 className="hero-main-title">
                            {L('Transforming Farm Signals', 'खेत के संकेतों को', 'शेतातील संकेतांचे')}
                            <span className="hero-title-accent">
                                {' '}{L('into Smart Decisions', 'स्मार्ट निर्णयों में बदलना', 'स्मार्ट निर्णयांमध्ये रूपांतर')}
                            </span>
                        </h1>

                        <p className="hero-description">
                            {t('home.heroSubtitle')}
                        </p>

                        <div className="hero-cta-group">
                            <Link to="/dashboard" className="cta-btn cta-primary">
                                {L('Open Live Dashboard', 'लाइव डैशबोर्ड खोलें', 'थेट डॅशबोर्ड उघडा')}
                            </Link>
                            <Link to="/monitoring" className="cta-btn cta-secondary">
                                {L('Explore Monitoring Tech', 'मॉनिटरिंग तकनीक देखें', 'निरीक्षण तंत्रज्ञान पहा')}
                            </Link>
                        </div>
                    </div>
                </div>

                {/* Hero Stat Strip (Flat sharp edge banner) */}
                <div className="hero-stat-strip">
                    <div className="stat-strip-inner">
                        <div className="stat-col">
                            <span className="stat-num">8+</span>
                            <span className="stat-label">{L('Telemetry Vectors', 'टेलीमेट्री पैरामीटर्स', 'टेलिमेट्री सेन्सर्स')}</span>
                        </div>
                        <div className="stat-col">
                            <span className="stat-num">102</span>
                            <span className="stat-label">{L('Pest & Crop Classes', 'फसल रोग व कीट वर्ग', 'पीक रोग व कीड प्रकार')}</span>
                        </div>
                        <div className="stat-col">
                            <span className="stat-num">100%</span>
                            <span className="stat-label">{L('Offline Edge Autonomy', 'ऑफलाइन कार्यक्षमता', 'ऑफलाइन कार्यक्षमता')}</span>
                        </div>
                        <div className="stat-col">
                            <span className="stat-num">3</span>
                            <span className="stat-label">{L('Languages (EN/HI/MR)', 'भाषाएँ (EN/HI/MR)', 'भाषा (EN/HI/MR)')}</span>
                        </div>
                    </div>
                </div>
            </section>

            {/* ================================================================= */}
            {/* 2. THREE-NODE HARDWARE ARCHITECTURE (Distinct Layout)             */}
            {/* ================================================================= */}
            <section className="architecture-section">
                <div className="section-title-area">
                    <span className="section-subtitle">
                        {L('MULTI-NODE IOT INFRASTRUCTURE', 'मल्टी-नोड IoT इन्फ्रास्ट्रक्चर', 'मल्टि-नोड IoT इन्फ्रास्ट्रक्चर')}
                    </span>
                    <h2>
                        {L(
                            'Integrated Farm Monitoring Architecture',
                            'एकीकृत कृषि मॉनिटरिंग संरचना',
                            'एकीकृत शेती निरीक्षण रचना'
                        )}
                    </h2>
                    <p className="section-intro">
                        {L(
                            'IOTrex unifies specialized microcontroller edge nodes and computer vision into a synchronized, resilient farming network.',
                            'IOTrex अलग-अलग माइक्रोकंट्रोलर नोड्स और कंप्यूटर विज़न को एक मजबूत और समन्वित कृषि नेटवर्क में जोड़ता है।',
                            'IOTrex विविध मायक्रोकंट्रोलर नोड्स आणि कॉम्प्युटर व्हिजन एका मजबूत शेती नेटवर्कमध्ये एकत्र आणते.'
                        )}
                    </p>
                </div>

                <div className="architecture-grid">
                    {/* Node 1 */}
                    <div className="arch-node-card">
                        <div className="node-badge">NODE 01</div>
                        <h3>{L('Climate & Atmosphere', 'मौसम एवं वायु गुणवत्ता', 'हवामान व वायू गुणवत्ता')}</h3>
                        <span className="node-hardware">ESP32-S3 Edge Controller</span>
                        <p>
                            {L(
                                'Continuous sensing of ambient temperature, relative humidity, BH1750 solar lux, MQ-2 smoke/gas emissions, and digital rainfall detection.',
                                'तापमान, आर्द्रता, धूप की तीव्रता (Lux), हानिकारक गैसें और बारिश का निरंतर रीयल-टाइम मापन।',
                                'तापमान, आर्द्रता, सूर्यप्रकाश (Lux), वायू आणि पावसाचे थेट रीयल-टाइम मापन.'
                            )}
                        </p>
                        <div className="node-specs">
                            <span>DHT22</span>
                            <span>BH1750 Lux</span>
                            <span>MQ-2 Gas</span>
                            <span>Rain Sensor</span>
                        </div>
                    </div>

                    {/* Node 2 */}
                    <div className="arch-node-card">
                        <div className="node-badge">NODE 02</div>
                        <h3>{L('Soil & Water Chemistry', 'मिट्टी एवं जल गुणवत्ता', 'माती व पाणी गुणवत्ता')}</h3>
                        <span className="node-hardware">ESP32-S3 + ADS1115 ADC</span>
                        <p>
                            {L(
                                'Monitors root-zone soil moisture percentage, irrigation water pH levels, dissolved solids (TDS), and optical turbidity clarity.',
                                'मिट्टी की नमी, सिंचाई जल का pH, टीडीएस (TDS) और पानी की स्वच्छता (टर्बिडिटी) की सटीक निगरानी।',
                                'मातीतील ओलावा, सिंचन पाण्याचा pH, विरघळलेले घटक (TDS) आणि पाण्याची पारदर्शकता तपासणी.'
                            )}
                        </p>
                        <div className="node-specs">
                            <span>Soil Moisture</span>
                            <span>pH Probe</span>
                            <span>TDS Meter</span>
                            <span>Turbidity</span>
                        </div>
                    </div>

                    {/* Node 3 */}
                    <div className="arch-node-card featured-node">
                        <div className="node-badge green">GATEWAY &amp; AI</div>
                        <h3>{L('Edge Vision & Actuation', 'एज विज़न एवं स्वचालन', 'एज व्हिजन व स्वयंचलित नियंत्रण')}</h3>
                        <span className="node-hardware">Raspberry Pi + USB HD Cameras</span>
                        <p>
                            {L(
                                'Processes dual camera feeds locally using YOLO11 AI for crop disease and pest classification. Automates irrigation pump and grow lights.',
                                'रास्पबेरी पाई पर सीधे YOLO11 AI द्वारा फसल रोग और कीट पहचान। पंप और ग्रो-लाइट्स का स्वचालित रिले संचालन।',
                                'रास्पबेरी पायवर थेट YOLO11 AI द्वारे पीक रोग आणि कीड ओळख. पंप व ग्रो-लाईट्सचे स्वयंचलित नियंत्रण.'
                            )}
                        </p>
                        <div className="node-specs">
                            <span>YOLO11 AI</span>
                            <span>HD Cameras</span>
                            <span>Pump Relay</span>
                            <span>Grow Lights</span>
                        </div>
                    </div>
                </div>
            </section>

            {/* ================================================================= */}
            {/* 3. CORE FIELD CAPABILITIES (Alternating Highlight Sections)       */}
            {/* ================================================================= */}
            <section className="field-showcase-section">

                {/* Feature 1: Soil Moisture & Irrigation */}
                <div className="feature-row">
                    <div className="feature-image-col">
                        <img src="/Photos/WaterPump.jpg" alt="Autonomous Irrigation Pump Relay" />
                    </div>
                    <div className="feature-content-col">
                        <span className="feature-tag">
                            {L('PRECISION WATER CONSERVATION', 'सटीक जल संरक्षण', 'अचूक पाणी संवर्धन')}
                        </span>
                        <h2>
                            {L(
                                'Autonomous Soil Moisture & Irrigation Pump Automation',
                                'स्वचालित मिट्टी नमी एवं सिंचाई पंप नियंत्रण',
                                'स्वयंचलित माती ओलावा व सिंचन पंप नियंत्रण'
                            )}
                        </h2>
                        <p>
                            {L(
                                'Traditional agriculture frequently suffers from either drought stress or over-watering. IOTrex monitors root-zone moisture in real time, automatically triggering the irrigation pump relay only when crops require hydration, backed by ultrasonic reservoir protection.',
                                'पारंपरिक खेती में अक्सर कम या अधिक पानी से फसलें प्रभावित होती हैं। IOTrex मिट्टी की नमी की लगातार निगरानी करता है और केवल जरूरत पड़ने पर ही स्वचालित पंप चलाता है।',
                                'पारंपारिक शेतीत कमी किंवा जास्त पाण्यामुळे पिकांचे नुकसान होते. IOTrex मातीतील ओलावा सतत तपासून केवळ गरजेनुसारच स्वयंचलित पंप सुरू करते.'
                            )}
                        </p>
                        <div className="feature-points">
                            <div className="f-point">
                                <b>{L('Hysteresis Loop Control:', 'स्वचालित सीमा निर्धारण:', 'स्वयंचलित मर्यादा नियंत्रण:')}</b>
                                <span>{L('Auto-shuts pump when soil moisture reaches optimal field capacity.', 'इष्टतम नमी स्तर पर पहुंचते ही पंप स्वतः बंद हो जाता है।', 'ओलावा योग्य पातळीवर येताच पंप आपोआप बंद होतो.')}</span>
                            </div>
                            <div className="f-point">
                                <b>{L('Reservoir Dry-Run Safety:', 'सूखा-रन सुरक्षा:', 'ड्राय-रन सुरक्षा:')}</b>
                                <span>{L('Ultrasonic level guard halts the pump if storage tank water falls below 15%.', 'पानी की टंकी 15% से कम होने पर पंप स्वतः रुक जाता है।', 'टाकीतील पाणी १५% पेक्षा कमी असल्यास पंप सुरक्षितपणे थांबतो.')}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Feature 2: Computer Vision & Pest AI (Green Accent Band) */}
                <div className="feature-row green-feature-row">
                    <div className="feature-image-col">
                        <img src="/Photos/Leaf1.jpg" alt="YOLO11 AI Crop Disease Detection" />
                    </div>
                    <div className="feature-content-col">
                        <span className="feature-tag light">
                            {L('EDGE COMPUTER VISION', 'एज कंप्यूटर विज़न', 'एज कॉम्प्युटर व्हिजन')}
                        </span>
                        <h2>
                            {L(
                                'Early Crop Disease & 102-Class Pest Detection',
                                'फसल रोग एवं 102 प्रकार के कीटों की पहचान',
                                'पीक रोग आणि १०२ प्रकारच्या किडींची ओळख'
                            )}
                        </h2>
                        <p>
                            {L(
                                'Pest outbreaks and fungal blights often spread before physical visual symptoms are noticed by manual inspection. High-resolution USB cameras inspect foliage under natural sunlight, leveraging on-device YOLO11 AI to isolate leaf blights and insects with instant bounding boxes.',
                                'कीट हमले और फंगल बीमारियाँ अक्सर हाथ से देखने से पहले ही फैल जाती हैं। कैमरे पत्तियों की जांच करते हैं और YOLO11 AI तुरंत रोग और कीटों की पहचान करता है।',
                                'कीड हल्ले आणि बुरशीजन्य रोग हाताने तपासण्यापूर्वीच पसरतात. कॅमेरे पानांची तपासणी करतात आणि YOLO11 AI तत्काळ रोगांची अचूक ओळख पटवते.'
                            )}
                        </p>
                        <div className="feature-points">
                            <div className="f-point">
                                <b>{L('Actionable Remedies:', 'उपचार सलाह:', 'उपाययोजना मार्गदर्शन:')}</b>
                                <span>{L('Delivers plain-language organic spray and IPM recommendations directly to the farmer.', 'किसानों को सीधे जैविक उपचार और कीट प्रबंधन की सटीक सलाह मिलती है।', 'शेतकऱ्यांना सेंद्रिय फवारणी आणि एकात्मिक कीड व्यवस्थापनाचा सोपा सल्ला मिळतो.')}</span>
                            </div>
                            <div className="f-point">
                                <b>{L('Zero Cloud Dependence:', 'क्लाउड पर निर्भरता नहीं:', 'क्लाउडवर अवलंबित्व नाही:')}</b>
                                <span>{L('Inference executes 100% locally on the Raspberry Pi with zero internet lag.', 'रास्पबेरी पाई पर पूरी तरह ऑफलाइन चलने से नेटवर्क के बिना भी तुरंत परिणाम मिलते हैं।', 'इंटरनेट नसतानाही रास्पबेरी पायवर तत्काळ अचूक निष्कर्ष उपलब्ध होतात.')}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Feature 3: Water Quality & Chemistry Probes */}
                <div className="feature-row">
                    <div className="feature-image-col">
                        <img src="/Photos/WtaerTank.jpg" alt="Water Chemistry pH TDS Turbidity Probes" />
                    </div>
                    <div className="feature-content-col">
                        <span className="feature-tag">
                            {L('CHEMISTRY & RESOURCE PROTECTION', 'जल रसायन एवं सुरक्षा', 'पाणी रसायन व सुरक्षा')}
                        </span>
                        <h2>
                            {L(
                                'Irrigation Water Quality, pH Balance & Turbidity',
                                'सिंचाई जल गुणवत्ता, pH संतुलन और स्वच्छता',
                                'सिंचन पाणी गुणवत्ता, pH संतुलन व स्वच्छता'
                            )}
                        </h2>
                        <p>
                            {L(
                                'Sub-optimal water pH severely inhibits plant nutrient intake and clogs drip emitters with mineral scale. IOTrex continuously assesses pH, total dissolved solids (TDS), and optical turbidity to safeguard drip irrigation hardware and ensure ideal nutrient absorption.',
                                'असंतुलित pH से पौधे पोषण नहीं ले पाते और ड्रिप लाइन बंद हो जाती है। IOTrex लगातार pH, TDS और टर्बिडिटी की जांच करके फसल और ड्रिप उपकरण दोनों की सुरक्षा करता है।',
                                'अयोग्य pH मुळे पिकांना खते मिळत नाहीत आणि ठिबक सिंचन चोक होते. IOTrex सतत pH, TDS आणि टर्बिडिटी तपासून शेतीची सुरक्षा करते.'
                            )}
                        </p>
                        <div className="feature-points">
                            <div className="f-point">
                                <b>{L('Nutrient Availability Index:', 'पोषण उपलब्धता सूचकांक:', 'पोषण उपलब्धता निर्देशांक:')}</b>
                                <span>{L('Ensures irrigation water stays in the optimal 6.0 to 7.5 pH agronomic window.', 'सिंचाई का पानी 6.0 से 7.5 pH के सर्वोत्तम स्तर में बना रहता है।', 'सिंचनाचे पाणी ६.० ते ७.५ pH च्या योग्य पातळीत राखले जाते.')}</span>
                            </div>
                            <div className="f-point">
                                <b>{L('Sediment Alerting:', 'तलछट चेतावनी:', 'गाळ इशारे:')}</b>
                                <span>{L('Detects high turbidity spikes before silt fouls sensitive filtration systems.', 'गाद या मैला पानी आने पर फिल्टर चोक होने से पहले तुरंत चेतावनी मिलती है।', 'गाळ किंवा गढूळ पाणी आल्यास फिल्टर खराब होण्यापूर्वी इशारा मिळतो.')}</span>
                            </div>
                        </div>
                    </div>
                </div>

            </section>

            {/* ================================================================= */}
            {/* 4. FARMER ACCESSIBILITY & INTELLIGENCE                            */}
            {/* ================================================================= */}
            <section className="farmer-tools-section">
                <div className="farmer-tools-grid">
                    <div className="farmer-tools-content">
                        <span className="section-subtitle">
                            {L('DESIGNED FOR RURAL GROWERS', 'ग्रामीण किसानों के लिए निर्मित', 'ग्रामीण शेतकऱ्यांसाठी तयार')}
                        </span>
                        <h2>
                            {L(
                                'Trilingual Neural Voice, Instant Alerts & Kisan Khata',
                                'त्रिभाषी न्यूरल वॉइस, तुरंत अलर्ट और किसान खाता',
                                'त्रिभाषिक न्यूरल व्हॉइस, तत्काळ इशारे आणि किसान खाते'
                            )}
                        </h2>
                        <p>
                            {L(
                                'Technology only succeeds when it is simple to use. IOTrex removes digital barriers with a hands-free Neural Voice Assistant in English, Hindi, and Marathi, automated WhatsApp/Email alerts, and an APMC-linked Kisan Khata for daily financial management.',
                                'तकनीक तभी सफल होती है जब वह उपयोग में आसान हो। IOTrex अंग्रेजी, हिन्दी और मराठी में वॉइस असिस्टेंट, व्हाट्सएप/ईमेल अलर्ट और सरकारी मंडी भावों से जुड़ा किसान खाता प्रदान करता है।',
                                'तंत्रज्ञान वापरण्यास सोपे असेल तरच ते उपयुक्त ठरते. IOTrex इंग्रजी, हिंदी आणि मराठीत व्हॉइस असिस्टंट, व्हॉट्सअ‍ॅप/ईमेल इशारे आणि शासकीय बाजारभावाशी जोडलेले किसान खाते उपलब्ध करून देते.'
                            )}
                        </p>

                        <div className="farmer-perks-list">
                            <div className="perk-card">
                                <h4>{L('Trilingual Voice AI', 'त्रिभाषी वॉइस AI', 'त्रिभाषिक व्हॉइस AI')}</h4>
                                <p>{L('Ask questions like "What is today’s soil moisture?" and hear natural spoken audio in your mother tongue.', 'अपनी भाषा में बोलकर पूछें और तुरंत जवाब सुनें।', 'आपल्या भाषेत प्रश्न विचारा आणि तत्काळ उत्तर ऐका.')}</p>
                            </div>
                            <div className="perk-card">
                                <h4>{L('Multi-Channel Alerts', 'मल्टी-चैनल अलर्ट', 'मल्टि-चॅनेल इशारे')}</h4>
                                <p>{L('Critical alerts for heat stress, pump shutdown, or disease outbreak sent directly via WhatsApp, SMS, and Email.', 'पानी की कमी, बीमारी या तापमान बढ़ने पर व्हाट्सएप, SMS और ईमेल द्वारा तुरंत सूचना।', 'पाण्याची कमतरता, रोग किंवा तापमान वाढल्यास व्हॉट्सअ‍ॅप, SMS व ईमेलवर तत्काळ सूचना.')}</p>
                            </div>
                            <div className="perk-card">
                                <h4>{L('Kisan Khata Bookkeeping', 'किसान बही-खाता', 'किसान बही-खाते')}</h4>
                                <p>{L('Log harvests, record operational expenses, and compare market rates across nearby APMC government mandis.', 'फसल उत्पादन, खर्च और सरकारी मंडी भावों का सीधा हिसाब रखें।', 'पीक उत्पादन, खर्च आणि शासकीय बाजारभावांचा थेट हिशोब ठेवा.')}</p>
                            </div>
                        </div>
                    </div>

                    <div className="farmer-tools-visual">
                        <img src="/Photos/Laptop8.jpg" alt="IOTREX Dashboard on Laptop and Mobile" />
                    </div>
                </div>
            </section>

            {/* ================================================================= */}
            {/* 5. CALL TO ACTION BANNER                                          */}
            {/* ================================================================= */}
            <section className="home-action-banner">
                <div className="action-banner-inner">
                    <div className="action-text-col">
                        <h2>
                            {L(
                                'Bring Precision Telemetry & AI to Your Field Today',
                                'आज ही अपने खेत में स्मार्ट तकनीक और AI लाएं',
                                'आजच आपल्या शेतात स्मार्ट तंत्रज्ञान व AI चा वापर करा'
                            )}
                        </h2>
                        <p>
                            {L(
                                'Explore the live dashboard telemetry or connect with founders Oswaldo Gracias & Tarannum Malik for deployment guidance.',
                                'लाइव डैशबोर्ड देखें या सिस्टम की जानकारी के लिए संस्थापक ओसवाल्डो ग्रासियस और तरन्नुम मलिक से संपर्क करें।',
                                'थेट डॅशबोर्ड पहा किंवा मार्गदर्शनासाठी संस्थापक ओसवाल्डो ग्रासियस आणि तरन्नुम मलिक यांच्याशी संपर्क साधा.'
                            )}
                        </p>
                    </div>

                    <div className="action-button-col">
                        <Link to="/dashboard" className="banner-btn banner-btn-solid">
                            {L('Open Live Dashboard', 'लाइव डैशबोर्ड खोलें', 'थेट डॅशबोर्ड उघडा')}
                        </Link>
                        <Link to="/about" className="banner-btn banner-btn-outline">
                            {L('About Founders', 'संस्थापकों के बारे में', 'संस्थापकांबद्दल माहिती')}
                        </Link>
                        <Link to="/contact" className="banner-btn banner-btn-outline">
                            {L('Contact Us', 'संपर्क करें', 'संपर्क साधा')}
                        </Link>
                    </div>
                </div>
            </section>

            <Footer />
        </div>
    );
};

export default Home;
