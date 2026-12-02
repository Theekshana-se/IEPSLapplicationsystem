import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getCurrentUser } from '../api/authApi';
import {
    AUTH_CHANGE_EVENT,
    TOKEN_KEY,
    USER_KEY,
    clearSession,
    getStoredToken,
    getStoredUser,
    getTokenExpiryMs,
    patchStoredUser,
    setStoredUser
} from '../utils/authStorage';

const AuthContext = createContext(null);
const FOCUS_SYNC_INTERVAL_MS = 30 * 1000;
const MAX_TIMEOUT_MS = 2147483647;

export function AuthProvider({ children }) {
    const initialToken = getStoredToken();
    const initialUser = initialToken ? getStoredUser() : null;

    const [token, setToken] = useState(initialToken);
    const [user, setUser] = useState(initialUser);
    const [isLoading, setIsLoading] = useState(Boolean(initialToken));

    const tokenRef = useRef(initialToken);
    const lastSyncRef = useRef(0);
    const inFlightRefreshRef = useRef(null);

    tokenRef.current = token;

    const syncFromStorage = useCallback(() => {
        const nextToken = getStoredToken();
        const nextUser = nextToken ? getStoredUser() : null;
        tokenRef.current = nextToken;
        setToken(nextToken);
        setUser(nextUser);
        return { token: nextToken, user: nextUser };
    }, []);

    const refreshUser = useCallback(async ({ silent = false } = {}) => {
        if (inFlightRefreshRef.current) {
            return inFlightRefreshRef.current;
        }

        const activeToken = getStoredToken();
        if (!activeToken) {
            clearSession();
            if (!silent) setIsLoading(false);
            return null;
        }

        const promise = (async () => {
            try {
                const response = await getCurrentUser();
                // Guard against race if session changed or logged out during /auth/me request
                if (getStoredToken() !== activeToken) {
                    return getStoredUser();
                }

                if (response?.success && response?.data?.user) {
                    const updated = setStoredUser(response.data.user, response.data.userType);
                    lastSyncRef.current = Date.now();
                    return updated;
                }
                return getStoredUser();
            } catch (error) {
                if (getStoredToken() === activeToken) {
                    if (error?.status === 401 || error?.status === 403 || error?.status === 404) {
                        clearSession();
                    }
                }
                return null;
            } finally {
                if (!silent) {
                    setIsLoading(false);
                }
                inFlightRefreshRef.current = null;
            }
        })();

        inFlightRefreshRef.current = promise;
        return promise;
    }, []);

    useEffect(() => {
        if (initialToken) {
            refreshUser({ silent: false });
        } else if (typeof localStorage !== 'undefined' && (localStorage.getItem(TOKEN_KEY) || localStorage.getItem(USER_KEY))) {
            clearSession();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const handleSameTabChange = () => {
            const prevToken = tokenRef.current;
            const { token: nextToken } = syncFromStorage();
            if (nextToken && nextToken !== prevToken) {
                lastSyncRef.current = Date.now();
            }
            setIsLoading(false);
        };

        const handleCrossTabStorage = (event) => {
            if (event.key !== null && event.key !== TOKEN_KEY && event.key !== USER_KEY) {
                return;
            }

            const prevToken = tokenRef.current;
            const { token: nextToken } = syncFromStorage();
            setIsLoading(false);

            if (nextToken && nextToken !== prevToken) {
                refreshUser({ silent: true });
            }
        };

        window.addEventListener(AUTH_CHANGE_EVENT, handleSameTabChange);
        window.addEventListener('storage', handleCrossTabStorage);
        return () => {
            window.removeEventListener(AUTH_CHANGE_EVENT, handleSameTabChange);
            window.removeEventListener('storage', handleCrossTabStorage);
        };
    }, [refreshUser, syncFromStorage]);

    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState !== 'visible') return;
            if (!getStoredToken()) return;
            if (Date.now() - lastSyncRef.current < FOCUS_SYNC_INTERVAL_MS) return;
            refreshUser({ silent: true });
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }, [refreshUser]);

    useEffect(() => {
        if (!token) return undefined;

        let timerId;
        const scheduleExpiryCheck = () => {
            const expiryMs = getTokenExpiryMs(token);
            if (!expiryMs) return;

            const remainingMs = expiryMs - Date.now();
            if (remainingMs <= 0) {
                clearSession();
                return;
            }

            timerId = setTimeout(scheduleExpiryCheck, Math.min(remainingMs, MAX_TIMEOUT_MS));
        };

        scheduleExpiryCheck();
        return () => {
            if (timerId) clearTimeout(timerId);
        };
    }, [token]);

    const updateUser = useCallback((patch) => {
        return patchStoredUser(patch);
    }, []);

    const clearAuth = useCallback(() => {
        clearSession();
    }, []);

    const value = {
        token,
        user,
        isAuthenticated: Boolean(token && user),
        isLoading,
        refreshUser,
        updateUser,
        clearAuth
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
