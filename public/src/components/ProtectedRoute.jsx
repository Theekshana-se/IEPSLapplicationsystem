import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function SessionLoadingScreen() {
    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <div className="spinner w-10 h-10"></div>
        </div>
    );
}

// Generic Protected Route - requires a verified active session
export const ProtectedRoute = ({ children }) => {
    const { isAuthenticated, isLoading } = useAuth();

    if (isLoading) {
        return <SessionLoadingScreen />;
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    return children;
};

// Admin Route Guard - strictly requires userType === 'admin' and matching role
export const RoleRoute = ({ children, roles }) => {
    const { isAuthenticated, user, isLoading } = useAuth();

    if (isLoading) {
        return <SessionLoadingScreen />;
    }

    if (!isAuthenticated || !user) {
        return <Navigate to="/login" replace />;
    }

    if (user.userType !== 'admin') {
        return <Navigate to="/member/dashboard" replace />;
    }

    if (roles && roles.length > 0 && !roles.includes(user.role)) {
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
    const { isAuthenticated, user, isLoading } = useAuth();

    if (isLoading) {
        return <SessionLoadingScreen />;
    }

    if (!isAuthenticated || !user) {
        return <Navigate to="/login" replace />;
    }

    if (user.userType === 'admin') {
        return <Navigate to={user.role === 'super_admin' ? '/admin/administrators' : '/admin/dashboard'} replace />;
    }

    const currentStep = user.currentStep || 0;
    if (currentStep > 0 && currentStep < 8 && user.status === 'pending') {
        return <Navigate to={`/registration/step${currentStep + 1}`} replace />;
    }

    return children;
};

// Public Route Component - Redirects if already authenticated
export const PublicRoute = ({ children }) => {
    const { isAuthenticated, user, isLoading } = useAuth();

    if (isLoading) {
        return <SessionLoadingScreen />;
    }

    if (isAuthenticated && user && user.userType) {
        if (user.userType === 'admin') {
            return <Navigate to={user.role === 'super_admin' ? '/admin/administrators' : '/admin/dashboard'} replace />;
        }
        if (user.userType === 'member') {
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
    const { isAuthenticated, user, isLoading } = useAuth();

    if (isLoading) {
        return <SessionLoadingScreen />;
    }

    if (!isAuthenticated || !user) {
        return <Navigate to="/login" replace />;
    }

    if (user.userType === 'admin') {
        return <Navigate to="/admin/dashboard" replace />;
    }

    const currentStep = user.currentStep || 1;

    if (stepNumber > currentStep + 1) {
        return <Navigate to={`/registration/step${currentStep + 1}`} replace />;
    }

    if (currentStep >= 8 && user.status !== 'pending') {
        return <Navigate to="/member/dashboard" replace />;
    }

    return children;
};
