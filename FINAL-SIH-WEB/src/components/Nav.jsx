import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import './Nav.css';

const Nav = () => {
    const location = useLocation();
    const { language, setLanguage, t } = useLanguage();
    const [menuOpen, setMenuOpen] = useState(false);

    const closeMenu = () => setMenuOpen(false);

    const renderLangSwitcher = () => (
        <div
            className={`lang-switch-btn lang-${language}`}
            role="group"
            aria-label="Select Language"
            data-no-translate="true"
        >
            <span className="lang-pill-track">
                <button
                    type="button"
                    className={`lang-pill-opt ${language === 'en' ? 'active' : ''}`}
                    onClick={() => setLanguage('en')}
                    title="English"
                >
                    EN
                </button>
                <button
                    type="button"
                    className={`lang-pill-opt ${language === 'hi' ? 'active' : ''}`}
                    onClick={() => setLanguage('hi')}
                    title="हिन्दी (Hindi)"
                >
                    हिन्दी
                </button>
                <button
                    type="button"
                    className={`lang-pill-opt ${language === 'mr' ? 'active' : ''}`}
                    onClick={() => setLanguage('mr')}
                    title="मराठी (Marathi)"
                >
                    मराठी
                </button>
            </span>
        </div>
    );

    return (
        <div className="main-nav">
            <div className="nav-container">
                <div className="logo">
                    <h1>IOTrex</h1>
                    <span>{t('nav.brandSubtitle')}</span>
                </div>

                <div className="nav-mobile-controls">
                    {renderLangSwitcher()}

                    <button
                        type="button"
                        className={`nav-hamburger-btn ${menuOpen ? 'is-open' : ''}`}
                        onClick={() => setMenuOpen(prev => !prev)}
                        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                        aria-expanded={menuOpen}
                    >
                        <span />
                        <span />
                        <span />
                    </button>
                </div>

                <ul className={`nav-links ${menuOpen ? 'nav-links-open' : ''}`}>
                    <li>
                        <Link to="/" onClick={closeMenu} className={location.pathname === '/' ? 'active' : ''}>
                            {t('nav.home')}
                        </Link>
                    </li>
                    <li>
                        <Link to="/about" onClick={closeMenu} className={location.pathname === '/about' ? 'active' : ''}>
                            {t('nav.about')}
                        </Link>
                    </li>
                    <li>
                        <Link to="/monitoring" onClick={closeMenu} className={location.pathname === '/monitoring' ? 'active' : ''}>
                            {t('nav.monitoring')}
                        </Link>
                    </li>
                    <li>
                        <Link to="/contact" onClick={closeMenu} className={location.pathname === '/contact' ? 'active' : ''}>
                            {t('nav.contact')}
                        </Link>
                    </li>
                    <li className="Dashboard">
                        <Link to="/dashboard" onClick={closeMenu} className={location.pathname.startsWith('/dashboard') ? 'active' : ''}>
                            {t('nav.dashboard')}
                        </Link>
                    </li>
                    <li className="nav-lang-item nav-lang-desktop">
                        {renderLangSwitcher()}
                    </li>
                </ul>
            </div>
        </div>
    );
};

export default Nav;