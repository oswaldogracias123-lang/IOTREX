/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useRef, useMemo } from 'react';

const AiScanContext = createContext();

function loadCachedAi(key) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    } catch { return null; }
}

export const AiScanProvider = ({ children }) => {
    // Pest AI persistent state (hydrated synchronously on frame 1 — 0ms reload!)
    const [pestScanMode, setPestScanMode] = useState('auto'); // 'auto' | 'stop'
    const [pestContinuousResults, setPestContinuousResults] = useState(() => loadCachedAi('iotrex_ai_pest_last_v1'));
    const [pestLiveFrameUrl, setPestLiveFrameUrl] = useState(() => {
        try { return localStorage.getItem('iotrex_ai_pest_frame_v1') || null; } catch { return null; }
    });
    const pestLastProcessedCycleRef = useRef(null);

    // Crop AI persistent state (hydrated synchronously on frame 1 — 0ms reload!)
    const [cropScanMode, setCropScanMode] = useState('auto'); // 'auto' | 'stop'
    const [cropContinuousResult, setCropContinuousResult] = useState(() => loadCachedAi('iotrex_ai_plant_last_v1'));
    const [cropLiveFrameUrl, setCropLiveFrameUrl] = useState(() => {
        try { return localStorage.getItem('iotrex_ai_plant_frame_v1') || null; } catch { return null; }
    });
    const cropLastProcessedCycleRef = useRef(null);

    const value = useMemo(
        () => ({
            pestScanMode,
            setPestScanMode,
            pestContinuousResults,
            setPestContinuousResults,
            pestLiveFrameUrl,
            setPestLiveFrameUrl,
            pestLastProcessedCycleRef,

            cropScanMode,
            setCropScanMode,
            cropContinuousResult,
            setCropContinuousResult,
            cropLiveFrameUrl,
            setCropLiveFrameUrl,
            cropLastProcessedCycleRef
        }),
        [
            pestScanMode,
            pestContinuousResults,
            pestLiveFrameUrl,
            cropScanMode,
            cropContinuousResult,
            cropLiveFrameUrl
        ]
    );

    return (
        <AiScanContext.Provider value={value}>
            {children}
        </AiScanContext.Provider>
    );
};

export const useAiScan = () => {
    const context = useContext(AiScanContext);
    if (!context) {
        throw new Error('useAiScan must be used within an AiScanProvider');
    }
    return context;
};
