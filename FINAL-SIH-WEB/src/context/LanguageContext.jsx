/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { Chart } from 'chart.js';
import { translations } from '../locales/translations';
import { translateTextToHindi, toDevanagariDigits, registerHindiChartPlugin } from '../utils/hindiTranslator';

registerHindiChartPlugin(Chart);

const LanguageContext = createContext();

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'CODE', 'PRE', 'OPTION']);

export const LanguageProvider = ({ children }) => {
    const [language, setLanguageState] = useState(() => {
        return localStorage.getItem('envirox_language') || 'en';
    });

    // Preserve exact original English text per DOM TextNode so switching HI -> EN restores cleanly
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

        const processTextNode = (node) => {
            if (!node || node.nodeType !== Node.TEXT_NODE) return;
            const parent = node.parentElement;
            if (!parent || SKIP_TAGS.has(parent.tagName)) return;
            if (parent.closest('[data-no-translate="true"]')) return;

            const currentVal = node.nodeValue;
            if (!currentVal || !currentVal.trim()) return;

            if (language === 'hi') {
                // If React just updated this node with new English/numeric text, capture it as the latest original
                if (!origMap.has(node) || origMap.get(node).translated !== currentVal) {
                    const translated = translateTextToHindi(currentVal, true);
                    origMap.set(node, { original: currentVal, translated });
                    if (translated !== currentVal) {
                        node.nodeValue = translated;
                    }
                }
            } else {
                // Restore original English text when switching back to 'en'
                const entry = origMap.get(node);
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

        if (language !== 'hi') return;

        // Keep dynamically updating live sensor readings & numbers translated in real time
        let rafScheduled = false;
        const observer = new MutationObserver(() => {
            if (rafScheduled) return;
            rafScheduled = true;
            requestAnimationFrame(() => {
                rafScheduled = false;
                walkAndTranslate(root);
            });
        });

        observer.observe(root, {
            childList: true,
            subtree: true,
            characterData: true
        });

        return () => observer.disconnect();
    }, [language]);

    const setLanguage = (lang) => {
        if (lang === 'en' || lang === 'hi') {
            setLanguageState(lang);
        }
    };

    const toggleLanguage = () => {
        setLanguageState((prev) => (prev === 'en' ? 'hi' : 'en'));
    };

    const t = (path, fallback = '') => {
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
            return language === 'hi' ? toDevanagariDigits(current) : current;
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

        return language === 'hi' ? translateTextToHindi(resolved, true) : resolved;
    };

    return (
        <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t }}>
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
