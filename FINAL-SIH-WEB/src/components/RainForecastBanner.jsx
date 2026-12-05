import { useEffect, useState } from 'react';
import { fetchWeatherForecast, getCachedWeatherForecast } from '../api/dataService';

const RainForecastBanner = ({ sseStatus = 'connecting' }) => {
    const [forecast, setForecast] = useState(() => getCachedWeatherForecast());
    const [isLowBandwidth, setIsLowBandwidth] = useState(() => {
        try {
            const conn = navigator?.connection || navigator?.mozConnection || navigator?.webkitConnection;
            return Boolean(conn?.saveData || ['slow-2g', '2g', '3g'].includes(conn?.effectiveType));
        } catch {
            return false;
        }
    });

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            const data = await fetchWeatherForecast();
            if (mounted && data && data.status === 'success') {
                setForecast(data);
            }
        };
        load();
        const timer = setInterval(load, 10 * 60 * 1000);

        const conn = navigator?.connection || navigator?.mozConnection || navigator?.webkitConnection;
        const handleConnChange = () => {
            if (!mounted) return;
            setIsLowBandwidth(Boolean(conn?.saveData || ['slow-2g', '2g', '3g'].includes(conn?.effectiveType)));
        };
        if (conn?.addEventListener) conn.addEventListener('change', handleConnChange);

        return () => {
            mounted = false;
            clearInterval(timer);
            if (conn?.removeEventListener) conn.removeEventListener('change', handleConnChange);
        };
    }, []);

    const shouldSkip = Boolean(forecast?.shouldSkipIrrigation);
    const prob = forecast?.maxRainProbability6h ?? forecast?.next6h?.maxRainProbability ?? 0;
    const rainMm = forecast?.totalPrecipitationMm6h ?? forecast?.next6h?.totalRainMm ?? 0;
    const locName = forecast?.location?.name || 'Farm Location';
    const summaryText = forecast?.summary || forecast?.advisory || 'Checking hyperlocal 6-hour rain forecast...';

    return (
        <div style={{ marginBottom: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                    padding: '10px 16px',
                    borderRadius: '10px',
                    background: shouldSkip ? '#eff6ff' : '#f8fafc',
                    border: `1px solid ${shouldSkip ? '#93c5fd' : '#e2e8f0'}`,
                    fontSize: '13px',
                    color: '#1e293b'
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <span
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '3px 9px',
                            borderRadius: '999px',
                            fontSize: '11px',
                            fontWeight: 700,
                            background: shouldSkip ? '#2563eb' : '#16a34a',
                            color: '#ffffff'
                        }}
                    >
                        {shouldSkip ? 'AUTO-SKIP IRRIGATION' : 'OPEN-METEO FORECAST'}
                    </span>
                    <span>
                        <strong>{locName}:</strong> {summaryText}
                    </span>
                    {forecast && (
                        <span style={{ color: '#475569', fontSize: '12px' }}>
                            (Next 6h: <strong>{prob}%</strong> chance · <strong>{rainMm} mm</strong>)
                        </span>
                    )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', fontWeight: 700 }}>
                    {isLowBandwidth && (
                        <span
                            style={{
                                padding: '3px 8px',
                                borderRadius: '999px',
                                background: '#fef3c7',
                                color: '#92400e'
                            }}
                        >
                            2G/3G DATA SAVER
                        </span>
                    )}
                    <span
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '3px 8px',
                            borderRadius: '999px',
                            background: sseStatus === 'connected' ? '#dcfce7' : '#f1f5f9',
                            color: sseStatus === 'connected' ? '#166534' : '#475569'
                        }}
                    >
                        <span
                            style={{
                                width: '7px',
                                height: '7px',
                                borderRadius: '50%',
                                background: sseStatus === 'connected' ? '#16a34a' : '#94a3b8'
                            }}
                        />
                        {sseStatus === 'connected' ? 'LIVE SSE STREAM' : 'SYNCING'}
                    </span>
                </div>
            </div>
        </div>
    );
};

export default RainForecastBanner;
