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
        <div className="home-wrapper">
            <Header />
            <Nav />

            {/* HERO BANNER (Matches Monitoring Page Hero Format) */}
            <div className="hero-text home-hero">
                <img src="/Photos/hero.jpg" alt="IOTREX Smart Agriculture Research" />
                <div className="hero-content home-hero-content">
                    <span className="home-eyebrow">
                        {L('AAVISHKAR RESEARCH PROJECT · LEVEL: UG', 'अविष्कार अनुसंधान परियोजना · श्रेणी: कृषि', 'अविष्कार संशोधन प्रकल्प · गट: कृषी')}
                    </span>
                    <h1>{t('home.heroTitle')}</h1>
                    <p>{t('home.heroSubtitle')}</p>
                    <div className="home-hero-buttons">
                        <Link to="/dashboard" className="home-hero-btn primary">
                            {L('Open Live Dashboard', 'लाइव डैशबोर्ड खोलें', 'थेट डॅशबोर्ड उघडा')}
                        </Link>
                        <Link to="/monitoring" className="home-hero-btn secondary">
                            {L('Explore Monitoring Tech', 'मॉनिटरिंग तकनीक देखें', 'निरीक्षण तंत्रज्ञान पहा')}
                        </Link>
                    </div>
                </div>
            </div>

            {/* SECTION WITH ALTERNATING CARDS (Exact Monitoring Page UI / UX Format) */}
            <section className="section home-section">

                {/* CARD 1: Introduction & Research Problem */}
                <div className="card1 home-card">
                    <div className="image1">
                        <img src="/Photos/plant1.jpg" alt="Crop Health & Research Rationale" />
                    </div>
                    <div className="content1">
                        <h2>
                            {L(
                                'Introduction, Research Problem & Rationale',
                                'परिचय, अनुसंधान समस्या और औचित्य',
                                'परिचय, संशोधन समस्या आणि औचित्य'
                            )}
                        </h2>
                        <p>
                            <b>{L('The Agricultural Challenge:', 'कृषि क्षेत्र की चुनौती:', 'शेतीसमोरील मुख्य आव्हान:')}</b><br />
                            {L(
                                'Farmers frequently face devastating crop diseases, pest attacks, water shortages, and rapidly shifting weather patterns. Traditional farming relies heavily on manual inspections, which delay detection until crop growth and yields are already severely compromised.',
                                'किसानों को अक्सर फसल रोगों, कीट हमलों, पानी की कमी और मौसम के बदलते मिजाज का सामना करना पड़ता है। पारंपरिक खेती में केवल मानवीय निरीक्षण पर निर्भरता के कारण समस्याओं की पहचान में देरी होती है।',
                                'शेतकऱ्यांना वारंवार पिकांवरील रोग, कीड हल्ले, पाण्याची टंचाई आणि अचानक हवामान बदलांचा सामना करावा लागतो. पारंपारिक तपासणीमुळे नुकसान होईपर्यंत समस्या लक्षात येत नाहीत.'
                            )}
                        </p>
                        <p>
                            <b>{L('The IOTrex Approach:', 'IOTrex का तकनीकी समाधान:', 'IOTrex चा तांत्रिक दृष्टिकोन:')}</b><br />
                            {L(
                                'IOTrex makes agriculture smarter by fusing multi-sensor telemetry, USB camera vision, and automated actuators into one cohesive platform that provides timely agronomic advice and operates with full offline autonomy.',
                                'IOTrex कई सेंसर्स, कैमरों और AI की मदद से खेत की रीयल-टाइम स्थिति की निगरानी करता है और बिना इंटरनेट के भी सही समय पर सटीक सिफारिशें प्रदान करता है।',
                                'IOTrex विविध सेन्सर्स, कॅमेरे आणि AI च्या मदतीने शेतातील परिस्थितीवर थेट लक्ष ठेवते आणि इंटरनेट नसतानाही वेळेवर योग्य मार्गदर्शन देते.'
                            )}
                        </p>
                    </div>
                </div>

                {/* CARD 2: Objectives & Automation (Green Background, Reverse) */}
                <div className="card2 home-card">
                    <div className="image2">
                        <img src="/Photos/WaterPump.jpg" alt="Autonomous Pump & Hardware Automation" />
                    </div>
                    <div className="content2">
                        <h2>
                            {L(
                                'Research Objectives & Smarter Farm Automation',
                                'अनुसंधान उद्देश्य और स्वचालित कृषि नियंत्रण',
                                'संशोधन उद्दिष्टे आणि स्वयंचलित शेती नियंत्रण'
                            )}
                        </h2>
                        <p>
                            <b>{L('Core Research Objectives:', 'मुख्य अनुसंधान लक्ष्य:', 'मुख्य संशोधन उद्दिष्टे:')}</b><br />
                            {L(
                                '• Detect crop diseases and pest attacks early using edge AI camera vision.\n• Monitor soil moisture and calculate precise water requirements.\n• Monitor environmental climate (temperature, humidity, gases, rain).\n• Continuously monitor irrigation water quality via pH, TDS, and turbidity.',
                                '• AI कैमरों से फसल रोगों और कीट हमलों की शुरुआती पहचान करना।\n• मिट्टी की नमी की निगरानी और सटीक सिंचाई आवश्यकताओं का निर्धारण।\n• तापमान, आर्द्रता, गैस और वर्षा की लगातार निगरानी।\n• pH, TDS और टर्बिडिटी के माध्यम से सिंचाई जल की शुद्धता जाँचना।',
                                '• AI कॅमेऱ्यांद्वारे पिकांचे रोग व कीड हल्ले लवकर ओळखणे.\n• मातीतील ओलावा तपासून अचूक सिंचन ठरवणे.\n• तापमान, आर्द्रता, वायू व पावसावर सतत लक्ष ठेवणे.\n• pH, TDS व टर्बिडिटीद्वारे सिंचनाच्या पाण्याची गुणवत्ता तपासणे.'
                            )}
                        </p>
                        <p>
                            <b>{L('Autonomous Actuator Controls:', 'स्वचालित हार्डवेयर नियंत्रण:', 'स्वयंचलित हार्डवेअर नियंत्रण:')}</b><br />
                            {L(
                                'Smart Relay automation drives the farm irrigation pump and canopy grow lights automatically based on real-time sensor thresholds and ultrasonic water level safety guards.',
                                'सेंसर थ्रेसहोल्ड और अल्ट्रासोनिक वाटर टैंक सुरक्षा के आधार पर सिंचाई पंप और ग्रो-लाइट्स का सुरक्षित स्वचालित संचालन।',
                                'सेन्सर मर्यादा आणि पाण्याच्या टाकीच्या सुरक्षेनुसार सिंचन पंप व ग्रो-लाईट्सचे स्वयंचलित नियंत्रण.'
                            )}
                        </p>
                    </div>
                </div>

                {/* CARD 3: Proposed Methodology & Infrastructure */}
                <div className="card3 home-card">
                    <div className="image3">
                        <img src="/Photos/Sensors1.jpg" alt="ESP32-S3 and Raspberry Pi Infrastructure" />
                    </div>
                    <div className="content3">
                        <h2>
                            {L(
                                'Proposed Methodology & Multi-Node Hardware Architecture',
                                'प्रस्तावित कार्यप्रणाली और मल्टी-नोड हार्डवेयर संरचना',
                                'प्रस्तावित कार्यपद्धती आणि मल्टि-नोड हार्डवेअर रचना'
                            )}
                        </h2>
                        <p>
                            <b>{L('Multi-Node Sensing Infrastructure:', 'मल्टी-नोड सेंसर इन्फ्रास्ट्रक्चर:', 'मल्टि-नोड सेन्सिंग पायाभूत सुविधा:')}</b><br />
                            {L(
                                '• ESP32-S3 Node 1: Gathers ambient temperature, humidity, BH1750 lux, MQ-2 smoke/gas, and digital rainfall readings.\n• ESP32-S3 Node 2: Measures irrigation water chemistry with pH, TDS, and turbidity probes, coupled with ADS1115 and ultrasonic depth guard.\n• Actuation Layer: Relay modules trigger irrigation pumps and high-lumen grow lights.',
                                '• ESP32-S3 नोड 1: तापमान, आर्द्रता, प्रकाश (Lux), गैस और वर्षा का डेटा एकत्र करता है।\n• ESP32-S3 नोड 2: pH, TDS, टर्बिडिटी और अल्ट्रासोनिक स्तर से जल गुणवत्ता का विश्लेषण करता है।\n• रिले मॉड्यूल: सिंचाई पंप और ग्रो-लाइट्स को स्वतः नियंत्रित करते हैं।',
                                '• ESP32-S3 नोड १: तापमान, आर्द्रता, प्रकाश, वायू आणि पावसाची नोंद घेतो.\n• ESP32-S3 नोड २: pH, TDS, टर्बिडिटी आणि पाण्याच्या पातळीचे विश्लेषण करतो.\n• रिले मॉड्यूल: सिंचन पंप आणि ग्रो-लाईट्सचे नियंत्रण करतात.'
                            )}
                        </p>
                        <p>
                            <b>{L('Edge Processing & Telemetry Pipeline:', 'एज प्रोसेसिंग और टेलीमेट्री पाइपलाइन:', 'एज प्रोसेसिंग आणि टेलिमेट्री पाइपलाइन:')}</b><br />
                            {L(
                                'Microcontroller telemetry streams to a Raspberry Pi gateway via USB Serial and local Wi-Fi, persisting to MongoDB Atlas and powering offline edge diagnostics.',
                                'डेटा USB सीरियल और वाई-फाई के माध्यम से रास्पबेरी पाई और मोंगोडीबी एटलस में सुरक्षित रूप से भेजा जाता है।',
                                'डेटा USB सिरिअल आणि वाय-फाय द्वारे रास्पबेरी पाय व मोंगोडीबीमध्ये सुरक्षितपणे संचयित केला जातो.'
                            )}
                        </p>
                    </div>
                </div>

                {/* CARD 4: Interactive Dashboard & AI Features (Green Background, Reverse) */}
                <div className="card4 home-card">
                    <div className="image4">
                        <img src="/Photos/Laptop8.jpg" alt="Interactive Web Dashboard & Voice Assistant" />
                    </div>
                    <div className="content4">
                        <h2>
                            {L(
                                'Dashboard Features & Farmer-Centric Capabilities',
                                'डैशबोर्ड सुविधाएँ और किसान-हितैषी क्षमताएँ',
                                'डॅशबोर्ड वैशिष्ट्ये आणि शेतकरी-अनुकूल सुविधा'
                            )}
                        </h2>
                        <p>
                            <b>{L('8 Key Dashboard Capabilities:', '८ प्रमुख डैशबोर्ड क्षमताएँ:', '८ प्रमुख डॅशबोर्ड क्षमता:')}</b><br />
                            {L(
                                '1. Real-Time Telemetry: Live environmental, soil, water, and atmospheric graphs.\n2. Water Quality Diagnostics: Instant pH, mineral TDS, and clarity analysis.\n3. YOLO11 AI Crop & Pest Vision: Live camera inspection with bounding boxes.\n4. Trilingual Neural Voice Assistant: Hands-free voice guidance in English, Hindi, and Marathi.',
                                '1. रीयल-टाइम टेलीमेट्री: पर्यावरण, मिट्टी और पानी के लाइव ग्राफ।\n2. जल गुणवत्ता विश्लेषण: तुरंत pH, TDS और टर्बिडिटी की जांच।\n3. YOLO11 AI फसल व कीट जांच: लाइव कैमरे से बीमारी व कीट पहचान।\n4. त्रिभाषी न्यूरल वॉइस असिस्टेंट: अंग्रेजी, हिन्दी और मराठी में वॉइस गाइडेंस।',
                                '१. थेट टेलिमेट्री: शेतातील पर्यावरण, माती आणि पाण्याचे थेट आलेख.\n२. पाणी गुणवत्ता तपासणी: तत्काळ pH, TDS व टर्बिडिटी विश्लेषण.\n३. YOLO11 AI पीक व कीड व्हिजन: थेट कॅमेऱ्याद्वारे रोगांची ओळख.\n४. त्रिभाषिक न्यूरल व्हॉइस: इंग्रजी, हिंदी आणि मराठीत व्हॉइस मार्गदर्शन.'
                            )}
                        </p>
                        <p>
                            <b>{L('Alerts & Kisan Khata Integration:', 'अलर्ट और किसान खाता एकीकरण:', 'इशारे आणि किसान खाते एकत्रीकरण:')}</b><br />
                            {L(
                                'Direct WhatsApp and Email anomaly alerts warn growers of drought stress or disease outbreaks, while Kisan Khata tracks crops with live Government APMC mandi pricing.',
                                'व्हाट्सएप और ईमेल द्वारा तत्काल चेतावनी, साथ ही सरकारी मंडी भावों से जुड़ा किसान बही-खाता।',
                                'व्हॉट्सअ‍ॅप व ईमेलद्वारे तत्काळ सूचना, तसेच शासकीय बाजारभावाशी जोडलेले किसान खाते.'
                            )}
                        </p>
                    </div>
                </div>

                {/* CARD 5: Research Validation & Benchmark Results */}
                <div className="card5 home-card">
                    <div className="image5">
                        <img src="/Photos/Raspberrypi2.jpg" alt="Hardware Validation & Edge Computing" />
                    </div>
                    <div className="content5">
                        <h2>
                            {L(
                                'Research Validation & Benchmark Results',
                                'अनुसंधान सत्यापन और बेंचमार्क परिणाम',
                                'संशोधन प्रमाणीकरण आणि चाचणी निकाल'
                            )}
                        </h2>
                        <p>
                            <b>{L('Physical Hardware Prototyping:', 'हार्डवेयर प्रोटोटाइप सत्यापन:', 'हार्डवेअर प्रोटोटाइप चाचणी:')}</b><br />
                            {L(
                                'Extensive benchtop and greenhouse evaluations validate consistent telemetry accuracy across multiple operational cycles. Water quality probes deliver rapid stabilization, while ultrasonic sensing prevents reservoir dry-runs.',
                                'ग्रीनहाउस और प्रयोगशाला में किए गए परीक्षणों में सभी सेंसर्स ने अत्यधिक सटीक और निरंतर रीडिंग प्रदान की। जल गुणवत्ता सेंसर्स तेजी से स्थिर होते हैं।',
                                'प्रयोगशाळेत आणि ग्रीनहाऊसमध्ये केलेल्या चाचण्यांमध्ये सेन्सर्सचे वाचन अत्यंत अचूक आणि स्थिर आढळले. पाण्याचे सेन्सर्स जलद कार्य करतात.'
                            )}
                        </p>
                        <p>
                            <b>{L('Offline YOLO11 Performance:', 'ऑफलाइन YOLO11 AI क्षमता:', 'ऑफलाइन YOLO11 AI कार्यक्षमता:')}</b><br />
                            {L(
                                'Unified AI models run directly on the Raspberry Pi edge without cloud latency, identifying leaf diseases and 102 pest species with robust confidence scores even under uneven natural illumination.',
                                'रास्पबेरी पाई पर सीधे चलने वाले AI मॉडल्स पत्तियों की बीमारियों और 102 प्रकार के कीटों की तेज गति से पहचान करते हैं।',
                                'रास्पबेरी पायवर थेट चालणारे AI मॉडेल्स पिकांचे रोग आणि १०२ प्रकारच्या किडींची तात्काळ अचूक ओळख पटवतात.'
                            )}
                        </p>
                    </div>
                </div>

                {/* CARD 6: System Uniqueness & Rural Access (Green Background, Reverse) */}
                <div className="card6 home-card">
                    <div className="image6">
                        <img src="/Photos/Leaf1.jpg" alt="Integrated Crop Health & Vision Inspection" />
                    </div>
                    <div className="content6">
                        <h2>
                            {L(
                                'System Uniqueness & Real-World Field Impact',
                                'प्रणाली की विशिष्टता और जमीनी प्रभाव',
                                'प्रणालीचे वैशिष्ट्य आणि प्रत्यक्ष प्रभाव'
                            )}
                        </h2>
                        <p>
                            <b>{L('Unifying the Entire Farm Ecosystem:', 'संपूर्ण कृषि पारिस्थितिकी का एकीकरण:', 'संपूर्ण शेती परिसंस्थेचे एकत्रीकरण:')}</b><br />
                            {L(
                                'Unlike fragmented tools that address only soil or weather in isolation, IOTrex brings crop disease vision, pest detection, soil moisture, water chemistry, and automated pump actuation into a single, synchronized platform.',
                                'अलग-अलग काम करने वाले अन्य उपकरणों के विपरीत, IOTrex फसल रोग, कीट जांच, मिट्टी की नमी, पानी की गुणवत्ता और पंप नियंत्रण को एक ही स्थान पर जोड़ता है।',
                                'इतर सुट्या उपकरणांच्या तुलनेत, IOTrex पीक रोग, कीड नियंत्रण, मातीचा ओलावा, पाण्याची गुणवत्ता आणि पंप नियंत्रण एकाच प्रणालीत एकत्र आणते.'
                            )}
                        </p>
                        <p>
                            <b>{L('Guaranteed Offline Autonomy:', '100% ऑफलाइन कार्यक्षमता:', '१००% ऑफलाइन कार्यक्षमता:')}</b><br />
                            {L(
                                'Complete edge-level data acquisition, local storage, and autonomous relay switching protect crops even during prolonged internet and grid outages, keeping modern smart farming truly accessible to rural growers.',
                                'इंटरनेट न होने पर भी सिस्टम पूरी तरह काम करता है, जिससे दूरदराज के ग्रामीण किसान भी बिना रुकावट इसका लाभ उठा सकते हैं।',
                                'इंटरनेट नसतानाही संपूर्ण प्रणाली सुरळीत कार्यरत राहते, ज्यामुळे ग्रामीण भागातील शेतकऱ्यांना मोठा दिलासा मिळतो.'
                            )}
                        </p>
                    </div>
                </div>

                {/* CARD 7: Conclusion & Action Links */}
                <div className="card7 home-card">
                    <div className="image7">
                        <img src="/Photos/field2.jpg" alt="Connected Smart Agriculture Future" />
                    </div>
                    <div className="content7">
                        <h2>
                            {L(
                                'Conclusion, Future Scope & Live Deployment',
                                'निष्कर्ष, भविष्य की दिशा और लाइव उपयोग',
                                'निष्कर्ष, भावी दिशा आणि प्रत्यक्ष उपयोग'
                            )}
                        </h2>
                        <p>
                            <b>{L('Demonstrated Value for Growers:', 'किसानों के लिए सिद्ध लाभ:', 'शेतकऱ्यांसाठी सिद्ध झालेले फायदे:')}</b><br />
                            {L(
                                'IOTrex proves that advanced precision agriculture and computer vision can be deployed economically at the edge, helping farmers prevent crop losses, conserve water, and make informed daily decisions.',
                                'IOTrex साबित करता है कि उन्नत तकनीक और AI को किफायती तरीके से खेतों में लागू किया जा सकता है, जिससे पानी की बचत और फसल सुरक्षा दोनों संभव हैं।',
                                'IOTrex हे सिद्ध करते की आधुनिक तंत्रज्ञान आणि AI किफायतशीरपणे शेतात वापरले जाऊ शकते, ज्यामुळे पाण्याची बचत आणि पिकांचे संरक्षण होते.'
                            )}
                        </p>
                        <p>
                            <b>{L('Future Roadmap:', 'भविष्य की योजनाएँ:', 'भावी योजना:')}</b><br />
                            {L(
                                'Ongoing enhancements include low-cost LoRa mesh nodes for multi-acre field coverage, SMS fallback alerts for basic feature phones, and expanded pest/fungal bio-control models.',
                                'भविष्य में लंबी दूरी के LoRa नोड्स, कीपैड फोन के लिए SMS अलर्ट और अधिक फसलों के AI मॉडल्स जोड़े जाएंगे।',
                                'भविष्यात लांब पल्ल्याचे LoRa नोड्स, साध्या फोनसाठी SMS अलर्ट आणि अधिक पिकांसाठी AI मॉडेल्स जोडले जातील.'
                            )}
                        </p>
                        <div className="home-action-row">
                            <Link to="/dashboard" className="home-action-btn primary">
                                {L('Open Live Dashboard', 'लाइव डैशबोर्ड देखें', 'थेट डॅशबोर्ड पहा')}
                            </Link>
                            <Link to="/about" className="home-action-btn secondary">
                                {L('About Founders & Team', 'संस्थापकों के बारे में', 'संस्थापकांबद्दल माहिती')}
                            </Link>
                            <Link to="/contact" className="home-action-btn outline">
                                {L('Contact Us', 'संपर्क करें', 'संपर्क साधा')}
                            </Link>
                        </div>
                    </div>
                </div>

            </section>

            <Footer />
        </div>
    );
};

export default Home;
