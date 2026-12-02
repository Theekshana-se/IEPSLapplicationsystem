import axios from 'axios';
import { TOKEN_KEY, clearSession, getStoredToken } from '../utils/authStorage';

// Create axios instance with base configuration
const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
    timeout: 30000, // 30 second timeout prevents requests from hanging indefinitely
    headers: {
        'Content-Type': 'application/json'
    }
});

// Request interceptor - add auth token to requests
api.interceptors.request.use(
    (config) => {
        const hadRawToken = typeof localStorage !== 'undefined' && Boolean(localStorage.getItem(TOKEN_KEY));
        const token = getStoredToken();
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        } else if (hadRawToken) {
            clearSession();
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response interceptor - handle errors globally
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.code === 'ECONNABORTED') {
            return Promise.reject(new Error('Request timed out. Please check your internet connection or try again.'));
        }

        if (error.response) {
            // Handle 401 Unauthorized on authenticated endpoints
            if (error.response.status === 401) {
                const requestUrl = String(error.config?.url || '');
                const isPublicAuthRequest = /\/auth\/(login|register|forgot-password|reset-password)/.test(requestUrl);
                if (!isPublicAuthRequest) {
                    clearSession();
                }
            }

            // Handle 403 Forbidden
            if (error.response.status === 403) {
                const message = error.response.data?.message || 'Access denied. You do not have permission to view this resource.';
                const customError = new Error(message);
                customError.status = 403;
                customError.response = error.response;
                return Promise.reject(customError);
            }

            // Handle 429 Too Many Requests
            if (error.response.status === 429) {
                const message = error.response.data?.message || 'Too many requests. Please wait a moment and try again.';
                return Promise.reject(new Error(message));
            }

            // Handle other errors
            const errorMessage = error.response.data?.message || error.response.statusText || 'An error occurred';
            const customError = new Error(errorMessage);
            customError.status = error.response.status;
            customError.response = error.response;
            return Promise.reject(customError);
        }

        if (error.message === 'Network Error') {
            return Promise.reject(new Error('Unable to connect to server. Please check your network connection.'));
        }

        return Promise.reject(error);
    }
);

export default api;
