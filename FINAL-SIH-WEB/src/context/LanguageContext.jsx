/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Chart } from 'chart.js';
import { translations } from '../locales/translations';
import { translateTextToHindi, toDevanagariDigits, registerHindiChartPlugin } from '../utils/hindiTranslator';
import { translateTextToMarathi } from '../utils/marathiTranslator';

registerHindiChartPlugin(Chart);

const LanguageContext = createContext();

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'CODE', 'PRE', 'OPTION']);
const SUPPORTED_LANGUAGES = ['en', 'hi', 'mr'];

export const LanguageProvider = ({ children }) => {
    const [language, setLanguageState] = useState(() => {
        const saved = localStorage.getItem('envirox_language') || 'en';
        return SUPPORTED_LANGUAGES.includes(saved) ? saved : 'en';
    });

    // Preserve exact original English text per DOM TextNode so switching EN <-> HI <-> MR restores cleanly
    const originalTextMapRef = useRef(new WeakMap());

    useEffect(() => {
        localStorage.setItem('envirox_language', language);
        document.documentElement.lang = language;

        // Immediately re-render all active Chart.js charts in the selected language (titles, legends, axes, Devanagari ticks)
        try {
            if (Chart && Chart.instances) {
                Object.values(Chart.instances).forEach((c) => {
                    if (c && typeof c.update === 'function') c.update('none');
                });
            }
        } catch (_e) { }

        const root = document.getElementById('root');
        if (!root) return;

        const origMap = originalTextMapRef.current;

        const translateForLang = (text, targetLang) => {
            if (targetLang === 'hi') return translateTextToHindi(text, true);
            if (targetLang === 'mr') return translateTextToMarathi(text, true);
            return text;
        };

        const processTextNode = (node) => {
            if (!node || node.nodeType !== Node.TEXT_NODE) return;
            const parent = node.parentElement;
            if (!parent || SKIP_TAGS.has(parent.tagName)) return;
            if (parent.closest('[data-no-translate="true"]')) return;

            const currentVal = node.nodeValue;
            if (!currentVal || !currentVal.trim()) return;

            const entry = origMap.get(node);

            if (language === 'hi' || language === 'mr') {
                // Determine clean source text: if node currently holds a previous translation, start from its original English text
                const sourceText = (entry && currentVal === entry.translated) ? entry.original : currentVal;
                if (!entry || entry.lang !== language || currentVal !== entry.translated) {
                    const translated = translateForLang(sourceText, language);
                    origMap.set(node, { original: sourceText, translated, lang: language });
                    if (translated !== currentVal) {
                        node.nodeValue = translated;
                    }
                }
            } else {
                // Restore original English text when switching back to 'en'
                if (entry && currentVal === entry.translated && entry.original !== currentVal) {
                    node.nodeValue = entry.original;
                }
            }
        };

        const walkAndTranslate = (container) => {
            const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null);
            let n;
            while ((n = walker.nextNode())) {
                processTextNode(n);
            }
        };

        walkAndTranslate(root);

        if (language === 'en') return;

        // Keep dynamically updating live sensor readings & numbers translated in real time
        let rafScheduled = false;
        let rafId = null;
        const observer = new MutationObserver(() => {
            if (rafScheduled) return;
            rafScheduled = true;
            rafId = requestAnimationFrame(() => {
                rafScheduled = false;
                rafId = null;
                walkAndTranslate(root);
            });
        });

        observer.observe(root, {
            childList: true,
            subtree: true,
            characterData: true
        });

        return () => {
            observer.disconnect();
            if (rafId !== null) cancelAnimationFrame(rafId);
        };
    }, [language]);

    const setLanguage = useCallback((lang) => {
        if (SUPPORTED_LANGUAGES.includes(lang)) {
            setLanguageState(lang);
        }
    }, []);

    const toggleLanguage = useCallback(() => {
        setLanguageState((prev) => {
            const idx = SUPPORTED_LANGUAGES.indexOf(prev);
            return SUPPORTED_LANGUAGES[(idx + 1) % SUPPORTED_LANGUAGES.length];
        });
    }, []);

    const t = useCallback((path, fallback = '') => {
        if (!path) return fallback;
        const keys = path.split('.');

        let current = translations[language];
        for (const k of keys) {
            if (current && typeof current === 'object' && k in current) {
                current = current[k];
            } else {
                current = undefined;
                break;
            }
        }

        if (current !== undefined && typeof current === 'string') {
            return (language === 'hi' || language === 'mr') ? toDevanagariDigits(current) : current;
        }

        let fallbackCurrent = translations['en'];
        for (const k of keys) {
            if (fallbackCurrent && typeof fallbackCurrent === 'object' && k in fallbackCurrent) {
                fallbackCurrent = fallbackCurrent[k];
            } else {
                fallbackCurrent = undefined;
                break;
            }
        }

        const resolved = fallbackCurrent !== undefined && typeof fallbackCurrent === 'string'
            ? fallbackCurrent
            : fallback || path;

        if (language === 'hi') return translateTextToHindi(resolved, true);
        if (language === 'mr') return translateTextToMarathi(resolved, true);
        return resolved;
    }, [language]);

    const value = useMemo(
        () => ({ language, setLanguage, toggleLanguage, t }),
        [language, setLanguage, toggleLanguage, t]
    );

    return (
        <LanguageContext.Provider value={value}>
            {children}
        </LanguageContext.Provider>
    );
};

export const useLanguage = () => {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
};

export default LanguageContext;
