import { useState, useEffect, useId } from 'react';
import { speakAdvisory, stopSpeech, subscribeSpeechState, prewarmAdvisory } from '../utils/speechService';
import { useLanguage } from '../context/LanguageContext';
import { translateTextToHindi, prepareHindiSpeechText } from '../utils/hindiTranslator';
import { translateTextToMarathi, prepareMarathiSpeechText } from '../utils/marathiTranslator';

const AudioVoiceButton = ({ text, hindiText, marathiText, label = 'Voice Advisory', className = '' }) => {
    const { language } = useLanguage();
    const buttonId = useId();
    const [speaking, setSpeaking] = useState(false);

    useEffect(() => {
        const unsubscribe = subscribeSpeechState((isSpeakingNow, activeId) => {
            setSpeaking(Boolean(isSpeakingNow && activeId === buttonId));
        });
        return () => unsubscribe();
    }, [buttonId]);

    const resolveTargetSpeech = () => {
        if (language === 'hi') {
            return { targetText: prepareHindiSpeechText(hindiText || text || ''), targetLang: 'hi-IN' };
        }
        if (language === 'mr') {
            return { targetText: prepareMarathiSpeechText(marathiText || text || ''), targetLang: 'mr-IN' };
        }
        return { targetText: text || '', targetLang: 'en-IN' };
    };

    const handlePrewarm = () => {
        if (speaking) return;
        const { targetText, targetLang } = resolveTargetSpeech();
        if (targetText) prewarmAdvisory(targetText, targetLang);
    };

    const handleToggleSpeak = () => {
        if (speaking) {
            stopSpeech();
            setSpeaking(false);
            return;
        }

        const { targetText, targetLang } = resolveTargetSpeech();
        speakAdvisory(targetText, targetLang, null, buttonId);
    };

    const getButtonLabel = () => {
        if (speaking) {
            if (language === 'hi') return 'रोकें';
            if (language === 'mr') return 'थांबवा';
            return 'Stop Audio';
        }
        if (language === 'hi') return translateTextToHindi(label, false);
        if (language === 'mr') return translateTextToMarathi(label, false);
        return label;
    };

    return (
        <button
            type="button"
            className={`audio-voice-btn ${speaking ? 'is-speaking' : ''} ${className}`}
            onClick={handleToggleSpeak}
            onMouseEnter={handlePrewarm}
            onTouchStart={handlePrewarm}
            title={speaking ? 'Click to stop audio' : 'Listen to this section'}
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '7px 14px',
                lineHeight: 1.15,
                textAlign: 'center',
                background: speaking ? '#dc2626' : '#1b5e20',
                color: '#ffffff',
                border: 'none',
                borderRadius: '20px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: speaking ? '0 0 10px rgba(220, 38, 38, 0.5)' : '0 2px 6px rgba(27, 94, 32, 0.25)',
                whiteSpace: 'nowrap'
            }}
        >
            {speaking && (
                <span
                    style={{
                        display: 'inline-block',
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: '#ffffff',
                        animation: 'pulse 1s infinite'
                    }}
                />
            )}
            <span>{getButtonLabel()}</span>
        </button>
    );
};

export default AudioVoiceButton;
