/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useCallback, useMemo } from 'react';

const AuthContext = createContext({});

const sanitizeUserRole = (u) => {
    if (!u) return null;
    const allowedRoles = ['admin', 'operator', 'superuser', 'user'];
    const safeRole = allowedRoles.includes(u.role) ? u.role : 'operator';
    return {
        ...u,
        role: safeRole
    };
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(() => {
        try {
            const localUser = localStorage.getItem('iotrex_user');
            return localUser ? sanitizeUserRole(JSON.parse(localUser)) : null;
        } catch (err) {
            console.error('Error fetching session:', err);
            return null;
        }
    });
    const [loading] = useState(false);

    const login = useCallback(async (email, password) => {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        if (res.ok) {
            const json = await res.json();
            if (json.user) {
                const sanitized = sanitizeUserRole(json.user);
                setUser(sanitized);
                if (json.token) localStorage.setItem('iotrex_token', json.token);
                localStorage.setItem('iotrex_user', JSON.stringify(sanitized));
                return { success: true, user: sanitized };
            }
        }

        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Login failed. Please check credentials.');
    }, []);

    const register = useCallback(async (email, password, fullName, phone) => {
        const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, fullName, phone })
        });

        if (res.ok) {
            const json = await res.json();
            if (json.user) {
                const sanitized = sanitizeUserRole(json.user);
                setUser(sanitized);
                if (json.token) localStorage.setItem('iotrex_token', json.token);
                localStorage.setItem('iotrex_user', JSON.stringify(sanitized));
                return { success: true, user: sanitized };
            }
        }

        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Registration failed.');
    }, []);

    const updateNotificationPreferences = useCallback(async (smsEnabled) => {
        const token = localStorage.getItem('iotrex_token');
        try {
            const res = await fetch('/api/notifications/preferences', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
                },
                body: JSON.stringify({ smsEnabled })
            });

            if (res.ok) {
                const json = await res.json();
                setUser((prev) => {
                    const updatedUser = {
                        ...prev,
                        notificationPreferences: {
                            ...(prev?.notificationPreferences || {}),
                            smsEnabled: json.smsEnabled
                        }
                    };
                    localStorage.setItem('iotrex_user', JSON.stringify(updatedUser));
                    return updatedUser;
                });
                return { success: true, data: json };
            }
            const errJson = await res.json().catch(() => ({}));
            throw new Error(errJson.message || 'Failed to update preferences');
        } catch (err) {
            console.warn('[Preferences update notice]:', err.message);
            // Local state fallback
            setUser((prev) => {
                const updatedUser = {
                    ...prev,
                    notificationPreferences: {
                        ...(prev?.notificationPreferences || {}),
                        smsEnabled: smsEnabled
                    }
                };
                localStorage.setItem('iotrex_user', JSON.stringify(updatedUser));
                return updatedUser;
            });
            return { success: true, fallback: true };
        }
    }, []);

    const logout = useCallback(async () => {
        setUser(null);
        localStorage.removeItem('iotrex_user');
        localStorage.removeItem('iotrex_token');
    }, []);

    const value = useMemo(
        () => ({
            user,
            isAuthenticated: !!user,
            loading,
            login,
            register,
            updateNotificationPreferences,
            logout,
            setUser
        }),
        [user, loading, login, register, updateNotificationPreferences, logout]
    );

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};


export const useAuth = () => useContext(AuthContext);
