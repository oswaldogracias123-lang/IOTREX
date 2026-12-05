import { useEffect, useRef, useState } from 'react';
import './AiPanelsUnified.css';

/**
 * Dedicated Plant-Only Live AI Diagnostics panel.
 * Captures live canopy frames via /api/ai/live-frame-diagnose?mode=plant (Plant CV engine only — never runs pest model).
 * Renders the pixel-accurate annotated frame directly with ZERO duplicate/overlapped HTML bounding boxes.
 */
const PLANT_CACHE_KEY = 'iotrex_ai_plant_last_v1';
const PLANT_FRAME_KEY = 'iotrex_ai_plant_frame_v1';

const PlantLiveDiagnostics = ({
    scanMode,
    setScanMode,
    selectedCrop = '',
    uploadedImage = null,
    isAnalyzingUpload = false,
    manualAiResult = null,
    onLiveResult
}) => {
    const [liveFrameSrc, setLiveFrameSrc] = useState(() => {
        try { return localStorage.getItem(PLANT_FRAME_KEY) || '/api/camera/stream'; } catch { return '/api/camera/stream'; }
    });
    const [liveMeta, setLiveMeta] = useState(() => {
        try {
            const raw = localStorage.getItem(PLANT_CACHE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch { return null; }
    });
    const [isManualScanning, setIsManualScanning] = useState(false);
    const [errorMsg, setErrorMsg] = useState(null);

    const isFetchingRef = useRef(false);
    const missedFramesRef = useRef(0);
    const lastValidDataRef = useRef(null);
    const onLiveResultRef = useRef(onLiveResult);
    const isMountedRef = useRef(true);
    const abortControllerRef = useRef(null);
    const isHttpsHost = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const apiBase = isHttpsHost ? 'https://iotrex.onrender.com' : '';

    useEffect(() => {
        onLiveResultRef.current = onLiveResult;
    }, [onLiveResult]);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
            abortControllerRef.current?.abort();
            abortControllerRef.current = null;
        };
    }, []);

    const saveMeta = (data) => {
        setLiveMeta(data);
        try {
            const { annotated_image: img, ...light } = data || {};
            localStorage.setItem(PLANT_CACHE_KEY, JSON.stringify(light));
            if (img && img.length < 350000) {
                localStorage.setItem(PLANT_FRAME_KEY, img);
            }
        } catch {}
    };

    const runSingleFrameScan = async () => {
        const cropParam = selectedCrop ? `&cropName=${encodeURIComponent(selectedCrop)}` : '';
        abortControllerRef.current?.abort();
        const controller = new AbortController();
        abortControllerRef.current = controller;
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
            const res = await fetch(
                `${apiBase}/api/ai/live-frame-diagnose?mode=plant${cropParam}&t=${Date.now()}`,
                { cache: 'no-store', signal: controller.signal }
            );
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            const data = await res.json();
            if (data && data.status === 'success') {
                return data;
            }
            return null;
        } finally {
            clearTimeout(timer);
            if (abortControllerRef.current === controller) {
                abortControllerRef.current = null;
            }
        }
    };

    const handleManualScan = async () => {
        if (isFetchingRef.current) return;
        setIsManualScanning(true);
        isFetchingRef.current = true;
        try {
            const data = await runSingleFrameScan();
            if (isMountedRef.current && data) {
                setErrorMsg(null);
                if (data.annotated_image) setLiveFrameSrc(data.annotated_image);
                saveMeta(data);
                onLiveResultRef.current?.(data);
            }
        } catch (err) {
            if (isMountedRef.current && err?.name !== 'AbortError') {
                setErrorMsg(err?.message || 'Scan failed');
            }
        } finally {
            isFetchingRef.current = false;
            if (isMountedRef.current) {
                setIsManualScanning(false);
            }
        }
    };

    useEffect(() => {
        if (scanMode !== 'auto' || uploadedImage) {
            abortControllerRef.current?.abort();
            return;
        }

        let mounted = true;
        let timerId = null;

        const loop = async () => {
            if (!mounted || scanMode !== 'auto' || uploadedImage) return;
            if (typeof document !== 'undefined' && document.hidden) {
                timerId = setTimeout(loop, 1000);
                return;
            }
            if (isFetchingRef.current) {
                timerId = setTimeout(loop, 250);
                return;
            }
            isFetchingRef.current = true;
            let hadError = false;
            try {
                const data = await runSingleFrameScan();
                if (mounted && data) {
                    setErrorMsg(null);
                    if (data.annotated_image) setLiveFrameSrc(data.annotated_image);
                    if (data.has_plant) {
                        missedFramesRef.current = 0;
                        lastValidDataRef.current = data;
                        saveMeta(data);
                        onLiveResultRef.current?.(data);
                    } else if (lastValidDataRef.current && missedFramesRef.current < 2) {
                        missedFramesRef.current += 1;
                        const held = {
                            ...lastValidDataRef.current,
                            annotated_image: data.annotated_image || lastValidDataRef.current.annotated_image,
                            timestamp: data.timestamp,
                            pipeline: data.pipeline
                        };
                        saveMeta(held);
                        onLiveResultRef.current?.(held);
                    } else {
                        saveMeta(data);
                        onLiveResultRef.current?.(data);
                    }
                }
            } catch (err) {
                hadError = true;
                if (mounted && err?.name !== 'AbortError') setErrorMsg(err?.message || 'Camera or AI unavailable');
            } finally {
                isFetchingRef.current = false;
                if (mounted && scanMode === 'auto' && !uploadedImage) {
                    timerId = setTimeout(loop, hadError ? 500 : 80);
                }
            }
        };

        loop();
        return () => {
            mounted = false;
            if (timerId) clearTimeout(timerId);
            abortControllerRef.current?.abort();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [scanMode, uploadedImage, selectedCrop]);

    const activeData = uploadedImage ? manualAiResult : liveMeta;
    const rawBoxes = activeData?.bounding_boxes || activeData?.boxes || [];
    const normalizedBoxes = (Array.isArray(rawBoxes) ? rawBoxes : [])
        .map((b, idx) => {
            const det = activeData?.detections?.[idx];
            const x = Number(b?.x ?? b?.left ?? 0);
            const y = Number(b?.y ?? b?.top ?? 0);
            const width = Number(b?.width ?? 0);
            const height = Number(b?.height ?? 0);
            if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
            const label = b?.label || det?.class_name || det?.label || activeData?.disease_name || 'Plant Canopy';
            const conf = b?.conf ?? det?.confidence_pct ?? (det?.confidence ? Math.round(det.confidence * 100) : null);
            const isHealthy = /healthy|canopy/i.test(label) && !/blight|spot|rot|mold|virus|rust|scab|lesion|chlorosis|necrosis|mildew/i.test(label);
            return { x, y, width, height, label, conf, isHealthy };
        })
        .filter(Boolean);

    const hasBakedAnnotatedImage = Boolean(activeData?.annotated_image);

    const displaySrc = uploadedImage
        ? (manualAiResult?.annotated_image || uploadedImage)
        : liveFrameSrc;

    const statusClass = uploadedImage
        ? (isAnalyzingUpload ? 'pill-analyzing' : 'pill-upload')
        : (liveMeta ? (scanMode === 'auto' ? 'pill-online' : 'pill-idle') : 'pill-idle');

    const statusText = uploadedImage
        ? (isAnalyzingUpload ? 'Analyzing Plant...' : 'Manual Verification')
        : (liveMeta ? (scanMode === 'auto' ? 'Live Plant AI' : 'AI Paused') : 'Awaiting Canopy');

    const hudText = uploadedImage
        ? (isAnalyzingUpload
            ? 'Analyzing Plant Specimen...'
            : (manualAiResult?.disease_name
                ? `${manualAiResult.disease_name} | Health ${manualAiResult.health_score || '--'}`
                : 'No Plant Foliage Detected'))
        : (liveMeta
            ? (liveMeta.has_plant
                ? `${liveMeta.disease_name || 'Plant Detected'} | Health ${liveMeta.health_score || '--'} (${liveMeta.inference_ms || '--'} ms)`
                : `Scanning Canopy • No Plant in View (${liveMeta.inference_ms || '--'} ms)`)
            : null);

    return (
        <div className="cam-panel output-section">
            <div className="cam-panel-header">
                <h2>AI DIAGNOSTICS</h2>
                <span className={`status-pill ${statusClass}`}>
                    <span className="status-dot"></span>
                    {statusText}
                </span>
            </div>

            <div className="output-frame">
                <div className="ai-output-container">
                    <div className="detection-image-container" style={{ position: 'relative' }}>
                        {displaySrc ? (
                            <>
                                <img
                                    src={displaySrc}
                                    alt="Live Plant AI Diagnostics"
                                    className={`output-image ${uploadedImage ? 'is-upload' : ''}`}
                                />
                                {!hasBakedAnnotatedImage && normalizedBoxes.length > 0 && (
                                    <div className="ai-bbox-overlay" aria-label="Plant AI Bounding Boxes">
                                        {normalizedBoxes.map((box, idx) => (
                                            <div
                                                key={`${box.label}-${idx}`}
                                                className={`ai-bbox-rect ${box.isHealthy ? 'is-healthy' : 'is-disease'}`}
                                                style={{
                                                    left: `${Math.max(0, Math.min(98, box.x))}%`,
                                                    top: `${Math.max(0, Math.min(98, box.y))}%`,
                                                    width: `${Math.max(2, Math.min(100 - box.x, box.width))}%`,
                                                    height: `${Math.max(2, Math.min(100 - box.y, box.height))}%`
                                                }}
                                            >
                                                <span className="ai-bbox-tag">
                                                    {box.label}{box.conf ? ` ${Math.round(box.conf)}%` : ''}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        ) : (
                            <div style={{ color: '#94a3b8', fontSize: '12px', fontWeight: 600 }}>
                                {errorMsg ? `Plant AI: ${errorMsg}` : 'Initializing Live Plant Diagnostics...'}
                            </div>
                        )}

                        {hudText && (
                            <div className="ai-unified-hud-pill">
                                <span className="ai-unified-hud-dot"></span>
                                <span>{hudText}</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="ai-panel-footer">
                <button
                    type="button"
                    className={`ai-ctrl-btn ${scanMode === 'auto' ? 'is-auto-active' : ''}`}
                    onClick={() => setScanMode('auto')}
                >
                    <span className="ai-ctrl-dot"></span>
                    AUTO SCAN {scanMode === 'auto' ? '(ACTIVE)' : ''}
                </button>

                <button
                    type="button"
                    className="ai-ctrl-btn is-manual"
                    onClick={handleManualScan}
                    disabled={isManualScanning}
                >
                    {isManualScanning ? 'SCANNING...' : 'MANUAL SCAN'}
                </button>

                <button
                    type="button"
                    className={`ai-ctrl-btn ${scanMode === 'stop' ? 'is-stop-active' : ''}`}
                    onClick={() => setScanMode('stop')}
                >
                    <span className="ai-ctrl-dot"></span>
                    STOP
                </button>
            </div>
        </div>
    );
};

export default PlantLiveDiagnostics;
