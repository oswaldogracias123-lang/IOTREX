import { useState, useEffect } from 'react';
import { useLanguage } from '../context/LanguageContext';

const OfflineLiteBanner = () => {
    const { language } = useLanguage();
    const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const [liteMode, setLiteMode] = useState(() => localStorage.getItem('iotrex_rural_lite_mode') === 'true');

    useEffect(() => {
        const onOnline = () => setOnline(true);
        const onOffline = () => setOnline(false);
        const onLiteToggle = () => setLiteMode(localStorage.getItem('iotrex_rural_lite_mode') === 'true');

        window.addEventListener('online', onOnline);
        window.addEventListener('offline', onOffline);
        window.addEventListener('iotrex-lite-change', onLiteToggle);
        return () => {
            window.removeEventListener('online', onOnline);
            window.removeEventListener('offline', onOffline);
            window.removeEventListener('iotrex-lite-change', onLiteToggle);
        };
    }, []);

    useEffect(() => {
        if (liteMode) {
            document.body.classList.add('rural-lite-mode');
        } else {
            document.body.classList.remove('rural-lite-mode');
        }
    }, [liteMode]);

    if (online && !liteMode) return null;

    const text = !online
        ? (language === 'hi'
            ? 'ऑफ़लाइन मोड सक्रिय — अंतिम सिंक किया गया खेत डेटा और जैविक उपचार ऑफ़लाइन उपलब्ध हैं।'
            : language === 'mr'
                ? 'ऑफलाईन मोड सुरू आहे — शेवटचा जतन केलेला डेटा आणि जैविक उपचार ऑफलाईन उपलब्ध आहेत.'
                : 'Offline Mode Active — Showing cached farm telemetry & offline organic guides.')
        : (language === 'hi'
            ? '2G/3G ग्रामीण लाइट मोड चालू — कम डेटा उपयोग के लिए भारी एनिमेशन बंद हैं।'
            : language === 'mr'
                ? '2G/3G ग्रामीण लाईट मोड सुरू — कमी डेटा वापरासाठी हलका इंटरफेस सक्रिय आहे.'
                : '2G/3G Rural Lite Mode ON — Low-bandwidth data saver active.');

    return (
        <div
            data-no-translate="true"
            style={{
                background: !online ? '#991b1b' : '#1e3a8a',
                color: '#ffffff',
                padding: '7px 14px',
                fontSize: '12px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                flexWrap: 'wrap'
            }}
        >
            <span>{text}</span>
            {liteMode && (
                <button
                    type="button"
                    onClick={() => {
                        localStorage.setItem('iotrex_rural_lite_mode', 'false');
                        setLiteMode(false);
                        window.dispatchEvent(new Event('iotrex-lite-change'));
                    }}
                    style={{
                        background: 'rgba(255,255,255,0.2)',
                        color: '#ffffff',
                        border: '1px solid rgba(255,255,255,0.4)',
                        borderRadius: '999px',
                        padding: '2px 10px',
                        fontSize: '11px',
                        cursor: 'pointer'
                    }}
                >
                    {language === 'hi' ? 'लाइट मोड बंद करें' : language === 'mr' ? 'लाईट मोड बंद करा' : 'Disable Lite Mode'}
                </button>
            )}
        </div>
    );
};

export default OfflineLiteBanner;
