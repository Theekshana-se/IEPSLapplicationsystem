import React from 'react';
import { Navigate } from 'react-router-dom';

// Safely parse stored user object
const getStoredUser = () => {
    try {
        const userStr = localStorage.getItem('user');
        return userStr ? JSON.parse(userStr) : null;
    } catch {
        return null;
    }
};

// Generic Protected Route - requires a token and valid user
export const ProtectedRoute = ({ children }) => {
    const token = localStorage.getItem('token');
    const user = getStoredUser();

    if (!token || !user) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        return <Navigate to="/login" replace />;
    }

    return children;
};

// Admin Route Guard - strictly requires userType === 'admin' and matching role
export const RoleRoute = ({ children, roles }) => {
    const token = localStorage.getItem('token');
    const user = getStoredUser();

    if (!token || !user) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        return <Navigate to="/login" replace />;
    }

    // If user is a member attempting to access admin route, redirect to member dashboard
    if (user.userType !== 'admin') {
        return <Navigate to="/member/dashboard" replace />;
    }

    // Role check if roles are provided
    if (roles && roles.length > 0 && !roles.includes(user.role)) {
        // Super admin should go to administrators provisioning if they lack normal admin role
        if (user.role === 'super_admin') {
            return <Navigate to="/admin/administrators" replace />;
        }
        return <Navigate to="/admin/dashboard" replace />;
    }

    return children;
};

// Alias AdminRoute to RoleRoute for clean semantics
export const AdminRoute = RoleRoute;

// Member Route Guard - strictly requires userType === 'member'
export const MemberRoute = ({ children }) => {
    const token = localStorage.getItem('token');
    const user = getStoredUser();

    if (!token || !user) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        return <Navigate to="/login" replace />;
    }

    // If user is an admin attempting to access member route, redirect to admin portal
    if (user.userType === 'admin') {
        return <Navigate to={user.role === 'super_admin' ? '/admin/administrators' : '/admin/dashboard'} replace />;
    }

    // If registration is incomplete (steps 1-7) and status is pending, redirect to registration flow
    const currentStep = user.currentStep || 0;
    if (currentStep > 0 && currentStep < 8 && user.status === 'pending') {
        return <Navigate to={`/registration/step${currentStep + 1}`} replace />;
    }

    return children;
};

// Public Route Component - Redirects if already authenticated
export const PublicRoute = ({ children }) => {
    const token = localStorage.getItem('token');
    const user = getStoredUser();

    // Only redirect if we have both token AND valid user data
    if (token && user && user.userType) {
        if (user.userType === 'admin') {
            return <Navigate to={user.role === 'super_admin' ? '/admin/administrators' : '/admin/dashboard'} replace />;
        } else if (user.userType === 'member') {
            const currentStep = user.currentStep || 0;
            if (currentStep > 0 && currentStep < 8 && user.status === 'pending') {
                return <Navigate to={`/registration/step${currentStep + 1}`} replace />;
            }
            return <Navigate to="/member/dashboard" replace />;
        }
    }

    return children;
};

// Registration Route Guard - Ensures sequential step completion
export const RegistrationRoute = ({ children, stepNumber }) => {
    const token = localStorage.getItem('token');
    const user = getStoredUser();

    if (!token || !user) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        return <Navigate to="/login" replace />;
    }

    if (user.userType === 'admin') {
        return <Navigate to="/admin/dashboard" replace />;
    }

    const currentStep = user.currentStep || 1;

    // Disallow skipping ahead
    if (stepNumber > currentStep + 1) {
        return <Navigate to={`/registration/step${currentStep + 1}`} replace />;
    }

    // If registration is complete (step 8 done and active), redirect to member dashboard
    if (currentStep >= 8 && user.status !== 'pending') {
        return <Navigate to="/member/dashboard" replace />;
    }

    return children;
};
