import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import Layout from './components/common/Layout';

// Auth
import Login from './components/auth/Login';
import Register from './components/auth/Register';

// Admin
import AdminDashboard from './components/admin/AdminDashboard';
import PromotionsManager from './components/admin/PromotionsManager';

// Seller
import SellerDashboard from './components/seller/SellerDashboard';

// Buyer
import Checkout from './components/buyer/Checkout';
import OrderTracking from './components/buyer/OrderTracking';

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Layout>
                  <DashboardRouter />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Admin Routes */}
          <Route
            path="/admin/*"
            element={
              <ProtectedRoute requiredRole="admin">
                <Layout>
                  <AdminRoutes />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Seller Routes */}
          <Route
            path="/seller/*"
            element={
              <ProtectedRoute requiredRole="seller">
                <Layout>
                  <SellerRoutes />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Buyer Routes */}
          <Route
            path="/checkout"
            element={
              <ProtectedRoute>
                <Layout>
                  <Checkout />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/orders/:orderId"
            element={
              <ProtectedRoute>
                <Layout>
                  <OrderTracking />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Default Route */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

// Dashboard Router based on role
const DashboardRouter = () => {
  const { user } = require('./contexts/AuthContext').useAuth();

  if (user?.role === 'admin') {
    return <Navigate to="/admin/analytics" replace />;
  }
  if (user?.role === 'seller') {
    return <Navigate to="/seller/dashboard" replace />;
  }
  return <div>Welcome to E-Commerce Platform</div>;
};

// Admin Routes
const AdminRoutes = () => {
  return (
    <Routes>
      <Route path="analytics" element={<AdminDashboard />} />
      <Route path="promotions" element={<PromotionsManager />} />
      <Route path="*" element={<Navigate to="/admin/analytics" replace />} />
    </Routes>
  );
};

// Seller Routes
const SellerRoutes = () => {
  return (
    <Routes>
      <Route path="dashboard" element={<SellerDashboard />} />
      <Route path="*" element={<Navigate to="/seller/dashboard" replace />} />
    </Routes>
  );
};

export default App;
