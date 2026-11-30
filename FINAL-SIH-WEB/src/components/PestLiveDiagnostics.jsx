import { useEffect, useRef, useState } from 'react';
import './AiPanelsUnified.css';

/**
 * Dedicated Pest-Only Live YOLO11 Diagnostics panel.
 * Captures live frames via /api/ai/live-frame-diagnose?mode=pest (102-class IP102 YOLO11 pest model only).
 * Renders the pixel-accurate YOLO11 annotated_image directly with ZERO duplicate/overlapped HTML bounding boxes.
 */
const PEST_CACHE_KEY = 'iotrex_ai_pest_last_v1';
const PEST_FRAME_KEY = 'iotrex_ai_pest_frame_v1';

const PestLiveDiagnostics = ({
    scanMode,
    setScanMode,
    uploadedImage = null,
    isAnalyzingUpload = false,
    manualAiResult = null,
    onLiveResult
}) => {
    const [liveFrameSrc, setLiveFrameSrc] = useState(() => {
        try { return localStorage.getItem(PEST_FRAME_KEY) || '/api/camera/stream'; } catch { return '/api/camera/stream'; }
    });
    const [liveMeta, setLiveMeta] = useState(() => {
        try {
            const raw = localStorage.getItem(PEST_CACHE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch { return null; }
    });
    const [isManualScanning, setIsManualScanning] = useState(false);
    const [errorMsg, setErrorMsg] = useState(null);

    const isFetchingRef = useRef(false);
    const firstFastDoneRef = useRef(false);
    const onLiveResultRef = useRef(onLiveResult);
    const isMountedRef = useRef(true);
    const abortControllerRef = useRef(null);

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
            localStorage.setItem(PEST_CACHE_KEY, JSON.stringify(light));
            if (img && img.length < 350000) {
                localStorage.setItem(PEST_FRAME_KEY, img);
            }
        } catch {}
    };

    const runSingleFrameScan = async (fast = false) => {
        const fastParam = fast ? '&fast=1' : '';
        abortControllerRef.current?.abort();
        const controller = new AbortController();
        abortControllerRef.current = controller;
        const timer = setTimeout(() => controller.abort(), 9000);
        try {
            const res = await fetch(`/api/ai/live-frame-diagnose?mode=pest${fastParam}&t=${Date.now()}`, {
                cache: 'no-store',
                signal: controller.signal
            });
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
                const useFast = !firstFastDoneRef.current;
                firstFastDoneRef.current = true;
                const data = await runSingleFrameScan(useFast);
                if (mounted && data) {
                    setErrorMsg(null);
                    if (data.annotated_image) setLiveFrameSrc(data.annotated_image);
                    saveMeta(data);
                    onLiveResultRef.current?.(data);
                }
            } catch (err) {
                hadError = true;
                if (mounted && err?.name !== 'AbortError') setErrorMsg(err?.message || 'Camera or YOLO11 unavailable');
            } finally {
                isFetchingRef.current = false;
                if (mounted && scanMode === 'auto' && !uploadedImage) {
                    timerId = setTimeout(loop, hadError ? 2000 : 500);
                }
            }
        };

        loop();
        return () => {
            mounted = false;
            if (timerId) clearTimeout(timerId);
            abortControllerRef.current?.abort();
        };
    }, [scanMode, uploadedImage]);

    const activeData = uploadedImage ? manualAiResult : liveMeta;
    const rawBoxes = activeData?.bounding_boxes || activeData?.boxes || [];
    const activeDets = activeData?.yolo?.detections || activeData?.detections || [];
    const normalizedBoxes = (Array.isArray(rawBoxes) ? rawBoxes : [])
        .map((b, idx) => {
            const det = activeDets[idx];
            const x = Number(b?.x ?? b?.left ?? 0);
            const y = Number(b?.y ?? b?.top ?? 0);
            const width = Number(b?.width ?? 0);
            const height = Number(b?.height ?? 0);
            if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
            const label = b?.label || det?.class_name || det?.label || activeData?.detected_pest || 'Pest';
            const conf = b?.conf ?? det?.confidence_pct ?? (det?.confidence ? Math.round(det.confidence * 100) : activeData?.ai_confidence);
            return { x, y, width, height, label, conf };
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
        ? (isAnalyzingUpload ? 'Analyzing Pest...' : 'Manual Verification')
        : (liveMeta ? (scanMode === 'auto' ? 'Live Pest YOLO11' : 'AI Paused') : 'Awaiting Telemetry');

    const activeCount = uploadedImage
        ? (manualAiResult?.pest_count || 0)
        : (liveMeta?.pest_count || 0);
    const activePest = uploadedImage
        ? (manualAiResult?.detected_pest || null)
        : (liveMeta?.detected_pest || null);
    const activeConf = uploadedImage
        ? (manualAiResult?.ai_confidence ? `${Math.round(manualAiResult.ai_confidence)}%` : '')
        : (liveMeta?.ai_confidence ? `${Math.round(liveMeta.ai_confidence)}%` : '');

    const hudText = uploadedImage
        ? (isAnalyzingUpload
            ? 'Running YOLO11 Pest Inference...'
            : (activeCount > 0 && activePest
                ? `${activePest} | ${activeCount} Detected (${activeConf})`
                : 'No Pest Detected'))
        : (liveMeta
            ? (activeCount > 0 && activePest
                ? `${activePest} | ${activeCount} Detected (${activeConf})`
                : `Live YOLO11 Scanning • No Pest (${liveMeta.inference_ms || '--'} ms)`)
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
                    <div className="ai-image-wrapper" style={{ position: 'relative' }}>
                        {displaySrc ? (
                            <>
                                <img
                                    src={displaySrc}
                                    alt="Live YOLO11 Pest AI Diagnostics"
                                    className={`output-image ${uploadedImage ? 'is-upload' : ''}`}
                                />
                                {!hasBakedAnnotatedImage && normalizedBoxes.length > 0 && (
                                    <div className="ai-bbox-overlay" aria-label="Pest AI Bounding Boxes">
                                        {normalizedBoxes.map((box, idx) => (
                                            <div
                                                key={`${box.label}-${idx}`}
                                                className="ai-bbox-rect is-pest"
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
                                {errorMsg ? `Pest AI: ${errorMsg}` : 'Initializing Live YOLO11 Pest Diagnostics...'}
                            </div>
                        )}

                        {uploadedImage && isAnalyzingUpload && (
                            <div className="ai-scanning-overlay">
                                <div className="scanner-laser-bar"></div>
                                <div className="scanning-hud-tag">
                                    <span className="radar-ping"></span>
                                    <span>Running YOLO11 Inference...</span>
                                </div>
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

export default PestLiveDiagnostics;
