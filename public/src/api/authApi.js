import api from './axios';
import {
    clearSession,
    getStoredToken,
    getStoredUser as readStoredUser,
    setSession
} from '../utils/authStorage';

// Register new member
export const registerMember = async (data) => {
    const response = await api.post('/auth/register', data);
    return response.data;
};

// Login
export const login = async (email, password, userType) => {
    const response = await api.post('/auth/login', { email, password, userType });

    // Store token and user data
    if (response.data.success) {
        setSession({
            token: response.data.data.token,
            user: response.data.data.user
        });
    }

    return response.data;
};

export const forgotPassword = async (email) => {
    const response = await api.post('/auth/forgot-password', { email });
    return response.data;
};

export const validatePasswordResetToken = async (token) => {
    const response = await api.get(`/auth/reset-password/${token}`);
    return response.data;
};

export const resetPassword = async (token, password) => {
    const response = await api.post(`/auth/reset-password/${token}`, { password });

    if (response.data.success) {
        setSession({
            token: response.data.data.token,
            user: response.data.data.user
        });
    }

    return response.data;
};

// Logout
export const logout = async (redirectTo = '/') => {
    try {
        if (getStoredToken()) {
            await api.post('/auth/logout');
        }
        clearSession();
        if (redirectTo) {
            window.location.assign(redirectTo);
        }
        return { success: true };
    } catch (error) {
        clearSession();
        if (redirectTo) {
            window.location.assign(redirectTo);
        }
        return { success: false, message: error.response?.data?.message || 'Logout failed' };
    }
};

// Get current user
export const getCurrentUser = async () => {
    const response = await api.get('/auth/me');
    return response.data;
};

// Check if user is authenticated
export const isAuthenticated = () => {
    return Boolean(getStoredToken() && readStoredUser());
};

// Get user from localStorage
export const getStoredUser = () => {
    return readStoredUser();
};
