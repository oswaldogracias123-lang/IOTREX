import { useEffect, useState } from 'react';
import Header from '../../components/Header';
import Nav from '../../components/Nav';
import Footer from '../../components/Footer';
import DashboardSubNav from '../../components/DashboardSubNav';
import AudioVoiceButton from '../../components/AudioVoiceButton';
import PestLiveDiagnostics from '../../components/PestLiveDiagnostics';
import { useLanguage } from '../../context/LanguageContext';

import {
    initCharts,
    applyGraphFilter,
    downloadReport,
    destroyCharts,
    recordLivePestDetection,
    pestEvents,
    pestRecommendations,
    readImageFile
} from '../mainfunction4';

import { useRef } from 'react';
import { analyzePestImage, fetchPiCameraStatus, insertLog } from '../../api/dataService';
import { useAiScan } from '../../context/AiScanContext';
import {
    PRIORITY_META,
    pickLang,
    buildPestIntelligence,
    formatRecommendationSpeech,
    formatEventsSpeech
} from '../../utils/agronomicAdvisor';
import './pd.css';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

const PD = () => {
    const { language, t } = useLanguage();
    const {
        pestScanMode: scanMode,
        setPestScanMode: setScanMode,
        pestContinuousResults: continuousPiResults,
        setPestContinuousResults: setContinuousPiResults
    } = useAiScan();

    const [cameraConnected, setCameraConnected] = useState(true);
    const [uploadedImage, setUploadedImage] = useState(null);
    const [uploadError, setUploadError] = useState(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [aiResult, setAiResult] = useState(null);
    const [alertDismissed, setAlertDismissed] = useState(false);
    const [eventsList, setEventsList] = useState(pestEvents);
    const [recommendationsList, setRecommendationsList] = useState(pestRecommendations);

    const isFetchingCamRef = useRef(false);
    const uploadIdRef = useRef(0);
    const isMountedRef = useRef(true);
    const uploadResultTimerRef = useRef(null);

    const isHttpsHost = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const [streamSources, setStreamSources] = useState(() => (
        isHttpsHost
            ? ['https://iotrex.onrender.com/api/camera/stream', '/api/camera/capture']
            : ['/api/camera/stream', 'http://ossie.local:8080/?action=stream', '/api/camera/capture']
    ));
    const [streamSourceIndex, setStreamSourceIndex] = useState(0);

    useEffect(() => {
        if (!isHttpsHost) return;
        let cancelled = false;
        fetch('/api/camera/status')
            .then(r => (r.ok ? r.json() : null))
            .then(data => {
                const liveUrl = data?.streamUrl;
                if (!cancelled && typeof liveUrl === 'string' && liveUrl.startsWith('https://')) {
                    setStreamSources([liveUrl, 'https://iotrex.onrender.com/api/camera/stream', '/api/camera/capture']);
                    setStreamSourceIndex(0);
                    setCameraConnected(true);
                }
            })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [isHttpsHost]);

    const handleStreamError = () => {
        if (streamSourceIndex < streamSources.length - 1) {
            setStreamSourceIndex(prev => prev + 1);
        } else {
            setCameraConnected(false);
        }
    };

    const handleStreamLoad = () => {
        setCameraConnected(true);
    };

    const handlePestLiveResult = (resData) => {
        setContinuousPiResults(resData);
        setCameraConnected(true);
        if (resData?.has_pest) {
            recordLivePestDetection(resData);
        }
    };

    useEffect(() => {
        isMountedRef.current = true;
        initCharts();

        let isMounted = true;

        const checkCamera = async () => {
            if (isFetchingCamRef.current) return;
            isFetchingCamRef.current = true;
            try {
                const status = await fetchPiCameraStatus();
                if (isMounted && status && status.connected) {
                    setCameraConnected(true);
                }
            } catch (_e) {
            } finally {
                isFetchingCamRef.current = false;
            }
        };

        checkCamera();
        const camInterval = setInterval(() => {
            if (typeof document !== 'undefined' && document.hidden) return;
            checkCamera();
        }, 5000);

        return () => {
            isMounted = false;
            isMountedRef.current = false;
            if (uploadResultTimerRef.current) {
                clearTimeout(uploadResultTimerRef.current);
                uploadResultTimerRef.current = null;
            }
            destroyCharts();
            clearInterval(camInterval);
        };
    }, []);

    const handleUpload = (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
            setUploadError('Invalid file type. Please upload a JPG, PNG, or WEBP image.');
            return;
        }
        if (file.size > MAX_IMAGE_BYTES) {
            setUploadError('File too large. Maximum allowed size is 15 MB.');
            return;
        }

        setUploadError(null);
        if (uploadResultTimerRef.current) {
            clearTimeout(uploadResultTimerRef.current);
            uploadResultTimerRef.current = null;
        }
        const currentUploadId = ++uploadIdRef.current;

        readImageFile(file, async (base64Img) => {
            if (!isMountedRef.current || currentUploadId !== uploadIdRef.current) return;
            setUploadedImage(base64Img);
            setIsAnalyzing(true);
            setAiResult(null);
            setAlertDismissed(false);

            try {
                const result = await analyzePestImage({
                    image: base64Img
                });
                if (!isMountedRef.current || currentUploadId !== uploadIdRef.current) return;

                if (result) {
                    const pestName = result.detected_pest || 'Pest Detected';
                    const pCount = result.pest_count !== undefined ? result.pest_count : 1;
                    const sev = (result.severity_level || 'HIGH').toUpperCase();
                    const isPest = pCount > 0 && pestName !== 'No Pest Detected';

                    if (isPest) {
                        // Immediately dispatch alert to backend -> MongoDB & WhatsApp/Email dispatches
                        insertLog('alerts', {
                            alert_type: 'PEST_DETECTED',
                            title: `PEST DETECTED ALERT: ${pestName.toUpperCase()}`,
                            message: `Manual verification upload detected ${pCount} x ${pestName} with ${result.ai_confidence ? `${result.ai_confidence}%` : 'high'} confidence. Recommended Action: ${result.recommended_action || 'Inspect canopy immediately.'}`,
                            severity: sev,
                            module_name: 'Pest Detection',
                            status: 'ACTIVE',
                            is_read: false,
                            created_at: new Date().toISOString()
                        }).catch(err => console.warn('[Pest Alert Log Notice]:', err.message));
                    }
                }

                uploadResultTimerRef.current = setTimeout(() => {
                    uploadResultTimerRef.current = null;
                    if (!isMountedRef.current || currentUploadId !== uploadIdRef.current) return;
                    setIsAnalyzing(false);
                    setAiResult(result);
                    setAlertDismissed(false);

                    if (result) {
                        recordLivePestDetection(result);
                        const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                        const pestName = result.detected_pest || 'Pest Detected';
                        const pCount = result.pest_count !== undefined ? result.pest_count : 1;
                        const sev = (result.severity_level || 'HIGH').toUpperCase();
                        const isPest = pCount > 0 && pestName !== 'No Pest Detected';

                        setEventsList(prev => [
                            {
                                time: timeStr,
                                icon: '',
                                title: isPest
                                    ? `CRITICAL ALERT: PEST DETECTED - ${pestName.toUpperCase()}`
                                    : `MANUAL SCAN: ${pestName.toUpperCase()} IDENTIFIED`,
                                level: isPest ? sev.toLowerCase() : 'low',
                                details: [
                                    `Pest Species: ${pestName}`,
                                    `Pest Count: ${pCount}`,
                                    `AI Confidence: ${result.ai_confidence ? `${result.ai_confidence}%` : 'N/A'}`,
                                    `Action: ${result.recommended_action || 'Specimen Analyzed'}`
                                ]
                            },
                            ...prev.slice(0, 6)
                        ]);

                        if (result.recommended_action) {
                            setRecommendationsList(prev => [
                                `Manual Verification (${pestName}): ${result.recommended_action}`,
                                ...prev.slice(0, 5)
                            ]);
                        }
                    }
                }, 700);
            } catch (err) {
                console.error('Pest AI inference error:', err);
                if (isMountedRef.current && currentUploadId === uploadIdRef.current) {
                    setIsAnalyzing(false);
                }
            }
        });
    };

    const clearUpload = () => {
        uploadIdRef.current++;
        if (uploadResultTimerRef.current) {
            clearTimeout(uploadResultTimerRef.current);
            uploadResultTimerRef.current = null;
        }
        setUploadError(null);
        setUploadedImage(null);
        setIsAnalyzing(false);
        setAiResult(null);
    };

    // Calculate Overview & AI Diagnostic values based on active input source
    const isManualActive = Boolean(uploadedImage);

    let currentPestCount = '0';
    let currentPestDetected = 'No Pest Detected';
    let currentSeverity = 'CLEAR';
    let currentConfidence = '—';
    let currentTimestamp = 'Scanning...';

    if (isManualActive && aiResult) {
        currentPestCount = aiResult.pest_count !== undefined
            ? aiResult.pest_count
            : (aiResult.bounding_boxes?.length || (aiResult.detected_pest && aiResult.detected_pest !== 'No Pest Detected' ? 1 : 0));
        currentPestDetected = currentPestCount > 0 ? (aiResult.detected_pest || "Pest Detected") : "No Pest Detected";
        currentSeverity = currentPestCount === 0 ? "CLEAR" : (aiResult.severity_level || (currentPestCount >= 4 ? 'HIGH' : 'MEDIUM'));
        currentConfidence = currentPestCount === 0 ? "—" : (aiResult.ai_confidence ? `${Math.round(aiResult.ai_confidence)}%` : '—');
        currentTimestamp = aiResult.detected_at
            ? `Manual scan at ${new Date(aiResult.detected_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
            : 'Manual scan complete';
    } else if (continuousPiResults && scanMode !== 'stop') {
        const hasPest = Boolean(continuousPiResults.has_pest || (continuousPiResults.yolo?.pest_count || 0) > 0 || (continuousPiResults.bounding_boxes?.length || 0) > 0);
        const detections = continuousPiResults.yolo?.detections || continuousPiResults.detections || [];
        const countFromYolo = continuousPiResults.yolo?.pest_count ?? continuousPiResults.pest_count;

        currentTimestamp = continuousPiResults.pipeline?.last_inference_time
            ? `Live YOLO11 at ${continuousPiResults.pipeline.last_inference_time}`
            : (continuousPiResults.timestamp ? `Live YOLO11 at ${new Date(continuousPiResults.timestamp).toLocaleTimeString()}` : 'Live Scanning');

        if (hasPest && (countFromYolo > 0 || detections.length > 0)) {
            currentPestCount = countFromYolo || detections.length;
            const labels = Array.from(new Set(detections.map(d => d.label || d.class_name).filter(Boolean)));
            currentPestDetected = labels.length > 0
                ? labels.join(', ')
                : (continuousPiResults.detected_pest || continuousPiResults.pest_ai?.label || continuousPiResults.yolo?.primary_pest || 'Pest Detected');
            currentSeverity = continuousPiResults.severity_level || continuousPiResults.pest_ai?.severity || (currentPestCount >= 4 ? 'HIGH' : (currentPestCount >= 2 ? 'MEDIUM' : 'LOW'));
            const rawConf = continuousPiResults.ai_confidence || continuousPiResults.pest_ai?.confidence || continuousPiResults.yolo?.confidence;
            currentConfidence = rawConf ? `${Math.round(rawConf)}%` : '—';
        }
    } else if (scanMode === 'stop') {
        currentPestDetected = 'AI Paused';
        currentSeverity = 'PAUSED';
        currentTimestamp = 'Scanning paused';
    }

    return (
        <div className="pest-detection-page">

            <Header />
            <Nav />
            <DashboardSubNav />

            <div className="ai-model">

                <div className="head">
                    <h1>{t('pestDash.pestDetection')}</h1>
                </div>

                <div className="ai-panels">

                    {/* 1. LIVE PEST DETECTION — UNTOUCHED ORIGINAL FRAME */}
                    <div className="cam-panel live-camera">
                        <div className="cam-panel-header">
                            <h2>{t('pestDash.livePestDetection')}</h2>
                            <span className={`status-pill ${cameraConnected ? 'pill-online' : 'pill-offline'}`}>
                                <span className="status-dot"></span>
                                {cameraConnected
                                    ? (language === 'hi' ? 'ऑनलाइन' : language === 'mr' ? 'ऑनलाईन' : 'Connected')
                                    : (language === 'hi' ? 'ऑफलाइन' : language === 'mr' ? 'ऑफलाईन' : 'Disconnected')}
                            </span>
                        </div>
                        <div className="cam-frame">
                            <img
                                key={streamSources[streamSourceIndex]}
                                src={streamSources[streamSourceIndex]}
                                alt="Live Pest Detection"
                                className="cam-live-feed"
                                onError={handleStreamError}
                                onLoad={handleStreamLoad}
                                style={{ display: cameraConnected ? 'block' : 'none' }}
                            />
                            {!cameraConnected && (
                                <div className="canopy-empty-state">
                                    <svg className="empty-state-svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                        <rect x="2" y="6" width="14" height="12" rx="2" />
                                        <path d="M22 8.5l-6 3.5 6 3.5v-7z" />
                                        <line x1="2" y1="2" x2="22" y2="22" />
                                    </svg>
                                    <p className="empty-state-title">Waiting for Pi Camera...</p>
                                </div>
                            )}
                        </div>
                        <div className="ai-panel-footer ai-panel-footer-between">
                            <span className="ai-footer-meta">
                                {cameraConnected ? 'Live MJPEG Stream • Pest Feed' : 'Camera Offline'}
                            </span>
                            <button
                                type="button"
                                className="ai-ctrl-btn"
                                onClick={() => {
                                    setStreamSourceIndex(0);
                                    setCameraConnected(true);
                                }}
                            >
                                Reconnect
                            </button>
                        </div>
                    </div>

                    {/* 2. DEDICATED PEST-ONLY LIVE YOLO11 DIAGNOSTIC PANEL (ZERO OVERLAPPED BOXES) */}
                    <PestLiveDiagnostics
                        scanMode={scanMode}
                        setScanMode={setScanMode}
                        uploadedImage={uploadedImage}
                        isAnalyzingUpload={isAnalyzing}
                        manualAiResult={aiResult}
                        onLiveResult={handlePestLiveResult}
                    />

                    {/* 3. MANUAL VERIFICATION */}
                    <div className="cam-panel manual-upload">
                        <div className="cam-panel-header">
                            <h2>MANUAL VERIFICATION</h2>
                            <span className={`status-pill ${uploadedImage ? (isAnalyzing ? 'pill-analyzing' : 'pill-upload') : 'pill-idle'}`}>
                                <span className="status-dot"></span>
                                {uploadedImage ? (isAnalyzing ? 'Analyzing' : 'Ready') : 'Awaiting Input'}
                            </span>
                        </div>
                        <div className="upload-container">
                            {uploadedImage ? (
                                <div className="upload-preview-wrapper">
                                    <img
                                        src={uploadedImage}
                                        alt="Uploaded pest specimen"
                                        className="upload-preview-image"
                                    />
                                    {isAnalyzing && (
                                        <div className="upload-analyzing-badge">
                                            <span className="upload-spinner"></span>
                                            Scanning Pest Photo...
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <label htmlFor="pestUpload" className="upload-dropzone">
                                    <div className="upload-icon-circle">
                                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                            <polyline points="17 8 12 3 7 8"/>
                                            <line x1="12" y1="3" x2="12" y2="15"/>
                                        </svg>
                                    </div>
                                    <span className="upload-label-text">Click or Drag Specimen Photo Here</span>
                                    <span className="upload-hint">Supports JPG, PNG, WEBP (Max 15MB)</span>
                                    <span className="upload-badge-tag">READY FOR VERIFICATION</span>
                                </label>
                            )}
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                id="pestUpload"
                                onChange={handleUpload}
                                hidden
                            />
                            {uploadError && (
                                <p role="alert" style={{ color: '#dc2626', fontSize: '12px', fontWeight: 600, margin: '8px 0 0', textAlign: 'center' }}>
                                    {uploadError}
                                </p>
                            )}
                        </div>
                        <div className="ai-panel-footer">
                            <label htmlFor="pestUpload" className={`ai-ctrl-btn ${uploadedImage ? '' : 'is-primary'}`}>
                                {uploadedImage ? 'Change Image' : 'Upload Pest Photo'}
                            </label>
                            {uploadedImage && (
                                <button
                                    type="button"
                                    className="ai-ctrl-btn is-danger"
                                    onClick={clearUpload}
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>

                </div>

            </div>

            {/* 4. OVERVIEW SECTION */}
            <div className="dashboard">

                {!alertDismissed && (
                    <div className={`pest-alert-banner banner-${currentSeverity.toLowerCase()}`} style={{ margin: '0 0 20px 0' }}>
                        <div className="alert-banner-left">
                            <div className="alert-banner-text">
                                <h3>
                                    {currentPestCount > 0
                                        ? `PEST DETECTED ALERT: ${currentPestDetected.toUpperCase()} (${currentSeverity} SEVERITY)`
                                        : 'SYSTEM HEALTH ALERT: BIO-SECURITY RISK CONTROLLED'}
                                </h3>
                                <p>
                                    {currentPestCount > 0
                                        ? `Optical AI scanning reports ${currentPestCount} active ${currentPestDetected} detected in greenhouse canopy.`
                                        : 'Optical AI scanning reports low aphid and whitefly activity across all greenhouse sectors. Targeted bio-pesticide sprayers on standby.'}
                                </p>
                            </div>
                        </div>
                        <div className="alert-banner-actions">
                            <AudioVoiceButton
                                text={currentPestCount > 0 ? `Pest detected alert: ${currentPestDetected} at ${currentSeverity} severity.` : 'Pest bio-security is stable. Optical scanning reports zero active threat.'}
                                label="Speak Alert"
                            />
                            <span className="alert-status-pill">
                                {currentPestCount > 0 ? `${currentConfidence} Match` : 'Active Monitor'}
                            </span>
                            <button
                                type="button"
                                className="alert-close-btn"
                                onClick={() => setAlertDismissed(true)}
                                title="Dismiss notification"
                                aria-label="Dismiss notification"
                            >
                                ✕
                            </button>
                        </div>
                    </div>
                )}

                <div className="overview">

                    <div className="head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <h1>OVERVIEW</h1>
                        <AudioVoiceButton
                            text={`Pest Monitoring Overview. Pest Detected: ${currentPestDetected}. Pest Count: ${currentPestCount}. Severity: ${currentSeverity}. AI Confidence: ${currentConfidence}. Last Updated: ${currentTimestamp}.`}
                            hindiText={`कीट निगरानी अवलोकन। पाया गया कीट: ${currentPestDetected}। कीटों की संख्या: ${currentPestCount}। गंभीरता: ${currentSeverity}। एआई विश्वसनीयता: ${currentConfidence}। अंतिम अपडेट: ${currentTimestamp}।`}
                            label="Speak Overview"
                        />
                    </div>

                    <div className="main">

                        <div className="left">

                            <div className="box2">
                                <h2>PEST DETECTED</h2>
                                <p className="unit" id="pestDetected">{currentPestDetected}</p>
                            </div>

                        </div>

                        <div className="right">

                            <div className="box3">
                                <h2>PEST COUNT</h2>
                                <p className="unit" id="pestCount">{currentPestCount}</p>
                            </div>

                            <div className="box4">
                                <h2>SEVERITY</h2>
                                <p className={`unit severity-indicator sev-${currentSeverity.toLowerCase()}`} id="severity">
                                    {currentSeverity}
                                </p>
                            </div>

                            <div className="box5">
                                <h2>AI CONFIDENCE</h2>
                                <p className="unit" id="aiConfidence">{currentConfidence}</p>
                            </div>

                            <div className="box51">
                                <h2>LAST UPDATED</h2>
                                <p className="unit" id="lastUpdated">{currentTimestamp}</p>
                            </div>

                        </div>

                    </div>

                </div>

            </div>

            <div className="dashboard2">

                <div className="controls">

                    <div className="head">
                        <h1>CONTROLS</h1>
                    </div>

                    <div className="panel">

                        <div className="filters">

                            <h2>FILTER</h2>

                            <div className="m1">

                                <input
                                    type="radio"
                                    name="graphFilter"
                                    id="daily"
                                    defaultChecked
                                    onChange={() => applyGraphFilter('daily')}
                                />
                                <label htmlFor="daily">DAILY</label>

                                <input
                                    type="radio"
                                    name="graphFilter"
                                    id="weekly"
                                    onChange={() => applyGraphFilter('weekly')}
                                />
                                <label htmlFor="weekly">WEEKLY</label>

                                <input
                                    type="radio"
                                    name="graphFilter"
                                    id="monthly"
                                    onChange={() => applyGraphFilter('monthly')}
                                />
                                <label htmlFor="monthly">MONTHLY</label>

                            </div>

                        </div>

                    </div>

                </div>

            </div>

            <div className="graphs">

                <div className="glayout">

                    <div className="head">
                        <h1>GRAPHS</h1>
                    </div>

                    <div className="pest-charts-grid">

                        {/* Chart 1: Pest Detection Trend (Full width) */}
                        <div className="pest-chart-card full-width">
                            <div className="chart-card-header">
                                <h3>PEST DETECTION TREND</h3>
                            </div>
                            <div className="chart-card-body">
                                <canvas id="PestDetectionTrendChart"></canvas>
                            </div>
                        </div>

                        {/* Chart 2: Pest Type Distribution (Half width) */}
                        <div className="pest-chart-card half-width">
                            <div className="chart-card-header">
                                <h3>PEST TYPE DISTRIBUTION</h3>
                            </div>
                            <div className="chart-card-body">
                                <canvas id="PestTypeDistributionChart"></canvas>
                            </div>
                        </div>

                        {/* Chart 3: Pest Severity (Half width) */}
                        <div className="pest-chart-card half-width">
                            <div className="chart-card-header">
                                <h3>PEST SEVERITY</h3>
                            </div>
                            <div className="chart-card-body">
                                <canvas id="PestSeverityChart"></canvas>
                            </div>
                        </div>

                        {/* Chart 4: Pest Detections by Location (Half width) */}
                        <div className="pest-chart-card half-width">
                            <div className="chart-card-header">
                                <h3>PEST DETECTIONS BY LOCATION</h3>
                            </div>
                            <div className="chart-card-body">
                                <canvas id="PestLocationChart"></canvas>
                            </div>
                        </div>

                        {/* Chart 5: Pest Activity by Time (Half width) */}
                        <div className="pest-chart-card half-width">
                            <div className="chart-card-header">
                                <h3>PEST ACTIVITY BY TIME</h3>
                            </div>
                            <div className="chart-card-body">
                                <canvas id="PestActivityTimeChart"></canvas>
                            </div>
                        </div>

                    </div>

                </div>

            </div>

            <div className="alert-section-wrapper">

                {!alertDismissed && (
                    <div className={`pest-alert-banner banner-${currentSeverity.toLowerCase()}`}>
                        <div className="alert-banner-left">
                            <div className="alert-banner-text">
                                <h3>
                                    {currentPestCount > 0
                                        ? `AI VISION DIAGNOSIS: ${currentPestDetected.toUpperCase()} (${currentSeverity} SEVERITY)`
                                        : 'SYSTEM HEALTH ALERT: BIO-SECURITY RISK CONTROLLED'}
                                </h3>
                                <p>
                                    {currentPestCount > 0
                                        ? `Optical AI scanning reports ${currentPestCount} active ${currentPestDetected} detected in greenhouse canopy.`
                                        : 'Optical AI scanning reports low aphid and whitefly activity across all greenhouse sectors. Targeted bio-pesticide sprayers on standby.'}
                                </p>
                            </div>
                        </div>
                        <div className="alert-banner-actions">
                            <AudioVoiceButton
                                text={currentPestCount > 0 ? `Pest detected: ${currentPestDetected} at ${currentSeverity} severity.` : 'Pest bio-security is stable. Optical scanning reports zero active threat.'}
                                hindiText={currentPestCount > 0 ? `कीट पहचान: ${currentPestDetected}, गंभीरता: ${currentSeverity}।` : 'कीट जैव-सुरक्षा स्थिर है। कोई सक्रिय कीट खतरा नहीं मिला।'}
                                marathiText={currentPestCount > 0 ? `कीड आढळली: ${currentPestDetected}, तीव्रता: ${currentSeverity}.` : 'पीक जैव-सुरक्षा स्थिर आहे. कोणतीही सक्रिय कीड आढळली नाही.'}
                                label="Speak Alert"
                            />
                            <span className="alert-status-pill">
                                {currentPestCount > 0 ? `${currentConfidence} Match` : 'Active Monitor'}
                            </span>
                            <button
                                type="button"
                                className="alert-close-btn"
                                onClick={() => setAlertDismissed(true)}
                                title="Dismiss notification"
                                aria-label="Dismiss notification"
                            >
                                ✕
                            </button>
                        </div>
                    </div>
                )}

                <div className="insights">
                    {(() => {
                        const { events: smartPestEvents, recommendations: smartPestRecs } = buildPestIntelligence(
                            currentPestDetected,
                            currentPestCount,
                            currentSeverity,
                            currentConfidence
                        );
                        return (
                            <>
                                <div className="events-panel">
                                    <div className="head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                        <div>
                                            <h1>PEST DETECTION ALERTS & SYSTEM EVENTS</h1>
                                            <p className="subtext">Entomological telemetry logs and optical detection observations</p>
                                        </div>
                                        <AudioVoiceButton
                                            text={formatEventsSpeech(smartPestEvents, { en: 'Pest Detection Alerts and System Events' }, 'en')}
                                            hindiText={formatEventsSpeech(smartPestEvents, { hi: 'कीट पहचान अलर्ट एवं सिस्टम घटनाएं' }, 'hi')}
                                            marathiText={formatEventsSpeech(smartPestEvents, { mr: 'कीड शोध इशारे आणि सिस्टम नोंदी' }, 'mr')}
                                            label="Speak Events"
                                        />
                                    </div>

                                    <div className="events-list">
                                        {smartPestEvents.map((event, idx) => {
                                            const lines = Array.isArray(event.details) ? event.details : (event.details?.[language] || event.details?.en || []);
                                            return (
                                                <div className={`event-item level-${event.level}`} key={idx}>
                                                    <div className="event-item-top">
                                                        <span className="event-icon">{event.icon}</span>
                                                        <div className="event-item-text">
                                                            <div className="event-title">{pickLang(event.title, language)}</div>
                                                            <div className="event-time">{event.time}</div>
                                                        </div>
                                                    </div>
                                                    <ul className="event-details">
                                                        {lines.map((line, i) => (
                                                            <li key={i}>{line}</li>
                                                        ))}
                                                    </ul>
                                                    {event.actionHint && (
                                                        <div className="event-action-hint">
                                                            <strong>{language === 'hi' ? 'सुझाव:' : language === 'mr' ? 'शिफारस केलेली कृती:' : 'Recommended Action:'}</strong>{' '}
                                                            {pickLang(event.actionHint, language)}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="intelligence-panel">
                                    <div className="head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                                        <div>
                                            <h1>D. PEST INTELLIGENCE & RECOMMENDATIONS</h1>
                                            <p className="subtext">
                                                Automated pest mitigation observations and recommendations
                                            </p>
                                        </div>
                                        <AudioVoiceButton
                                            text={formatRecommendationSpeech(smartPestRecs, 'en')}
                                            hindiText={formatRecommendationSpeech(smartPestRecs, 'hi')}
                                            marathiText={formatRecommendationSpeech(smartPestRecs, 'mr')}
                                            label="Read All"
                                        />
                                    </div>

                                    <ul className="intelligence-list">
                                        {smartPestRecs.map((rec, idx) => {
                                            const meta = PRIORITY_META[rec.priority] || PRIORITY_META.ADVISORY;
                                            return (
                                                <li
                                                    key={idx}
                                                    className="smart-rec-item"
                                                    style={{ borderLeftColor: meta.color, background: meta.bg }}
                                                >
                                                    <div className="smart-rec-body">
                                                        <div className="smart-rec-top">
                                                            <span
                                                                className="smart-rec-badge"
                                                                style={{ background: meta.color, color: '#ffffff' }}
                                                            >
                                                                {pickLang(meta.label, language)}
                                                            </span>
                                                            <span className="smart-rec-title">{pickLang(rec.title, language)}</span>
                                                        </div>
                                                        <p className="smart-rec-action">{pickLang(rec.action, language)}</p>
                                                    </div>
                                                    <AudioVoiceButton
                                                        text={`${pickLang(rec.title, 'en')}. ${pickLang(rec.action, 'en')}`}
                                                        hindiText={`${pickLang(rec.title, 'hi')}। ${pickLang(rec.action, 'hi')}`}
                                                        marathiText={`${pickLang(rec.title, 'mr')}. ${pickLang(rec.action, 'mr')}`}
                                                        label="Listen"
                                                        className="btn-micro"
                                                    />
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </div>
                            </>
                        );
                    })()}
                </div>

            </div>

            <div className="downc">

                <div className="dlayout">

                    <div className="head">
                        <h1>Download Reports</h1>
                    </div>

                    <button onClick={() => downloadReport('daily')}>Daily</button>
                    <button onClick={() => downloadReport('weekly')}>Weekly</button>
                    <button onClick={() => downloadReport('monthly')}>Monthly</button>

                </div>

            </div>

            <Footer />

        </div>
    );
};

export default PD;