// Instant Neural Human Voice Speech Engine
// Sentence-by-sentence streaming + parallel prefetch + hover pre-warm + Blob cache
// Primary: /api/tts Microsoft Neural Voices (hi-IN-SwaraNeural, mr-IN-AarohiNeural, en-IN-NeerjaExpressiveNeural)
// Fallback: Browser Web Speech API (only if offline)

let currentUtterance = null;
let currentAudio = null;
let resolveCurrentAudio = null;
let currentAbortController = null;
let isSpeakingState = false;
let activeSpeakerId = null;
let stateChangeListeners = [];
let cachedVoices = [];
let speechSessionCounter = 0;

const MAX_CLIENT_AUDIO_CACHE = 80;
const clientAudioCache = new Map();
const inFlightRequests = new Map();

const loadVoices = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const list = window.speechSynthesis.getVoices();
        if (list && list.length > 0) cachedVoices = list;
    }
    return cachedVoices;
};

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
}

export const getCurrentUtterance = () => currentUtterance;
export const getActiveSpeakerId = () => activeSpeakerId;

export const subscribeSpeechState = (listener) => {
    stateChangeListeners.push(listener);
    return () => {
        stateChangeListeners = stateChangeListeners.filter(l => l !== listener);
    };
};

const notifyStateChange = (state, speakerId = null) => {
    isSpeakingState = state;
    activeSpeakerId = state ? speakerId : null;
    stateChangeListeners.forEach(fn => fn(state, activeSpeakerId));
};

function cleanForSpeech(text) {
    return String(text || '')
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
        .replace(/[*#_~`]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizeLangTag(lang) {
    const l = String(lang || 'en-IN').toLowerCase();
    if (l.startsWith('hi')) return 'hi-IN';
    if (l.startsWith('mr')) return 'mr-IN';
    return 'en-IN';
}

// Split long text into short, natural sentences so the first chunk plays in <0.6s
function splitIntoSpeechChunks(cleanText, maxLen = 145) {
    if (!cleanText) return [];
    const rawParts = cleanText
        .split(/(?<=[।.!?])\s+/)
        .map(s => s.trim())
        .filter(Boolean);

    const chunks = [];
    let buffer = '';
    for (const part of rawParts) {
        if (!buffer) {
            buffer = part;
        } else if ((buffer.length + 1 + part.length) <= maxLen) {
            buffer += ' ' + part;
        } else {
            chunks.push(buffer);
            buffer = part;
        }
    }
    if (buffer) chunks.push(buffer);

    // If first chunk is still very long (no punctuation), split at first comma/space near 120 chars
    if (chunks.length > 0 && chunks[0].length > maxLen + 30) {
        const first = chunks.shift();
        const pieces = first.match(/.{1,125}(\s|$)/g) || [first];
        return [...pieces.map(p => p.trim()).filter(Boolean), ...chunks];
    }
    return chunks;
}

function pickBestVoice(voices, lang) {
    if (!voices || voices.length === 0) return null;
    const isHi = lang === 'hi' || lang === 'hi-IN';
    const isMr = lang === 'mr' || lang === 'mr-IN';

    const byName = (patterns, langPrefix) => {
        for (const pat of patterns) {
            const match = voices.find(v =>
                v.name.toLowerCase().includes(pat.toLowerCase()) &&
                (!langPrefix || v.lang.toLowerCase().startsWith(langPrefix))
            );
            if (match) return match;
        }
        return null;
    };

    if (isHi) {
        return (
            byName(['Google हिन्दी', 'Google Hindi', 'Swara', 'Madhur', 'Lekha (Enhanced)', 'Natural', 'Neural', 'Lekha'], 'hi') ||
            voices.find(v => v.lang.toLowerCase().startsWith('hi')) ||
            voices.find(v => v.lang.toLowerCase().includes('in'))
        );
    }
    if (isMr) {
        return (
            byName(['Aarohi', 'Manohar', 'Google मराठी', 'Natural', 'Neural'], 'mr') ||
            voices.find(v => v.lang.toLowerCase().startsWith('mr')) ||
            pickBestVoice(voices, 'hi-IN')
        );
    }
    return (
        byName(['Neerja', 'Prabhat', 'Rishi (Enhanced)', 'Veena (Enhanced)', 'Google UK English Female', 'Google US English', 'Samantha', 'Natural', 'Neural'], 'en') ||
        voices.find(v => v.lang === 'en-IN') ||
        voices.find(v => v.lang.toLowerCase().startsWith('en'))
    );
}

export const getAvailableIndianVoices = () => {
    const voices = loadVoices();
    return voices.filter(v =>
        v.lang.startsWith('hi') ||
        v.lang.startsWith('mr') ||
        v.lang.startsWith('en-IN') ||
        v.lang.startsWith('en')
    );
};

function speakWithBrowserFallback(cleanText, langTag, onEnd, speakerId, sessionId) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (sessionId === speechSessionCounter) notifyStateChange(false, null);
        return false;
    }

    const utterance = new SpeechSynthesisUtterance(cleanText);
    currentUtterance = utterance;

    const voices = loadVoices();
    const selectedVoice = pickBestVoice(voices, langTag);
    utterance.lang = langTag === 'en-IN' ? (selectedVoice?.lang || 'en-IN') : langTag;
    if (selectedVoice) utterance.voice = selectedVoice;

    utterance.rate = (langTag === 'hi-IN' || langTag === 'mr-IN') ? 0.94 : 0.98;
    utterance.pitch = 1.02;
    utterance.volume = 1.0;

    utterance.onstart = () => {
        if (sessionId === speechSessionCounter) notifyStateChange(true, speakerId);
    };
    utterance.onend = () => {
        if (currentUtterance === utterance) {
            notifyStateChange(false, null);
            currentUtterance = null;
        }
        if (onEnd) onEnd();
    };
    utterance.onerror = () => {
        if (currentUtterance === utterance) {
            notifyStateChange(false, null);
            currentUtterance = null;
        }
    };

    window.speechSynthesis.speak(utterance);
    return true;
}

async function fetchNeuralAudioUrl(chunkText, langTag, signal) {
    const cacheKey = `${langTag}|${chunkText}`;
    if (clientAudioCache.has(cacheKey)) {
        const url = clientAudioCache.get(cacheKey);
        clientAudioCache.delete(cacheKey);
        clientAudioCache.set(cacheKey, url);
        return url;
    }

    if (inFlightRequests.has(cacheKey)) {
        return inFlightRequests.get(cacheKey);
    }

    const reqPromise = (async () => {
        const res = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: chunkText, lang: langTag }),
            signal
        });
        if (!res.ok) throw new Error(`Neural TTS HTTP ${res.status}`);
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('audio')) throw new Error(`Unexpected TTS content-type: ${contentType}`);
        const blob = await res.blob();
        if (!blob || blob.size < 256) throw new Error('Empty audio blob received');

        const url = URL.createObjectURL(blob);
        if (clientAudioCache.size >= MAX_CLIENT_AUDIO_CACHE) {
            const oldestKey = clientAudioCache.keys().next().value;
            const oldUrl = clientAudioCache.get(oldestKey);
            clientAudioCache.delete(oldestKey);
            if (oldUrl) URL.revokeObjectURL(oldUrl);
        }
        clientAudioCache.set(cacheKey, url);
        return url;
    })().finally(() => {
        inFlightRequests.delete(cacheKey);
    });

    inFlightRequests.set(cacheKey, reqPromise);
    return reqPromise;
}

// Pre-warm the very first sentence on hover/focus so clicking plays in ~0ms!
export const prewarmAdvisory = (text, lang = 'hi-IN') => {
    if (!text || typeof text !== 'string') return;
    const cleanText = cleanForSpeech(text);
    if (!cleanText) return;
    const chunks = splitIntoSpeechChunks(cleanText);
    if (chunks.length === 0) return;
    const langTag = normalizeLangTag(lang);
    fetchNeuralAudioUrl(chunks[0], langTag).catch(() => { });
};

function playAudioUrl(url, sessionId) {
    return new Promise((resolve, reject) => {
        if (sessionId !== speechSessionCounter) {
            resolve('stopped');
            return;
        }
        const audio = new Audio(url);
        audio.preload = 'auto';
        currentAudio = audio;

        let settled = false;
        const cleanup = () => {
            audio.onended = null;
            audio.onerror = null;
            if (currentAudio === audio) currentAudio = null;
            if (resolveCurrentAudio === cancelPlayback) resolveCurrentAudio = null;
        };

        const cancelPlayback = () => {
            if (settled) return;
            settled = true;
            cleanup();
            try {
                audio.pause();
                audio.currentTime = 0;
                audio.removeAttribute('src');
                audio.load();
            } catch (_e) { }
            resolve('stopped');
        };

        resolveCurrentAudio = cancelPlayback;

        audio.onended = () => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve('ended');
        };
        audio.onerror = (err) => {
            if (settled) return;
            settled = true;
            cleanup();
            reject(err);
        };

        const p = audio.play();
        if (p && typeof p.catch === 'function') {
            p.catch((err) => {
                if (settled) return;
                settled = true;
                cleanup();
                reject(err);
            });
        }
    });
}

export const speakAdvisory = (text, lang = 'hi-IN', onEnd = null, speakerId = null) => {
    stopSpeech();

    if (!text || typeof text !== 'string') return false;
    const cleanText = cleanForSpeech(text);
    if (!cleanText) return false;

    const langTag = normalizeLangTag(lang);
    const chunks = splitIntoSpeechChunks(cleanText);
    if (chunks.length === 0) return false;

    const sessionId = ++speechSessionCounter;
    notifyStateChange(true, speakerId);

    const controller = new AbortController();
    currentAbortController = controller;

    (async () => {
        try {
            // Kick off first chunk immediately
            let nextUrlPromise = fetchNeuralAudioUrl(chunks[0], langTag, controller.signal);

            for (let i = 0; i < chunks.length; i++) {
                if (sessionId !== speechSessionCounter) return;
                const url = await nextUrlPromise;
                if (sessionId !== speechSessionCounter) return;

                // Prefetch the NEXT sentence while the current sentence is playing!
                if (i + 1 < chunks.length) {
                    nextUrlPromise = fetchNeuralAudioUrl(chunks[i + 1], langTag, controller.signal);
                }

                await playAudioUrl(url, sessionId);
            }

            if (sessionId === speechSessionCounter) {
                notifyStateChange(false, null);
                if (onEnd) onEnd();
            }
        } catch (err) {
            if (err?.name === 'AbortError' || sessionId !== speechSessionCounter) return;
            console.warn('[Neural TTS Fallback to Browser Speech]:', err?.message || err);
            speakWithBrowserFallback(cleanText, langTag, onEnd, speakerId, sessionId);
        }
    })();

    return true;
};

export const stopSpeech = () => {
    speechSessionCounter++;

    if (currentAbortController) {
        try { currentAbortController.abort(); } catch (_e) { }
        currentAbortController = null;
    }

    if (resolveCurrentAudio) {
        const cancel = resolveCurrentAudio;
        resolveCurrentAudio = null;
        try { cancel(); } catch (_e) { }
    }

    if (currentAudio) {
        try {
            currentAudio.onended = null;
            currentAudio.onerror = null;
            currentAudio.pause();
            currentAudio.currentTime = 0;
            currentAudio.removeAttribute('src');
            currentAudio.load();
        } catch (_e) { }
        currentAudio = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
    }

    currentUtterance = null;
    notifyStateChange(false, null);
};

export const isSpeaking = () => isSpeakingState;
