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

// Simple in-memory LRU cache (max 80 audio clips) + in-flight coalescing for instant replay
const MAX_CACHE_ITEMS = 80;
const audioCache = new Map();
const inFlightTts = new Map();

function normalizeLang(lang = 'en-IN') {
    const lower = String(lang || 'en').toLowerCase();
    if (lower.startsWith('hi')) return 'hi';
    if (lower.startsWith('mr')) return 'mr';
    return 'en';
}

function sanitizeSpeechText(text = '') {
    return String(text || '')
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
        .replace(/&/g, ' and ')
        .replace(/[*#_~`<>]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1200);
}

function synthesizeWithVoice(text, voiceName, rate, pitch) {
    return new Promise((resolve, reject) => {
        const tts = new MsEdgeTTS();
        let audioStream = null;
        let settled = false;

        const cleanup = () => {
            if (audioStream) {
                try { audioStream.destroy(); } catch (_e) { }
            }
            try { tts.close(); } catch (_e) { }
        };

        const finish = (err, buf) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            cleanup();
            if (err) {
                reject(err);
            } else {
                resolve(buf);
            }
        };

        const timeout = setTimeout(() => {
            finish(new Error('Neural TTS synthesis timed out'));
        }, 12000);

        tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3)
            .then(() => {
                if (settled) return;
                const streamObj = tts.toStream(text, { rate, pitch });
                audioStream = streamObj?.audioStream;
                if (!audioStream) {
                    return finish(new Error('Failed to initialize TTS audio stream'));
                }

                const chunks = [];
                audioStream.on('data', (chunk) => chunks.push(chunk));
                audioStream.on('end', () => {
                    const buf = Buffer.concat(chunks);
                    if (!buf.length) {
                        finish(new Error('Empty audio stream returned'));
                    } else {
                        finish(null, buf);
                    }
                });
                audioStream.on('error', (err) => {
                    finish(err);
                });
            })
            .catch((err) => {
                finish(err);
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

    if (inFlightTts.has(cacheKey)) {
        return inFlightTts.get(cacheKey);
    }

    const synthesisPromise = (async () => {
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
    })().finally(() => {
        inFlightTts.delete(cacheKey);
    });

    inFlightTts.set(cacheKey, synthesisPromise);
    return synthesisPromise;
}
