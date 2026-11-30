import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Nav from '../components/Nav';
import Footer from '../components/Footer';
import { useLanguage } from '../context/LanguageContext';
import './Home.css';

const Home = () => {
    const { language, t } = useLanguage();
    const L = (en, hi, mr) => (language === 'hi' ? hi : language === 'mr' ? mr : en);

    const highlights = [
        {
            tag: L('LIVE SENSING', 'लाइव सेंसर', 'थेट सेन्सर'),
            title: L('Soil, Water & Climate', 'मिट्टी, जल और मौसम', 'माती, पाणी व हवामान'),
            desc: L(
                'Tracks moisture, pH, TDS, temperature, humidity, light, gas, and rain in real time.',
                'नमी, पीएच, टीडीएस, तापमान, आर्द्रता, प्रकाश, गैस और बारिश की रीयल-टाइम निगरानी।',
                'ओलावा, पीएच, टीडीएस, तापमान, आर्द्रता, प्रकाश, वायू व पावसाचे थेट निरीक्षण.'
            )
        },
        {
            tag: L('VISION AI', 'विज़न AI', 'व्हिजन AI'),
            title: L('Early Crop & Pest Care', 'फसल रोग व कीट जांच', 'पीक रोग व कीड तपासणी'),
            desc: L(
                'Camera-based AI spots leaf diseases and pest attacks early with clear remedies.',
                'कैमरा-आधारित AI पत्तियों के रोग और कीट हमलों को जल्दी पहचानकर उपाय बताता है।',
                'कॅमेरा-आधारित AI पानांवरील रोग व कीड हल्ले लवकर ओळखून उपाय सुचवते.'
            )
        },
        {
            tag: L('AUTOMATION', 'स्वचालन', 'स्वयंचलित नियंत्रण'),
            title: L('Smart Pump & Grow Light', 'स्मार्ट पंप व ग्रो लाइट', 'स्मार्ट पंप व ग्रो लाईट'),
            desc: L(
                'Runs irrigation pumps and grow lights automatically or manually with tank safety.',
                'सिंचाई पंप और ग्रो लाइट को सुरक्षित रूप से स्वचालित या मैनुअल नियंत्रित करता है।',
                'सिंचन पंप व ग्रो लाईट टाकी सुरक्षेसह स्वयंचलित किंवा मॅन्युअल नियंत्रित करते.'
            )
        },
        {
            tag: L('ACCESSIBLE', 'किसान सुलभ', 'शेतकरी सुलभ'),
            title: L('Voice, Alerts & Khata', 'वॉइस, अलर्ट और खाता', 'व्हॉइस, अलर्ट व खाते'),
            desc: L(
                'EN / HI / MR Neural Voice, WhatsApp & Email alerts, and Govt-Rate Kisan Khata.',
                'अंग्रेजी, हिन्दी और मराठी वॉइस, व्हाट्सएप/ईमेल अलर्ट और किसान खाता।',
                'इंग्रजी, हिंदी व मराठी व्हॉइस, व्हॉट्सअ‍ॅप/ईमेल इशारे आणि किसान खाते.'
            )
        }
    ];

    return (
        <div className="home-page">
            <Header />
            <Nav />

            {/* HERO BANNER */}
            <section className="hero-text home-hero">
                <img src="/Photos/hero.jpg" alt="IOTREX Smart Agriculture Field" />
                <div className="home-hero-inner">
                    <div className="hero-content home-hero-content">
                        <span className="home-eyebrow">
                            {L('IOTREX · SMART FARMING & AI', 'IOTREX · स्मार्ट खेती एवं AI', 'IOTREX · स्मार्ट शेती व AI')}
                        </span>
                        <h1>{t('home.heroTitle')}</h1>
                        <p>{t('home.heroSubtitle')}</p>
                        <div className="home-hero-actions">
                            <Link to="/dashboard" className="home-btn-primary">
                                {L('Open Live Dashboard', 'लाइव डैशबोर्ड खोलें', 'थेट डॅशबोर्ड उघडा')}
                            </Link>
                            <Link to="/monitoring" className="home-btn-secondary">
                                {L('Explore Technology', 'तकनीक देखें', 'तंत्रज्ञान पहा')}
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* 4-PILLAR HIGHLIGHTS STRIP */}
            <section className="home-highlights">
                <div className="home-highlights-grid">
                    {highlights.map((item, idx) => (
                        <div className="home-highlight-card" key={idx}>
                            <span className="home-highlight-tag">{item.tag}</span>
                            <h3>{item.title}</h3>
                            <p>{item.desc}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* SPLIT SECTION 1: REAL FIELD CONDITIONS */}
            <section className="body home-split">
                <div className="home-split-inner">
                    <div className="Body-content">
                        <span className="home-section-badge">
                            {L('BUILT FOR GROWERS', 'किसानों के लिए निर्मित', 'शेतकऱ्यांसाठी तयार')}
                        </span>
                        <h1>{t('home.bodyTitle')}</h1>
                        <p>{t('home.bodyDesc')}</p>
                        <div className="home-split-actions">
                            <Link to="/about" className="home-link-btn">
                                {L('About IOTREX & Founders', 'IOTREX और संस्थापकों के बारे में', 'IOTREX आणि संस्थापकांबद्दल')}
                            </Link>
                        </div>
                    </div>
                    <div className="body-image home-media-frame">
                        <img src="/Photos/plant1.jpg" alt="Healthy greenhouse crops monitored by IOTREX" loading="lazy" />
                    </div>
                </div>
            </section>

            {/* SHOWCASE BAND 1: ENVIRONMENTAL & WATER MONITORING */}
            <section className="services home-band-dark">
                <div className="home-band-inner">
                    <h3>{t('home.servicesSub')}</h3>
                    <h2>{t('home.servicesTitle')}</h2>
                    <p className="services-intro">{t('home.servicesIntro')}</p>

                    <div className="services-container">
                        <div className="pcard1 home-gallery-card">
                            <img src="/Photos/crop1.jpg" alt="Precision crop monitoring" loading="lazy" />
                            <div className="home-card-caption">
                                {L('Soil & Root-Zone Moisture Care', 'मिट्टी और जड़ क्षेत्र नमी देखभाल', 'माती आणि मुळांच्या ओलाव्याची काळजी')}
                            </div>
                        </div>
                        <div className="pcard2 home-gallery-card">
                            <img src="/Photos/crop2.jpg" alt="Balanced irrigation and canopy health" loading="lazy" />
                            <div className="home-card-caption">
                                {L('Water Quality & Resource Savings', 'पानी की गुणवत्ता और संसाधन बचत', 'पाण्याची गुणवत्ता आणि बचत')}
                            </div>
                        </div>
                        <div className="pcard3 home-gallery-card">
                            <img src="/Photos/field2.jpg" alt="Connected field telemetry" loading="lazy" />
                            <div className="home-card-caption">
                                {L('24/7 Microclimate & Weather Alerts', '24/7 मौसम और जलवायु अलर्ट', '२४/७ हवामान आणि सूक्ष्म-हवामान इशारे')}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* SPLIT SECTION 2: AI CROP & PEST DETECTION */}
            <section className="body2 home-split home-split-reverse">
                <div className="home-split-inner home-split-inner-reverse">
                    <div className="Body2-content">
                        <span className="home-section-badge">
                            {L('CAMERA + VISION AI', 'कैमरा + विज़न AI', 'कॅमेरा + व्हिजन AI')}
                        </span>
                        <h1>{t('home.body2Title')}</h1>
                        <p>{t('home.body2Desc')}</p>
                        <div className="home-split-actions">
                            <Link to="/dashboard/plant" className="home-link-btn">
                                {L('Try Plant & Pest AI', 'फसल एवं कीट AI देखें', 'पीक व कीड AI पहा')}
                            </Link>
                        </div>
                    </div>
                    <div className="body2-image home-media-frame">
                        <img src="/Photos/Leaf5.jpg" alt="Leaf inspection for early disease detection" loading="lazy" />
                    </div>
                </div>
            </section>

            {/* SHOWCASE BAND 2: EARLY RISK DETECTION */}
            <section className="services2 home-band-light">
                <div className="home-band-inner">
                    <div className="services2-intro">
                        <h3>{t('home.services2Sub')}</h3>
                        <h2>{t('home.services2Title')}</h2>
                        <p>{t('home.services2Desc')}</p>
                    </div>

                    <div className="services2-container">
                        <div className="pcard4 home-gallery-card">
                            <img src="/Photos/Leaf1.jpg" alt="Leaf disease inspection" loading="lazy" />
                            <div className="home-card-caption">
                                {L('Early Leaf Disease Checks', 'पत्तियों के रोग की शुरुआती जांच', 'पानांवरील रोगांची लवकर तपासणी')}
                            </div>
                        </div>
                        <div className="pcard5 home-gallery-card">
                            <img src="/Photos/Plant1 (1).jpg" alt="Greenhouse plant growth monitoring" loading="lazy" />
                            <div className="home-card-caption">
                                {L('Guided Organic & IPM Remedies', 'सरल जैविक एवं सुरक्षित उपचार', 'सोपे जैविक व सुरक्षित उपाय')}
                            </div>
                        </div>
                        <div className="pcard6 home-gallery-card">
                            <img src="/Photos/leaf4.jpg" alt="Healthy foliage protection" loading="lazy" />
                            <div className="home-card-caption">
                                {L('Works Even on Limited Internet', 'कम इंटरनेट में भी भरोसेमंद', 'मर्यादित इंटरनेटवरही विश्वासार्ह')}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* FINAL CTA BANNER */}
            <section className="dtext home-cta-section">
                <div className="home-cta-card">
                    <div className="dtext-content">
                        <h1>{t('home.dtextTitle')}</h1>
                        <p>{t('home.dtextDesc')}</p>
                    </div>
                    <div className="Cont1 home-cta-actions">
                        <Link to="/contact" className="b1 home-cta-primary">{t('home.contactBtn')}</Link>
                        <Link to="/dashboard/kisan-hub" className="home-cta-secondary">
                            {L('Open Kisan Khata', 'किसान खाता खोलें', 'किसान खाते उघडा')}
                        </Link>
                    </div>
                </div>
            </section>

            <Footer />
        </div>
    );
};

export default Home;
