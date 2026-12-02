import api from './axios';

// Get member profile
export const getMemberProfile = async () => {
    const response = await api.get('/auth/me');
    return response.data;
};

// Update member profile
export const updateMemberProfile = async (data) => {
    const response = await api.put('/member/profile', data);
    return response.data;
};

export const updateMyDocuments = async (formData) => {
    const response = await api.post('/member/documents', formData, {
        headers: {
            'Content-Type': 'multipart/form-data'
        }
    });
    return response.data;
};

// Get member notifications
export const getNotifications = async () => {
    const response = await api.get('/member/notifications');
    return response.data;
};

// Mark notification as read
export const markNotificationRead = async (notificationId) => {
    const response = await api.put(`/member/notifications/${notificationId}/read`);
    return response.data;
};

export const getMemberPayments = async () => {
    const response = await api.get('/member/payments');
    return response.data;
};

export const submitMemberPayment = async (formData) => {
    const response = await api.post('/member/payments', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
};

export const completeMemberGatewayPayment = async (data) => {
    const response = await api.post('/member/payments/gateway/complete', data);
    return response.data;
};

export const getMyCardShare = async () => {
    const response = await api.get('/member/card-share');
    return response.data;
};

export const toggleMyCardShare = async (enabled) => {
    const response = await api.patch('/member/card-share/toggle', { enabled });
    return response.data;
};

export const regenerateMyCardShare = async () => {
    const response = await api.post('/member/card-share/regenerate');
    return response.data;
};

export const verifyPublicMemberCard = async (identifier) => {
    const response = await api.get(`/members/verify/${encodeURIComponent(identifier)}`);
    return response.data;
};

export const getMyCategoryUpgradeRequests = async () => {
    const response = await api.get('/member/category-upgrade-requests');
    return response.data;
};

export const submitCategoryUpgradeRequest = async (formData) => {
    const headers = formData instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {};
    const response = await api.post('/member/category-upgrade-requests', formData, { headers });
    return response.data;
};

export const getMyProfileUpdateRequests = async () => {
    const response = await api.get('/member/profile-update-requests');
    return response.data;
};

export const submitProfileUpdateRequest = async (data) => {
    const response = await api.post('/member/profile-update-requests', data);
    return response.data;
};

// Search member for reference
export const searchMemberForReference = async (query) => {
    const response = await api.get(`/members/search/reference?query=${query}`);
    return response.data;
};
