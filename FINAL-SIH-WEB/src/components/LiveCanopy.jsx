import { useState, useCallback, useEffect, useRef } from 'react';
import { useLanguage } from '../context/LanguageContext';
import './LiveCanopy.css';

const RENDER_STREAM_URL = 'https://iotrex.onrender.com/api/camera/stream';
const LOCAL_PROXY_STREAM_URL = '/api/camera/stream';
const CAPTURE_FALLBACK_URL = '/api/camera/capture';

const LiveCanopy = ({
    title = 'LIVE CANOPY',
    isAnalyzing = false
}) => {
    const { language } = useLanguage();
    const isHttpsHost = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const [sources, setSources] = useState(() => (
        isHttpsHost
            ? [RENDER_STREAM_URL, CAPTURE_FALLBACK_URL]
            : [LOCAL_PROXY_STREAM_URL, 'http://ossie.local:8080/?action=stream', CAPTURE_FALLBACK_URL]
    ));
    const [sourceIdx, setSourceIdx] = useState(0);
    const [streamError, setStreamError] = useState(false);
    const isMountedRef = useRef(true);
    const imgRef = useRef(null);

    // Resolve live HTTPS tunnel URL on cloud hosts + stream cleanup on unmount
    useEffect(() => {
        isMountedRef.current = true;
        if (isHttpsHost) {
            fetch('/api/camera/status')
                .then(r => (r.ok ? r.json() : null))
                .then(data => {
                    const liveUrl = data?.streamUrl;
                    if (isMountedRef.current && typeof liveUrl === 'string' && liveUrl.startsWith('https://')) {
                        setSources([liveUrl, RENDER_STREAM_URL, CAPTURE_FALLBACK_URL]);
                        setSourceIdx(0);
                        setStreamError(false);
                    }
                })
                .catch(() => {});
        }
        const currentImg = imgRef.current;
        return () => {
            isMountedRef.current = false;
            if (currentImg) {
                currentImg.onerror = null;
                currentImg.onload = null;
            }
        };
    }, [isHttpsHost]);

    const handleRefreshStream = useCallback(() => {
        if (isMountedRef.current) {
            setStreamError(false);
            setSourceIdx(0);
        }
    }, []);

    const handleImageError = useCallback(() => {
        if (isMountedRef.current) {
            if (sourceIdx < sources.length - 1) {
                setSourceIdx(prev => prev + 1);
            } else {
                setStreamError(true);
            }
        }
    }, [sourceIdx, sources.length]);

    const currentStreamUrl = sources[sourceIdx] || CAPTURE_FALLBACK_URL;

    const defaultTitle = language === 'hi' ? 'लाइव फसल दृश्य' : language === 'mr' ? 'थेट पीक कॅमेरा' : 'LIVE CANOPY';

    return (
        <div className="live-canopy-panel">
            <div className="live-canopy-header">
                <h2 className="live-canopy-title">{title === 'LIVE CANOPY' ? defaultTitle : title}</h2>
            </div>

            <div className="live-canopy-frame-container">
                {!streamError ? (
                    <img
                        ref={imgRef}
                        src={currentStreamUrl}
                        alt="Live Canopy"
                        className="live-canopy-stream-img"
                        onError={handleImageError}
                        onLoad={() => setStreamError(false)}
                    />
                ) : (
                    <div className="live-canopy-offline">
                        <div className="offline-icon-box">
                            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <polygon points="23 7 16 12 23 17 23 7"/>
                                <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
                            </svg>
                        </div>
                        <div className="offline-title">{language === 'hi' ? 'कैमरा उपलब्ध नहीं है' : language === 'mr' ? 'कॅमेरा उपलब्ध नाही' : 'Camera unavailable'}</div>
                        <div className="offline-actions">
                            <button
                                type="button"
                                className="btn-canopy-retry"
                                onClick={handleRefreshStream}
                            >
                                {language === 'hi' ? 'पुनः प्रयास करें' : language === 'mr' ? 'पुन्हा प्रयत्न करा' : 'Retry'}
                            </button>
                        </div>
                    </div>
                )}

                {/* Laser / Radar Optical Scanning HUD */}
                {isAnalyzing && (
                    <div className="canopy-scanning-hud">
                        <div className="canopy-laser-bar" />
                    </div>
                )}
            </div>
        </div>
    );
};

export default LiveCanopy;
