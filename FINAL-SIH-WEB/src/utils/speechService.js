
let currentUtterance = null;
let isSpeakingState = false;
let activeSpeakerId = null;
let stateChangeListeners = [];
let cachedVoices = [];

const loadVoices = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const list = window.speechSynthesis.getVoices();
        if (list && list.length > 0) {
            cachedVoices = list;
        }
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
            byName(['Google हिन्दी', 'Google Hindi', 'Swara', 'Madhur', 'Kiyara', 'Neel', 'Lekha (Enhanced)', 'Lekha (Premium)', 'Natural', 'Neural', 'Enhanced', 'Lekha'], 'hi') ||
            voices.find(v => v.lang.toLowerCase().startsWith('hi')) ||
            voices.find(v => v.lang.toLowerCase().includes('in'))
        );
    }

    if (isMr) {
        return (
            byName(['Aarohi', 'Manohar', 'Google मराठी', 'Natural', 'Neural', 'Enhanced'], 'mr') ||
            voices.find(v => v.lang.toLowerCase().startsWith('mr')) ||
            pickBestVoice(voices, 'hi-IN')
        );
    }

    // English: prioritize warm, natural neural/enhanced voices (Indian English & Google/Apple Neural)
    return (
        byName(['Neerja', 'Prabhat', 'Isha (Enhanced)', 'Rishi (Enhanced)', 'Veena (Enhanced)', 'Google UK English Female', 'Google US English', 'Samantha (Enhanced)', 'Ava (Premium)', 'Zoe (Premium)', 'Natural', 'Neural', 'Enhanced', 'Rishi', 'Veena', 'Samantha', 'Karen', 'Daniel'], 'en') ||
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

export const speakAdvisory = (text, lang = 'hi-IN', onEnd = null, speakerId = null) => {
    if (!('speechSynthesis' in window)) {
        console.warn('[Speech Engine] Speech synthesis not supported in this browser.');
        return false;
    }

    stopSpeech();

    if (!text || typeof text !== 'string') return false;

    const cleanText = text
        .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
        .replace(/[*#_~]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    if (!cleanText) return false;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    currentUtterance = utterance;

    const voices = loadVoices();
    const selectedVoice = pickBestVoice(voices, lang);

    if (lang === 'hi' || lang === 'hi-IN') {
        utterance.lang = 'hi-IN';
    } else if (lang === 'mr' || lang === 'mr-IN') {
        utterance.lang = 'mr-IN';
    } else {
        utterance.lang = selectedVoice?.lang || 'en-IN';
    }

    if (selectedVoice) {
        utterance.voice = selectedVoice;
    }

    // Natural conversational pacing
    utterance.rate = (lang === 'hi' || lang === 'hi-IN') ? 0.94 : 0.98;
    utterance.pitch = 1.02;
    utterance.volume = 1.0;

    utterance.onstart = () => {
        notifyStateChange(true, speakerId);
    };

    utterance.onend = () => {
        if (currentUtterance === utterance) {
            notifyStateChange(false, null);
            currentUtterance = null;
        }
        if (onEnd) onEnd();
    };

    utterance.onerror = (e) => {
        console.warn('[Speech Engine Error]:', e);
        if (currentUtterance === utterance) {
            notifyStateChange(false, null);
            currentUtterance = null;
        }
    };

    notifyStateChange(true, speakerId);
    window.speechSynthesis.speak(utterance);
    return true;
};

export const stopSpeech = () => {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        notifyStateChange(false, null);
        currentUtterance = null;
    }
};

export const isSpeaking = () => isSpeakingState;
