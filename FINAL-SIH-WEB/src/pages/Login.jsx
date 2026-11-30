import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import './Login.css';

const Login = () => {
    const navigate = useNavigate();
    const { login } = useAuth();
    const { language, toggleLanguage, t } = useLanguage();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [loading, setLoading] = useState(false);

    const handleLogin = async (e) => {
        e.preventDefault();
        setErrorMessage('');
        setLoading(true);

        try {
            await login(email, password);
            navigate('/dashboard/air');
        } catch (err) {
            setErrorMessage(
                err?.message ||
                (language === 'hi'
                    ? 'अमान्य ईमेल या पासवर्ड। कृपया पुनः प्रयास करें।'
                    : language === 'mr'
                        ? 'अवैध ईमेल किंवा पासवर्ड. कृपया पुन्हा प्रयत्न करा.'
                        : 'Invalid email or password. Please check your credentials.')
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-container">
            <div className="login-left">
                <div className="login-left-content">
                    <h1>{t('auth.loginLeftTitle')}</h1>
                    <p>{t('auth.loginLeftDesc')}</p>
                </div>
            </div>
            <div className="login-right">
                <div className="form-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <h2 style={{ margin: 0 }}>{t('auth.welcomeBack')}</h2>
                        <button
                            type="button"
                            onClick={toggleLanguage}
                            className="auth-lang-btn"
                            title="Toggle Language / भाषा बदलें"
                            style={{
                                background: '#f1f5f9',
                                border: '1px solid #cbd5e1',
                                borderRadius: '16px',
                                padding: '4px 10px',
                                fontSize: '12px',
                                fontWeight: 600,
                                color: '#334155',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px'
                            }}
                        >
                            <span>{language === 'en' ? 'हिन्दी' : language === 'hi' ? 'मराठी' : 'English'}</span>
                        </button>
                    </div>
                    <p className="subtitle">{t('auth.loginSubtitle')}</p>

                    {errorMessage && (
                        <div style={{
                            background: '#fef2f2',
                            border: '1px solid #fecaca',
                            color: '#991b1b',
                            padding: '10px',
                            borderRadius: '6px',
                            marginBottom: '15px',
                            fontSize: '13px'
                        }}>
                            {errorMessage}
                        </div>
                    )}

                    <form id="loginForm" onSubmit={handleLogin}>
                        <div className="input-group">
                            <label htmlFor="email">{t('auth.emailLabel')}</label>
                            <input
                                type="email"
                                id="email"
                                name="email"
                                placeholder={t('auth.emailPlaceholder')}
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>
                        <div className="input-group">
                            <label htmlFor="password">{t('auth.passwordLabel')}</label>
                            <input
                                type="password"
                                id="password"
                                name="password"
                                placeholder={t('auth.passwordPlaceholder')}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                        </div>
                        <button type="submit" className="login-btn" disabled={loading}>
                            {loading ? t('auth.verifying') : t('auth.loginAction')}
                        </button>
                    </form>
                    <p className="switch-text">
                        {t('auth.noAccount')} <Link to="/register">{t('auth.registerNow')}</Link>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Login;