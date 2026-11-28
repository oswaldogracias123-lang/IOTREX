import { useEffect, useRef, useState } from 'react';
import './AiPanelsUnified.css';

/**
 * Dedicated Pest-Only Live YOLO11 Diagnostics panel.
 * Captures live frames via /api/ai/live-frame-diagnose?mode=pest (102-class IP102 YOLO11 pest model only).
 * Renders the pixel-accurate YOLO11 annotated_image directly with ZERO duplicate/overlapped HTML bounding boxes.
 */
const PestLiveDiagnostics = ({
    scanMode,
    setScanMode,
    uploadedImage = null,
    isAnalyzingUpload = false,
    manualAiResult = null,
    onLiveResult
}) => {
    const [liveFrameSrc, setLiveFrameSrc] = useState(null);
    const [liveMeta, setLiveMeta] = useState(null);
    const [isManualScanning, setIsManualScanning] = useState(false);
    const [errorMsg, setErrorMsg] = useState(null);

    const isFetchingRef = useRef(false);
    const onLiveResultRef = useRef(onLiveResult);

    useEffect(() => {
        onLiveResultRef.current = onLiveResult;
    }, [onLiveResult]);

    const runSingleFrameScan = async () => {
        const res = await fetch(`/api/ai/live-frame-diagnose?mode=pest&t=${Date.now()}`, {
            cache: 'no-store'
        });
        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        if (data && data.status === 'success') {
            return data;
        }
        return null;
    };

    const handleManualScan = async () => {
        if (isFetchingRef.current) return;
        setIsManualScanning(true);
        isFetchingRef.current = true;
        try {
            const data = await runSingleFrameScan();
            if (data) {
                setErrorMsg(null);
                if (data.annotated_image) setLiveFrameSrc(data.annotated_image);
                setLiveMeta(data);
                onLiveResultRef.current?.(data);
            }
        } catch (err) {
            setErrorMsg(err?.message || 'Scan failed');
        } finally {
            isFetchingRef.current = false;
            setIsManualScanning(false);
        }
    };

    useEffect(() => {
        if (scanMode !== 'auto' || uploadedImage) return;

        let mounted = true;
        let timerId = null;

        const loop = async () => {
            if (!mounted || scanMode !== 'auto' || uploadedImage) return;
            if (isFetchingRef.current) {
                timerId = setTimeout(loop, 80);
                return;
            }
            isFetchingRef.current = true;
            let hadError = false;
            try {
                const data = await runSingleFrameScan();
                if (mounted && data) {
                    setErrorMsg(null);
                    if (data.annotated_image) setLiveFrameSrc(data.annotated_image);
                    setLiveMeta(data);
                    onLiveResultRef.current?.(data);
                }
            } catch (err) {
                hadError = true;
                if (mounted) setErrorMsg(err?.message || 'Camera or YOLO11 unavailable');
            } finally {
                isFetchingRef.current = false;
                if (mounted && scanMode === 'auto' && !uploadedImage) {
                    timerId = setTimeout(loop, hadError ? 2500 : 120);
                }
            }
        };

        loop();
        return () => {
            mounted = false;
            if (timerId) clearTimeout(timerId);
        };
    }, [scanMode, uploadedImage]);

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
                    <div className="ai-image-wrapper">
                        {displaySrc ? (
                            <img
                                src={displaySrc}
                                alt="Live YOLO11 Pest AI Diagnostics"
                                className="output-image"
                            />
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
