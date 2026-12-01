import api from './axios';

export const getEvents = async (params = {}) => {
    const response = await api.get('/events', { params });
    return response.data;
};

export const getEventById = async (id) => {
    const response = await api.get(`/events/${id}`);
    return response.data;
};

export const checkEventEligibility = async (id, data = {}) => {
    const response = await api.post(`/events/${id}/eligibility`, data);
    return response.data;
};

export const registerForEvent = async (id, data) => {
    let payload = data;
    let headers = {};
    if (data instanceof FormData) {
        headers = { 'Content-Type': 'multipart/form-data' };
    }
    const response = await api.post(`/events/${id}/register`, payload, { headers });
    return response.data;
};

export const requestJoinEvent = async (id, data) => {
    const response = await api.post(`/events/${id}/request-join`, data);
    return response.data;
};

export const getMyEventRegistrations = async () => {
    const response = await api.get('/events/my-registrations');
    return response.data;
};

export const getEventParticipants = async (id, params = {}) => {
    const response = await api.get(`/events/${id}/participants`, { params });
    return response.data;
};

export const reviewEventJoinRequest = async (regId, decision, adminRemarks = '') => {
    const response = await api.patch(`/events/participants/${regId}/review-request`, {
        decision,
        adminRemarks
    });
    return response.data;
};

export const updateAttendance = async (regId, attendance) => {
    const response = await api.put(`/events/participants/${regId}/attendance`, { attendance });
    return response.data;
};

export const issueCertificate = async (regId) => {
    const response = await api.post(`/events/participants/${regId}/issue-certificate`);
    return response.data;
};

export const issueBulkCertificates = async (id) => {
    const response = await api.post(`/events/${id}/bulk-certificates`);
    return response.data;
};

export const getCertificateDetails = async (certificateId) => {
    const response = await api.get(`/events/certificate/${certificateId}`);
    return response.data;
};

export const createEvent = async (formData) => {
    const headers = formData instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {};
    const response = await api.post('/events', formData, { headers });
    return response.data;
};

export const updateEvent = async (id, formData) => {
    const headers = formData instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {};
    const response = await api.put(`/events/${id}`, formData, { headers });
    return response.data;
};

export const deleteEvent = async (id) => {
    const response = await api.delete(`/events/${id}`);
    return response.data;
};
