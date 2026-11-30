import Header from '../components/Header';
import Nav from '../components/Nav';
import Footer from '../components/Footer';
import { useLanguage } from '../context/LanguageContext';
import './About.css';

const About = () => {
    const { language, t } = useLanguage();
    const L = (en, hi, mr) => (language === 'hi' ? hi : language === 'mr' ? mr : en);

    return (
        <div>
            <Header />
            <Nav />

            <div className="hero-text">
                <img src="/Photos/field6.jpg" alt="IOTREX Smart Agriculture" />
                <div className="hero-content">
                    <h1>{t('about.heroTitle')}</h1>
                    <p>{t('about.heroSubtitle')}</p>
                </div>
            </div>

            <section className="section">
                <div className="card1">
                    <div className="image1">
                        <img src="/Photos/WaterPump.jpg" alt="Soil Moisture and Automatic Irrigation" loading="lazy" decoding="async" />
                    </div>
                    <div className="content1">
                        <h2>{t('about.card1Title')}</h2>
                        <p>{t('about.card1Desc')}</p>
                    </div>
                </div>

                <div className="card2">
                    <div className="image2">
                        <img src="/Photos/WtaerTank.jpg" alt="Water Quality Monitoring" loading="lazy" decoding="async" />
                    </div>
                    <div className="content2">
                        <h2>{t('about.card2Title')}</h2>
                        <p>{t('about.card2Desc')}</p>
                    </div>
                </div>

                <div className="card3">
                    <div className="image3">
                        <img src="/Photos/Lighttube.jpg" alt="Smart Grow Lighting and Light Intensity" loading="lazy" decoding="async" />
                    </div>
                    <div className="content3">
                        <h2>{t('about.card3Title')}</h2>
                        <p>{t('about.card3Desc')}</p>
                    </div>
                </div>

                <div className="card4">
                    <div className="image4">
                        <img src="/Photos/Leaf1.jpg" alt="Plant Disease and Endangered Flora AI" loading="lazy" decoding="async" />
                    </div>
                    <div className="content4">
                        <h2>{t('about.card4Title')}</h2>
                        <p>{t('about.card4Desc')}</p>
                    </div>
                </div>

                <div className="card5">
                    <div className="image5">
                        <img src="/Photos/Sensors1.jpg" alt="Atmospheric Temperature Humidity Gas and Rain Sensors" loading="lazy" decoding="async" />
                    </div>
                    <div className="content5">
                        <h2>{t('about.card5Title')}</h2>
                        <p>{t('about.card5Desc')}</p>
                    </div>
                </div>

                <div className="card6">
                    <div className="image6">
                        <img src="/Photos/crop4.jpg" alt="AI Pest Detection" loading="lazy" decoding="async" />
                    </div>
                    <div className="content6">
                        <h2>{t('about.card6Title')}</h2>
                        <p>{t('about.card6Desc')}</p>
                    </div>
                </div>

                <div className="card7">
                    <div className="image7">
                        <img src="/Photos/Laptop8.jpg" alt="IOTREX Cloud Dashboard, Voice AI and Kisan Khata" loading="lazy" decoding="async" />
                    </div>
                    <div className="content7">
                        <h2>{t('about.card7Title')}</h2>
                        <p>{t('about.card7Desc')}</p>
                    </div>
                </div>
            </section>

            {/* FOUNDERS SECTION */}
            <section className="founders-section" data-no-translate="true">
                <div className="founders-container">
                    <div className="founders-header">
                        <span className="founders-eyebrow">
                            {L('LEADERSHIP · IOTREX', 'नेतृत्व · IOTREX', 'नेतृत्व · IOTREX')}
                        </span>
                        <h2>{L('MEET THE FOUNDERS', 'संस्थापकों से मिलें', 'संस्थापकांना भेटा')}</h2>
                        <div className="founders-title-rule" />
                        <p>
                            {L(
                                'Building intelligent IoT hardware, edge AI, and farmer-first platforms that turn live greenhouse signals into profitable agricultural decisions.',
                                'स्मार्ट IoT हार्डवेयर, एज AI और किसान-प्रथम तकनीक का निर्माण — जो लाइव ग्रीनहाउस डेटा को लाभदायक कृषि निर्णयों में बदलती है।',
                                'स्मार्ट IoT हार्डवेअर, एज AI आणि शेतकरी-केंद्रित तंत्रज्ञानाची निर्मिती — जी थेट हरितगृह डेटाचे फायदेशीर कृषी निर्णयांमध्ये रूपांतर करते.'
                            )}
                        </p>
                    </div>

                    <div className="founders-grid">
                        {/* Founder 1: Oswaldo Peter Gracias */}
                        <article className="founder-card">
                            <div className="founder-card-banner">
                                <span className="founder-banner-mark">IOTREX</span>
                            </div>
                            <div className="founder-avatar-section">
                                <div className="founder-photo-wrap founder-photo--oswaldo">
                                    <img
                                        src="/Photos/founder-oswaldo.jpg"
                                        alt="Oswaldo Peter Gracias — Founder, IOTREX"
                                        loading="lazy"
                                        decoding="async"
                                    />
                                </div>
                                <span className="founder-role-badge">
                                    {L('FOUNDER', 'संस्थापक', 'संस्थापक')}
                                </span>
                            </div>

                            <div className="founder-info">
                                <div className="founder-name-row">
                                    <h3>Oswaldo Peter Gracias</h3>
                                    <span className="founder-role-line">
                                        {L(
                                            'Technical & Business',
                                            'तकनीकी एवं व्यवसाय',
                                            'तांत्रिक व व्यवसाय'
                                        )}
                                    </span>
                                </div>

                                <div className="founder-divider" />

                                <p className="founder-bio">
                                    {L(
                                        'Leads IOTREX end-to-end engineering, ESP32-S3 & Raspberry Pi hardware architecture, custom YOLO11 computer vision models, cloud telemetry, and overall product & business strategy.',
                                        'IOTREX की संपूर्ण इंजीनियरिंग, ESP32-S3 और रास्पबेरी पाई हार्डवेयर आर्किटेक्चर, कस्टम YOLO11 कंप्यूटर विज़न मॉडल, क्लाउड टेलीमेट्री तथा उत्पाद व व्यवसाय रणनीति का नेतृत्व करते हैं।',
                                        'IOTREX चे संपूर्ण अभियांत्रिकी, ESP32-S3 आणि रास्पबेरी पाय हार्डवेअर आर्किटेक्चर, कस्टम YOLO11 कॉम्प्युटर व्हिजन मॉडेल्स, क्लाउड टेलिमेट्री तसेच उत्पादन व व्यवसाय धोरणाचे नेतृत्व करतात.'
                                    )}
                                </p>

                                <div className="founder-pillars">
                                    <span>{L('IoT & Embedded Systems', 'IoT एवं एम्बेडेड सिस्टम', 'IoT व एम्बेडेड सिस्टम')}</span>
                                    <span>{L('AI & Computer Vision', 'AI एवं कंप्यूटर विज़न', 'AI व कॉम्प्युटर व्हिजन')}</span>
                                    <span>{L('Full-Stack Cloud', 'फुल-स्टैक क्लाउड', 'फुल-स्टॅक क्लाउड')}</span>
                                    <span>{L('Product Strategy', 'उत्पाद रणनीति', 'उत्पादन धोरण')}</span>
                                    <span>{L('Business & Scaling', 'व्यवसाय एवं विस्तार', 'व्यवसाय व विस्तार')}</span>
                                </div>

                                <div className="founder-links">
                                    <a
                                        href="https://www.linkedin.com/in/oswaldo-gracias-875a64452/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="founder-linkedin-btn"
                                    >
                                        <svg className="founder-li-icon" viewBox="0 0 24 24" aria-hidden="true">
                                            <path fill="currentColor" d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M18.5 18.5V13.2A3.26 3.26 0 0 0 15.24 9.94C14.39 9.94 13.4 10.46 12.92 11.24V10.13H10.13V18.5H12.92V13.57C12.92 12.8 13.54 12.17 14.31 12.17A1.4 1.4 0 0 1 15.71 13.57V18.5H18.5M6.88 8.56A1.68 1.68 0 0 0 8.56 6.88C8.56 5.95 7.81 5.19 6.88 5.19A1.69 1.69 0 0 0 5.19 6.88C5.19 7.81 5.95 8.56 6.88 8.56M8.27 18.5V10.13H5.5V18.5H8.27Z" />
                                        </svg>
                                        <span>{L('Connect on LinkedIn', 'LinkedIn पर जुड़ें', 'LinkedIn वर जोडा')}</span>
                                    </a>
                                </div>
                            </div>
                        </article>

                        {/* Founder 2: Tarannum Malik */}
                        <article className="founder-card">
                            <div className="founder-card-banner">
                                <span className="founder-banner-mark">IOTREX</span>
                            </div>
                            <div className="founder-avatar-section">
                                <div className="founder-photo-wrap founder-photo--tarannum">
                                    <img
                                        src="/Photos/founder-tarannum.jpg"
                                        alt="Tarannum Malik — Founder, IOTREX"
                                        loading="lazy"
                                        decoding="async"
                                    />
                                </div>
                                <span className="founder-role-badge">
                                    {L('FOUNDER', 'संस्थापक', 'संस्थापक')}
                                </span>
                            </div>

                            <div className="founder-info">
                                <div className="founder-name-row">
                                    <h3>Tarannum Malik</h3>
                                    <span className="founder-role-line">
                                        {L(
                                            'Business Management & Marketing',
                                            'व्यवसाय प्रबंधन एवं मार्केटिंग',
                                            'व्यवसाय व्यवस्थापन व मार्केटिंग'
                                        )}
                                    </span>
                                </div>

                                <div className="founder-divider" />

                                <p className="founder-bio">
                                    {L(
                                        'Drives IOTREX business management, brand positioning, digital & field marketing, strategic partnerships, and farmer adoption across regional agricultural communities.',
                                        'IOTREX के व्यवसाय प्रबंधन, ब्रांड पोजिशनिंग, डिजिटल एवं फील्ड मार्केटिंग, रणनीतिक साझेदारी और क्षेत्रीय कृषि समुदायों में किसान आउटरीच का संचालन करती हैं।',
                                        'IOTREX चे व्यवसाय व्यवस्थापन, ब्रँड पोझिशनिंग, डिजिटल व फील्ड मार्केटिंग, धोरणात्मक भागीदारी आणि प्रादेशिक कृषी समुदायांमध्ये शेतकरी प्रसाराचे नेतृत्व करतात.'
                                    )}
                                </p>

                                <div className="founder-pillars">
                                    <span>{L('Business Management', 'व्यवसाय प्रबंधन', 'व्यवसाय व्यवस्थापन')}</span>
                                    <span>{L('Brand & Marketing', 'ब्रांड एवं मार्केटिंग', 'ब्रँड व मार्केटिंग')}</span>
                                    <span>{L('IoT & Embedded Systems', 'IoT एवं एम्बेडेड सिस्टम', 'IoT व एम्बेडेड सिस्टम')}</span>
                                    <span>{L('Farmer Outreach', 'किसान आउटरीच', 'शेतकरी संपर्क')}</span>
                                    <span>{L('Growth & Partnerships', 'विकास एवं साझेदारी', 'विकास व भागीदारी')}</span>
                                </div>

                                <div className="founder-links">
                                    <a
                                        href="https://www.linkedin.com/in/tarannum-malik-819119363/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="founder-linkedin-btn"
                                    >
                                        <svg className="founder-li-icon" viewBox="0 0 24 24" aria-hidden="true">
                                            <path fill="currentColor" d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M18.5 18.5V13.2A3.26 3.26 0 0 0 15.24 9.94C14.39 9.94 13.4 10.46 12.92 11.24V10.13H10.13V18.5H12.92V13.57C12.92 12.8 13.54 12.17 14.31 12.17A1.4 1.4 0 0 1 15.71 13.57V18.5H18.5M6.88 8.56A1.68 1.68 0 0 0 8.56 6.88C8.56 5.95 7.81 5.19 6.88 5.19A1.69 1.69 0 0 0 5.19 6.88C5.19 7.81 5.95 8.56 6.88 8.56M8.27 18.5V10.13H5.5V18.5H8.27Z" />
                                        </svg>
                                        <span>{L('Connect on LinkedIn', 'LinkedIn पर जुड़ें', 'LinkedIn वर जोडा')}</span>
                                    </a>
                                </div>
                            </div>
                        </article>
                    </div>
                </div>
            </section>

            <Footer />
        </div>
    );
};

export default About;
