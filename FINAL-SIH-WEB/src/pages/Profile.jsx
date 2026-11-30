import { useState, useEffect } from 'react';
import Header from '../components/Header';
import Nav from '../components/Nav';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import './Profile.css';

const Profile = () => {
    const { user, logout } = useAuth();

    const [recipientEmail, setRecipientEmail] = useState('');
    const [recipientPhone, setRecipientPhone] = useState('');
    const [recipientName, setRecipientName] = useState('');
    const [saveStatus, setSaveStatus] = useState('');

    useEffect(() => {
        if (user) {
            const timer = setTimeout(() => {
                const email = user?.email || '';
                const name = user?.full_name || user?.user_metadata?.full_name || '';
                const phone = user?.phone || user?.user_metadata?.phone || '';
                if (email) setRecipientEmail(email);
                if (name) setRecipientName(name);
                if (phone) setRecipientPhone(phone);
            }, 0);
            return () => clearTimeout(timer);
        }
    }, [user]);

    const handleSave = async (e) => {
        e.preventDefault();
        setSaveStatus('Saving preferences...');
        try {
            const token = localStorage.getItem('iotrex_token');
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers['Authorization'] = `Bearer ${token}`;

            const res = await fetch('/api/user/notification-preferences', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    email: recipientEmail,
                    phone: recipientPhone,
                    name: recipientName
                })
            });
            localStorage.setItem('iotrex_notification_prefs', JSON.stringify({
                email: recipientEmail,
                phone: recipientPhone,
                name: recipientName
            }));
            if (res.ok) {
                setSaveStatus('Preferences saved successfully!');
            } else {
                setSaveStatus('Preferences saved locally.');
            }
        } catch (_err) {
            localStorage.setItem('iotrex_notification_prefs', JSON.stringify({
                email: recipientEmail,
                phone: recipientPhone,
                name: recipientName
            }));
            setSaveStatus('Preferences saved locally.');
        } finally {
            setTimeout(() => setSaveStatus(''), 3000);
        }
    };

    return (
        <div className="profile-page">
            <Header />
            <Nav />

            <div className="profile-container">
                <div className="profile-card">
                    <div className="profile-header">
                        <div className="avatar-circle">
                            {(recipientName || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div className="header-info">
                            <h1>{recipientName}</h1>
                            <p className="user-role">{user?.role ? user.role.toUpperCase() : 'GREENHOUSE OPERATOR'}</p>
                        </div>
                    </div>

                    <form className="profile-form" onSubmit={handleSave}>
                        <h3>ALERT NOTIFICATION SETTINGS</h3>

                        <div className="form-group">
                            <label>FULL NAME</label>
                            <input
                                type="text"
                                value={recipientName}
                                onChange={(e) => setRecipientName(e.target.value)}
                                placeholder="Enter full name"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>GMAIL / EMAIL RECIPIENT FOR ALERTS</label>
                            <input
                                type="email"
                                value={recipientEmail}
                                onChange={(e) => setRecipientEmail(e.target.value)}
                                placeholder="name@example.com"
                                required
                            />
                            <span className="field-hint">All system alerts & daily reports are sent to this Gmail address.</span>
                        </div>

                        <div className="form-group">
                            <label>WHATSAPP / MOBILE NUMBER FOR ALERTS</label>
                            <input
                                type="text"
                                value={recipientPhone}
                                onChange={(e) => setRecipientPhone(e.target.value)}
                                placeholder="91XXXXXXXXXX"
                                required
                            />
                            <span className="field-hint">Indian 10-digit number with 91 prefix for WhatsApp alerts.</span>
                        </div>

                        {saveStatus && <div className="save-status-msg">{saveStatus}</div>}

                        <div className="profile-actions">
                            <button type="submit" className="btn-save">
                                SAVE PREFERENCES
                            </button>
                            <button type="button" className="btn-logout" onClick={logout}>
                                LOGOUT
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            <Footer />
        </div>
    );
};

export default Profile;
