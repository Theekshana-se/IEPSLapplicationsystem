import api from './axios';

export const getNews = async (params = {}) => {
    const response = await api.get('/news', { params });
    return response.data;
};

export const getNewsById = async (id) => {
    const response = await api.get(`/news/${id}`);
    return response.data;
};

export const createNews = async (formData) => {
    const headers = formData instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {};
    const response = await api.post('/news', formData, { headers });
    return response.data;
};

export const updateNews = async (id, formData) => {
    const headers = formData instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {};
    const response = await api.put(`/news/${id}`, formData, { headers });
    return response.data;
};

export const deleteNews = async (id) => {
    const response = await api.delete(`/news/${id}`);
    return response.data;
};
