import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ActivateAccountPage from './pages/ActivateAccountPage';
import RegistrationFlow from './pages/RegistrationFlow';

// Admin
import AdminLayout from './components/layout/AdminLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import PendingRegistrations from './pages/admin/PendingRegistrations';
import AllMembers from './pages/admin/AllMembers';
import Statistics from './pages/admin/Statistics';
import PaymentManagement from './pages/admin/PaymentManagement';
import MemberCategories from './pages/admin/MemberCategories';
import CategoryUpgradeRequests from './pages/admin/CategoryUpgradeRequests';
import ProfileUpdateRequests from './pages/admin/ProfileUpdateRequests';
import AdministratorProvisioning from './pages/admin/AdministratorProvisioning';
import EventManagement from './pages/admin/EventManagement';
import NewsManagement from './pages/admin/NewsManagement';

// Member
import MemberLayout from './components/layout/MemberLayout';
import MemberDashboard from './pages/member/MemberDashboard';
import MemberProfile from './pages/member/MemberProfile';
import RegistrationDetails from './pages/member/RegistrationDetails';
import MembershipCard from './pages/member/MembershipCard';
import MemberNotifications from './pages/member/MemberNotifications';
import MemberPayments from './pages/member/MemberPayments';
import MemberUpdateDetails from './pages/member/MemberUpdateDetails';
import MyEvents from './pages/member/MyEvents';

// Public Pages
import AboutPage from './pages/AboutPage';
import WorkPage from './pages/WorkPage';
import InfoPage from './pages/InfoPage';
import EventsPage from './pages/EventsPage';
import EventDetailPage from './pages/EventDetailPage';
import CertificateView from './pages/CertificateView';
import NewsPage from './pages/NewsPage';
import NewsDetailPage from './pages/NewsDetailPage';
import PublicMemberStatus from './pages/PublicMemberStatus';

// Route Protection
import { ProtectedRoute, PublicRoute, RoleRoute, AdminRoute, MemberRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';

import './index.css';

function AdminIndexRedirect() {
  const { user } = useAuth();
  return (
    <Navigate
      to={user?.role === 'super_admin' ? '/admin/administrators' : '/admin/dashboard'}
      replace
    />
  );
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/work" element={<WorkPage />} />
        <Route path="/info" element={<InfoPage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:id" element={<EventDetailPage />} />
        <Route path="/certificate/:certificateId" element={<CertificateView />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/news/:id" element={<NewsDetailPage />} />
        <Route path="/member-status/:identifier" element={<PublicMemberStatus />} />

        {/* Auth Routes - Redirect if already logged in */}
        <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/activate/:token" element={<ActivateAccountPage />} />

        {/* Registration Flow - Protected and Sequential */}
        <Route path="/registration/*" element={
          <ProtectedRoute>
            <RegistrationFlow />
          </ProtectedRoute>
        } />

        {/* Admin Routes - Protected by AdminRoute */}
        <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
          <Route index element={<AdminIndexRedirect />} />
          <Route path="dashboard" element={<RoleRoute roles={['admin', 'reviewer']}><AdminDashboard /></RoleRoute>} />
          <Route path="pending" element={<RoleRoute roles={['admin', 'reviewer']}><PendingRegistrations /></RoleRoute>} />
          <Route path="members" element={<RoleRoute roles={['admin', 'reviewer']}><AllMembers /></RoleRoute>} />
          <Route path="events" element={<RoleRoute roles={['admin', 'reviewer']}><EventManagement /></RoleRoute>} />
          <Route path="news" element={<RoleRoute roles={['admin', 'reviewer']}><NewsManagement /></RoleRoute>} />
          <Route path="statistics" element={<RoleRoute roles={['admin', 'reviewer']}><Statistics /></RoleRoute>} />
          <Route path="payments" element={<RoleRoute roles={['admin', 'reviewer']}><PaymentManagement /></RoleRoute>} />
          <Route path="categories" element={<RoleRoute roles={['admin']}><MemberCategories /></RoleRoute>} />
          <Route path="category-upgrades" element={<RoleRoute roles={['admin']}><CategoryUpgradeRequests /></RoleRoute>} />
          <Route path="profile-updates" element={<RoleRoute roles={['admin']}><ProfileUpdateRequests /></RoleRoute>} />
          <Route path="administrators" element={<RoleRoute roles={['super_admin']}><AdministratorProvisioning /></RoleRoute>} />
        </Route>

        {/* Member Routes - Protected by MemberRoute */}
        <Route path="/member" element={<MemberRoute><MemberLayout /></MemberRoute>}>
          <Route index element={<Navigate to="/member/dashboard" replace />} />
          <Route path="dashboard" element={<MemberDashboard />} />
          <Route path="profile" element={<MemberProfile />} />
          <Route path="update-details" element={<MemberUpdateDetails />} />
          <Route path="events" element={<MyEvents />} />
          <Route path="payments" element={<MemberPayments />} />
          <Route path="registration-details" element={<RegistrationDetails />} />
          <Route path="membership-card" element={<MembershipCard />} />
          <Route path="notifications" element={<MemberNotifications />} />
        </Route>

        {/* Catch all - redirect to home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
    </AuthProvider>
  );
}

export default App;
