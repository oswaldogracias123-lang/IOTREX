import { useState, useEffect } from 'react';
import Header from '../components/Header';
import Nav from '../components/Nav';
import Footer from '../components/Footer';
import AudioVoiceButton from '../components/AudioVoiceButton';
import { useLanguage } from '../context/LanguageContext';
import { translateTextToHindi } from '../utils/hindiTranslator';
import { translateTextToMarathi } from '../utils/marathiTranslator';
import { getAlertActionHint } from '../utils/agronomicAdvisor';
import { fetchAlerts } from '../api/dataService';
import './Notifications.css';

const SEVERITY_HI_MAP = {
    CRITICAL: 'गंभीर',
    HIGH: 'उच्च',
    WARNING: 'चेतावनी',
    MEDIUM: 'मध्यम',
    LOW: 'कम',
    INFO: 'सूचना'
};

const SEVERITY_MR_MAP = {
    CRITICAL: 'गंभीर',
    HIGH: 'जास्त',
    WARNING: 'इशारा',
    MEDIUM: 'मध्यम',
    LOW: 'कमी',
    INFO: 'माहिती'
};

const Notifications = () => {
    const { language, t } = useLanguage();
    const [alertsList, setAlertsList] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filter, setFilter] = useState('ALL'); // ALL, CRITICAL, UNREAD

    const loadAlerts = async () => {
        setIsLoading(true);
        try {
            const res = await fetchAlerts(50);
            if (res && res.data && Array.isArray(res.data)) {
                setAlertsList(res.data);
            }
        } catch (err) {
            console.error('Failed to load notifications:', err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const res = await fetchAlerts(50);
                if (mounted && res && res.data && Array.isArray(res.data)) {
                    setAlertsList(res.data);
                }
            } catch (err) {
                console.error('Failed to load notifications:', err);
            } finally {
                if (mounted) setIsLoading(false);
            }
        })();
        return () => { mounted = false; };
    }, []);

    const markAllAsRead = async () => {
        try {
            const res = await fetch('/api/alerts/read-all', { method: 'POST' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            setAlertsList(prev => prev.map(a => ({ ...a, is_read: true })));
        } catch (err) {
            console.error('Failed to mark alerts as read:', err);
        }
    };

    const markAsRead = async (id) => {
        if (!id) return;
        try {
            const res = await fetch(`/api/alerts/${encodeURIComponent(id)}/read`, { method: 'POST' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            setAlertsList(prev => prev.map(a => a._id === id ? { ...a, is_read: true } : a));
        } catch (err) {
            console.error('Failed to mark alert as read:', err);
        }
    };

    const filteredAlerts = alertsList.filter(item => {
        const sev = (item.severity || '').toUpperCase();
        if (filter === 'CRITICAL') return sev === 'CRITICAL' || sev === 'HIGH';
        if (filter === 'WARNING') return sev === 'WARNING' || sev === 'MEDIUM';
        if (filter === 'UNREAD') return !item.is_read;
        return true;
    });

    const unreadCount = alertsList.filter(a => !a.is_read).length;
    const criticalCount = alertsList.filter(a => {
        const s = (a.severity || '').toUpperCase();
        return s === 'CRITICAL' || s === 'HIGH';
    }).length;
    const warningCount = alertsList.filter(a => {
        const s = (a.severity || '').toUpperCase();
        return s === 'WARNING' || s === 'MEDIUM';
    }).length;

    const buildAlertSpeechEn = (item) => {
        const sev = (item.severity || 'INFO').toUpperCase();
        const title = item.title || item.alert_title || 'System Event';
        const message = item.message || item.alert_message || 'Telemetry threshold observation recorded.';
        const moduleName = item.module_name || item.device || 'System';
        const hint = getAlertActionHint(item, 'en');
        return `${sev} alert from ${moduleName}. ${title}. ${message} Recommended action: ${hint}`;
    };

    const buildAlertSpeechHi = (item) => {
        const sevKey = (item.severity || 'INFO').toUpperCase();
        const sevHi = SEVERITY_HI_MAP[sevKey] || 'सूचना';
        const titleHi = translateTextToHindi(item.title || item.alert_title || 'System Event', false);
        const messageHi = translateTextToHindi(item.message || item.alert_message || 'Telemetry threshold observation recorded.', false);
        const moduleHi = translateTextToHindi(item.module_name || item.device || 'System', false);
        const hintHi = getAlertActionHint(item, 'hi');
        return `${moduleHi} मॉड्यूल से ${sevHi} अलर्ट। ${titleHi}। ${messageHi}। सुझाव: ${hintHi}`;
    };

    const buildAlertSpeechMr = (item) => {
        const sevKey = (item.severity || 'INFO').toUpperCase();
        const sevMr = SEVERITY_MR_MAP[sevKey] || 'माहिती';
        const titleMr = translateTextToMarathi(item.title || item.alert_title || 'System Event', false);
        const messageMr = translateTextToMarathi(item.message || item.alert_message || 'Telemetry threshold observation recorded.', false);
        const moduleMr = translateTextToMarathi(item.module_name || item.device || 'System', false);
        const hintMr = getAlertActionHint(item, 'mr');
        return `${moduleMr} मॉड्यूलकडून ${sevMr} इशारा. ${titleMr}. ${messageMr}. शिफारस केलेली कृती: ${hintMr}`;
    };

    const summaryAlertsToRead = filteredAlerts.slice(0, 5);
    const alertsSummaryEn = filteredAlerts.length === 0
        ? `Notifications and Alerts. Total ${alertsList.length} notifications, ${unreadCount} unread, and ${criticalCount} critical. There are currently no alerts matching the ${filter.toLowerCase()} filter.`
        : `Notifications and Alerts summary. Total ${alertsList.length} notifications, ${unreadCount} unread, and ${criticalCount} critical. Showing ${filteredAlerts.length} alerts. ${summaryAlertsToRead.map((item, i) => `Alert ${i + 1}: ${buildAlertSpeechEn(item)}`).join(' ')}`;

    const filterHiLabel = filter === 'CRITICAL' ? 'गंभीर' : filter === 'WARNING' ? 'चेतावनी' : filter === 'UNREAD' ? 'अपठित' : 'सभी';
    const alertsSummaryHi = filteredAlerts.length === 0
        ? `सूचनाएं और अलर्ट। कुल ${alertsList.length} सूचनाएं, ${unreadCount} अपठित, और ${criticalCount} गंभीर अलर्ट हैं। ${filterHiLabel} श्रेणी में अभी कोई अलर्ट नहीं है।`
        : `सूचनाएं और अलर्ट का सारांश। कुल ${alertsList.length} सूचनाएं, ${unreadCount} अपठित, और ${criticalCount} गंभीर अलर्ट हैं। ${filterHiLabel} श्रेणी में ${filteredAlerts.length} अलर्ट दिख रहे हैं। ${summaryAlertsToRead.map((item, i) => `अलर्ट ${i + 1}: ${buildAlertSpeechHi(item)}`).join(' ')}`;

    const filterMrLabel = filter === 'CRITICAL' ? 'गंभीर' : filter === 'WARNING' ? 'इशारा' : filter === 'UNREAD' ? 'न वाचलेले' : 'सर्व';
    const alertsSummaryMr = filteredAlerts.length === 0
        ? `सूचना आणि इशारे. एकूण ${alertsList.length} सूचना, ${unreadCount} न वाचलेले, आणि ${criticalCount} गंभीर इशारे आहेत. ${filterMrLabel} गटात सध्या कोणताही इशारा नाही.`
        : `सूचना आणि इशाऱ्यांचा सारांश. एकूण ${alertsList.length} सूचना, ${unreadCount} न वाचलेले, आणि ${criticalCount} गंभीर इशारे आहेत. ${filterMrLabel} गटात ${filteredAlerts.length} इशारे दिसत आहेत. ${summaryAlertsToRead.map((item, i) => `इशारा ${i + 1}: ${buildAlertSpeechMr(item)}`).join(' ')}`;

    return (
        <div className="notifications-page">
            <Header />
            <Nav />

            <div className="notifications-container">
                <div className="notifications-header">
                    <div>
                        <h1>{t('notificationsPage.title') || 'NOTIFICATIONS & ALERTS'}</h1>
                        <p className="subtext">{t('notificationsPage.subtitle') || 'Real-time system events, threshold alerts, and operational logs'}</p>
                    </div>
                    <div className="header-actions">
                        <AudioVoiceButton
                            text={alertsSummaryEn}
                            hindiText={alertsSummaryHi}
                            marathiText={alertsSummaryMr}
                            label="Alerts Audio"
                        />
                        <button className="btn-secondary" onClick={loadAlerts}>{t('dashCommon.refresh') || 'Refresh'}</button>
                        <button className="btn-primary" onClick={markAllAsRead}>{t('notificationsPage.markAllRead') || 'Mark All as Read'}</button>
                    </div>
                </div>

                <div className="notifications-filter-bar">
                    <button
                        className={`filter-tab ${filter === 'ALL' ? 'active' : ''}`}
                        onClick={() => setFilter('ALL')}
                    >
                        {t('notificationsPage.filterAll') || 'ALL'} ({alertsList.length})
                    </button>
                    <button
                        className={`filter-tab ${filter === 'UNREAD' ? 'active' : ''}`}
                        onClick={() => setFilter('UNREAD')}
                    >
                        {t('notificationsPage.filterUnread') || 'UNREAD'} ({unreadCount})
                    </button>
                    <button
                        className={`filter-tab ${filter === 'CRITICAL' ? 'active' : ''}`}
                        onClick={() => setFilter('CRITICAL')}
                    >
                        {t('notificationsPage.filterCritical') || 'CRITICAL'} ({criticalCount})
                    </button>
                    <button
                        className={`filter-tab ${filter === 'WARNING' ? 'active' : ''}`}
                        onClick={() => setFilter('WARNING')}
                    >
                        {t('notificationsPage.filterWarning') || 'WARNING'} ({warningCount})
                    </button>
                </div>

                {isLoading ? (
                    <div className="loading-state">
                        <span className="spinner"></span>
                        <p>Loading notification events...</p>
                    </div>
                ) : filteredAlerts.length === 0 ? (
                    <div className="empty-state">
                        <h3>{t('notificationsPage.noNotifications') || 'NO NOTIFICATIONS AVAILABLE'}</h3>
                        <p>{t('notificationsPage.noNotificationsDesc') || 'No system alerts or notification events found matching criteria.'}</p>
                    </div>
                ) : (
                    <div className="notifications-list">
                        {filteredAlerts.map((item, idx) => {
                            const sev = (item.severity || 'info').toLowerCase();
                            return (
                                <div
                                    key={item._id || idx}
                                    className={`notification-card sev-${sev} ${item.is_read ? 'is-read' : 'unread'}`}
                                >
                                    <div className="card-left">
                                        <div className={`sev-badge sev-${sev}`}>
                                            {(item.severity || 'INFO').toUpperCase()}
                                        </div>
                                        <div className="card-content">
                                            <div className="card-title">
                                                {item.title || item.alert_title || 'System Event'}
                                            </div>
                                            <div className="card-message">
                                                {item.message || item.alert_message || 'Telemetry threshold observation recorded.'}
                                            </div>
                                            <div className="notification-action-hint">
                                                <strong>{language === 'hi' ? 'सुझाव:' : language === 'mr' ? 'शिफारस केलेली कृती:' : 'Recommended Action:'}</strong>{' '}
                                                {getAlertActionHint(item, language)}
                                            </div>
                                            <div className="card-meta">
                                                <span>Module: {item.module_name || item.device || 'System'}</span>
                                                <span className="bullet">•</span>
                                                <span>{item.created_at ? new Date(item.created_at).toLocaleString() : 'Recent'}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="card-right">
                                        <AudioVoiceButton
                                            text={buildAlertSpeechEn(item)}
                                            hindiText={buildAlertSpeechHi(item)}
                                            marathiText={buildAlertSpeechMr(item)}
                                            label="Listen"
                                        />
                                        {!item.is_read && (
                                            <button
                                                className="btn-mark-read"
                                                onClick={() => markAsRead(item._id)}
                                                title="Mark as read"
                                            >
                                                Mark Read
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <Footer />
        </div>
    );
};

export default Notifications;
