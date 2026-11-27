import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

// Studio-quality Microsoft Neural Human Voices (100% free, zero API key)
const VOICE_PROFILES = {
    hi: {
        primary: 'hi-IN-SwaraNeural',
        fallback: 'hi-IN-MadhurNeural',
        rate: '-4%',
        pitch: '+0Hz'
    },
    mr: {
        primary: 'mr-IN-AarohiNeural',
        fallback: 'mr-IN-ManoharNeural',
        rate: '-4%',
        pitch: '+0Hz'
    },
    en: {
        primary: 'en-IN-NeerjaExpressiveNeural',
        fallback: 'en-IN-NeerjaNeural',
        rate: '-2%',
        pitch: '+0Hz'
    }
};

// Simple in-memory LRU cache (max 80 audio clips) for instant replay
const MAX_CACHE_ITEMS = 80;
const audioCache = new Map();

function normalizeLang(lang = 'en-IN') {
    const lower = String(lang || 'en').toLowerCase();
    if (lower.startsWith('hi')) return 'hi';
    if (lower.startsWith('mr')) return 'mr';
    return 'en';
}

function sanitizeSpeechText(text = '') {
    return String(text || '')
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
        .replace(/[*#_~`<>]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1200);
}

async function synthesizeWithVoice(text, voiceName, rate, pitch) {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, { rate, pitch });

    return new Promise((resolve, reject) => {
        const chunks = [];
        const cleanup = () => {
            try { tts.close(); } catch (_e) { }
        };
        const timeout = setTimeout(() => {
            cleanup();
            reject(new Error('Neural TTS synthesis timed out'));
        }, 12000);

        audioStream.on('data', (chunk) => chunks.push(chunk));
        audioStream.on('end', () => {
            clearTimeout(timeout);
            cleanup();
            const buf = Buffer.concat(chunks);
            if (!buf.length) {
                reject(new Error('Empty audio stream returned'));
            } else {
                resolve(buf);
            }
        });
        audioStream.on('error', (err) => {
            clearTimeout(timeout);
            cleanup();
            reject(err);
        });
    });
}

export async function generateNeuralSpeech(rawText, lang = 'en-IN') {
    const text = sanitizeSpeechText(rawText);
    if (!text) {
        throw new Error('Text is required for speech synthesis');
    }

    const langKey = normalizeLang(lang);
    const cacheKey = `${langKey}|${text}`;

    if (audioCache.has(cacheKey)) {
        const cached = audioCache.get(cacheKey);
        // Refresh LRU order
        audioCache.delete(cacheKey);
        audioCache.set(cacheKey, cached);
        return cached;
    }

    const profile = VOICE_PROFILES[langKey] || VOICE_PROFILES.en;
    let audioBuffer;

    try {
        audioBuffer = await synthesizeWithVoice(text, profile.primary, profile.rate, profile.pitch);
    } catch (primaryErr) {
        console.warn(`[TTS] Primary voice ${profile.primary} failed (${primaryErr.message}), trying fallback ${profile.fallback}`);
        audioBuffer = await synthesizeWithVoice(text, profile.fallback, profile.rate, profile.pitch);
    }

    if (audioCache.size >= MAX_CACHE_ITEMS) {
        const oldestKey = audioCache.keys().next().value;
        audioCache.delete(oldestKey);
    }
    audioCache.set(cacheKey, audioBuffer);

    return audioBuffer;
}
