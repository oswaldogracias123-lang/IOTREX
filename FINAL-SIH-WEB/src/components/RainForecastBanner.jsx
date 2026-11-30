import { useEffect, useState } from 'react';
import { fetchWeatherForecast, getCachedWeatherForecast } from '../api/dataService';

const RainForecastBanner = ({ sseStatus = 'connecting' }) => {
    const [forecast, setForecast] = useState(() => getCachedWeatherForecast());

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
        return () => {
            mounted = false;
            clearInterval(timer);
        };
    }, []);

    const shouldSkip = Boolean(forecast?.shouldSkipIrrigation);
    const prob = forecast?.next6h?.maxRainProbability ?? 0;
    const rainMm = forecast?.next6h?.totalRainMm ?? 0;
    const locName = forecast?.location?.name || 'Farm Location';

    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
                padding: '10px 16px',
                marginBottom: '14px',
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
                    <strong>{locName}:</strong>{' '}
                    {forecast?.advisory || 'Checking hyperlocal 6-hour rain forecast...'}
                </span>
                {forecast?.next6h && (
                    <span style={{ color: '#475569', fontSize: '12px' }}>
                        (Next 6h: <strong>{prob}%</strong> chance · <strong>{rainMm} mm</strong>)
                    </span>
                )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', fontWeight: 700 }}>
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
    );
};

export default RainForecastBanner;
