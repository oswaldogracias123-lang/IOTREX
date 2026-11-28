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
                        <img src="/Photos/WaterPump.jpg" alt="Soil Moisture & Automatic Irrigation" />
                    </div>
                    <div className="content1">
                        <h2>{t('monitoring.card1Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card1Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            ESP32-S3 (ESP-IDF FreeRTOS Firmware)<br />
                            Capacitive Soil Moisture Sensor + ADS1115 16-bit I2C ADC<br />
                            Active-LOW 5V Relay Module (GPIO 17)<br />
                            12V DC Irrigation Water Pump<br />
                            Auto / Manual Cloud &amp; Local Control
                        </p>
                    </div>
                </div>

                <div className="card2">
                    <div className="image2">
                        <img src="/Photos/WtaerTank.jpg" alt="Water Quality & Chemistry Monitoring" />
                    </div>
                    <div className="content2">
                        <h2>{t('monitoring.card2Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card2Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            ESP32-S3 + ADS1115 16-bit ADC<br />
                            Analog pH Sensor Probe (0–14 pH)<br />
                            TDS / EC Dissolved Solids Sensor (ppm)<br />
                            Optical Water Turbidity Sensor (NTU)<br />
                            Composite Water Quality Score (0–100)
                        </p>
                    </div>
                </div>

                <div className="card3">
                    <div className="image3">
                        <img src="/Photos/Lighttube.jpg" alt="Light Intensity & Automated Grow Lights" />
                    </div>
                    <div className="content3">
                        <h2>{t('monitoring.card3Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card3Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            ESP32-S3 I2C Bus<br />
                            BH1750 Digital Ambient Light Sensor (Lux)<br />
                            Active-LOW 5V Relay Module (GPIO 1)<br />
                            LED Grow Light Array<br />
                            Automatic Low-Light Threshold Switching
                        </p>
                    </div>
                </div>

                <div className="card4">
                    <div className="image4">
                        <img src="/Photos/Leaf1.jpg" alt="Unified YOLO11 Plant Disease & Endangered Flora AI" />
                    </div>
                    <div className="content4">
                        <h2>{t('monitoring.card4Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card4Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            Raspberry Pi + USB Canopy Camera (MJPG-Streamer)<br />
                            YOLO11n PlantDoc Model (plant.pt — 29 Crop &amp; Disease Classes)<br />
                            YOLO11n Endangered Indian Flora Model (endangered.pt — 12 IUCN Species + 6 Disease Symptoms)<br />
                            OpenCV Chlorophyll / Chlorosis / Necrosis Fallback<br />
                            FastAPI + PyTorch Real-Time Inference Engine
                        </p>
                    </div>
                </div>

                <div className="card5">
                    <div className="image5">
                        <img src="/Photos/Sensors1.jpg" alt="Atmospheric Climate, Gas & Rainfall Node" />
                    </div>
                    <div className="content5">
                        <h2>{t('monitoring.card5Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card5Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            ESP32-S3 Atmospheric Telemetry Node<br />
                            DHT22 Digital Temperature &amp; Humidity Sensor<br />
                            MQ-2 Combustible Gas &amp; Smoke Sensor<br />
                            Raindrop Precipitation Sensor Module<br />
                            Heat Index, Dew Point, VPD &amp; Evapotranspiration (ET₀) Engine
                        </p>
                    </div>
                </div>

                <div className="card6">
                    <div className="image6">
                        <img src="/Photos/crop4.jpg" alt="YOLO11 102-Class Pest Detection AI" />
                    </div>
                    <div className="content6">
                        <h2>{t('monitoring.card6Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card6Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            Raspberry Pi Live Canopy Vision Feed<br />
                            YOLO11 IP102 Insect Pest Model (best.pt — 102 Pest Classes)<br />
                            Real-Time Bounding Box Localization &amp; Severity Scoring<br />
                            Automated Integrated Pest Management (IPM) Advisories<br />
                            USB Serial &amp; Wi-Fi Auto-Bridge + MongoDB Atlas &amp; Redis
                        </p>
                    </div>
                </div>

                <div className="card7">
                    <div className="image7">
                        <img src="/Photos/Laptop8.jpg" alt="IOTREX Full-Stack Web, Neural Voice & Kisan Khata" />
                    </div>
                    <div className="content7">
                        <h2>{t('monitoring.card7Title')}</h2>
                        <p>
                            <b>{t('monitoring.infoLabel')}</b><br />
                            {t('monitoring.card7Info')}
                        </p>
                        <p>
                            <b>{t('monitoring.techLabel')}</b><br />
                            React 19 + Vite 8 + Refresh-Proof Chart.js Telemetry<br />
                            Node.js Cloud Backend (Render) + Vercel Global Frontend<br />
                            MongoDB Atlas + Redis Offline-First Sync Pipeline<br />
                            English / Hindi / Marathi UI + Instant Neural Human Voice (/api/tts)<br />
                            Ask IOTREX Voice Assistant, Multi-Crop Govt-Rate Kisan Khata &amp; 7 AM WhatsApp Brief
                        </p>
                    </div>
                </div>
            </section>

            <Footer />
        </div>
    );
};

export default Monitoring;
