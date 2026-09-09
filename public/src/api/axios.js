import axios from 'axios';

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
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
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
            // Handle 401 Unauthorized - redirect to login
            if (error.response.status === 401) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                if (!window.location.pathname.startsWith('/login')) {
                    window.location.href = '/login';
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
