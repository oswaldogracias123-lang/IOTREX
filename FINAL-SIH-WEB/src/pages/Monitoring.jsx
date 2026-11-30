import Header from '../components/Header';
import Nav from '../components/Nav';
import Footer from '../components/Footer';
import { useLanguage } from '../context/LanguageContext';
import './Monitoring.css';

const Monitoring = () => {
    const { t } = useLanguage();

    return (
        <div>
            <Header />
            <Nav />

            <div className="hero-text">
                <img src="/Photos/montechmain.jpg" alt="IOTREX Monitoring Technology" />
                <div className="hero-content">
                    <h1>{t('monitoring.heroTitle')}</h1>
                    <p>{t('monitoring.heroSubtitle')}</p>
                </div>
            </div>

            <section className="section">
                <div className="card1">
                    <div className="image1">
                        <img src="/Photos/WaterPump.jpg" alt="Soil Moisture & Automatic Irrigation" loading="lazy" decoding="async" />
                    </div>
                    <div className="content1">
                        <h2>{t('monitoring.card1Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card1Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            ESP32-S3 Edge Node + Soil Moisture Sensor<br />
                            Automated Water Pump Relay (Auto &amp; Manual Control)
                        </p>
                    </div>
                </div>

                <div className="card2">
                    <div className="image2">
                        <img src="/Photos/WtaerTank.jpg" alt="Water Quality & Chemistry Monitoring" loading="lazy" decoding="async" />
                    </div>
                    <div className="content2">
                        <h2>{t('monitoring.card2Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card2Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            pH, TDS &amp; Turbidity Water Probes<br />
                            Real-Time Irrigation Water Quality Scoring
                        </p>
                    </div>
                </div>

                <div className="card3">
                    <div className="image3">
                        <img src="/Photos/Lighttube.jpg" alt="Light Intensity & Automated Grow Lights" loading="lazy" decoding="async" />
                    </div>
                    <div className="content3">
                        <h2>{t('monitoring.card3Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card3Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            Ambient Light Sensing + Smart Grow Light Relay<br />
                            Automatic Low-Light Switching
                        </p>
                    </div>
                </div>

                <div className="card4">
                    <div className="image4">
                        <img src="/Photos/Leaf1.jpg" alt="Unified YOLO11 Plant Disease & Endangered Flora AI" loading="lazy" decoding="async" />
                    </div>
                    <div className="content4">
                        <h2>{t('monitoring.card4Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card4Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            Raspberry Pi + USB Crop Camera<br />
                            YOLO11 Plant Health &amp; Disease Vision AI
                        </p>
                    </div>
                </div>

                <div className="card5">
                    <div className="image5">
                        <img src="/Photos/Sensors1.jpg" alt="Atmospheric Climate, Gas & Rainfall Node" loading="lazy" decoding="async" />
                    </div>
                    <div className="content5">
                        <h2>{t('monitoring.card5Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card5Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            Temperature, Humidity, Gas &amp; Rain Sensors<br />
                            Smart Risk Assessment &amp; Irrigation Advisory Engine
                        </p>
                    </div>
                </div>

                <div className="card6">
                    <div className="image6">
                        <img src="/Photos/crop4.jpg" alt="YOLO11 102-Class Pest Detection AI" loading="lazy" decoding="async" />
                    </div>
                    <div className="content6">
                        <h2>{t('monitoring.card6Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card6Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            Raspberry Pi Live Camera + YOLO11 Pest AI<br />
                            Early Pest Localization &amp; Organic Spray Advice
                        </p>
                    </div>
                </div>

                <div className="card7">
                    <div className="image7">
                        <img src="/Photos/Laptop8.jpg" alt="IOTREX Full-Stack Web, Neural Voice & Kisan Khata" loading="lazy" decoding="async" />
                    </div>
                    <div className="content7">
                        <h2>{t('monitoring.card7Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card7Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            React Web Dashboard + Offline-Resilient Sync<br />
                            EN / HI / MR Voice Assistant, Kisan Khata &amp; WhatsApp/Email Alerts
                        </p>
                    </div>
                </div>
            </section>

            <Footer />
        </div>
    );
};

export default Monitoring;
