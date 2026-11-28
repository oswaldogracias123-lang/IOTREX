import { useEffect, useRef, useState } from 'react';
import './AiPanelsUnified.css';

/**
 * Dedicated Plant-Only Live AI Diagnostics panel.
 * Captures live canopy frames via /api/ai/live-frame-diagnose?mode=plant (Plant CV engine only — never runs pest model).
 * Renders the pixel-accurate annotated frame directly with ZERO duplicate/overlapped HTML bounding boxes.
 */
const PlantLiveDiagnostics = ({
    scanMode,
    setScanMode,
    selectedCrop = '',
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
        const cropParam = selectedCrop ? `&cropName=${encodeURIComponent(selectedCrop)}` : '';
        const res = await fetch(
            `/api/ai/live-frame-diagnose?mode=plant${cropParam}&t=${Date.now()}`,
            { cache: 'no-store' }
        );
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
                if (mounted) setErrorMsg(err?.message || 'Camera or AI unavailable');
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
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [scanMode, uploadedImage, selectedCrop]);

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
                    <div className="detection-image-container">
                        {displaySrc ? (
                            <img
                                src={displaySrc}
                                alt="Live Plant AI Diagnostics"
                                className="output-image"
                            />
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
