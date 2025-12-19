import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || '/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (data) => api.put('/auth/profile', data),
};

// Analytics API
export const analyticsAPI = {
  getSalesAnalytics: (params) => api.get('/analytics/sales', { params }),
  getPromotionAnalytics: (params) => api.get('/analytics/promotions', { params }),
  getInventoryAnalytics: (params) => api.get('/analytics/inventory', { params }),
  getSellerPerformance: (params) => api.get('/analytics/sellers', { params }),
  getMyPerformance: (params) => api.get('/analytics/my-performance', { params }),
  getDashboardOverview: (params) => api.get('/analytics/dashboard', { params }),
  getTopProducts: (params) => api.get('/analytics/products/top', { params }),
  getCustomerAnalytics: (params) => api.get('/analytics/customers', { params }),
  getRealTimeMetrics: () => api.get('/analytics/realtime'),
};

// Orders API
export const ordersAPI = {
  getOrders: (params) => api.get('/orders', { params }),
  getOrder: (id) => api.get(`/orders/${id}`),
  createOrder: (orderData) => api.post('/orders', orderData),
  updateOrderStatus: (id, status, reason) => api.put(`/orders/${id}/status`, { status, reason }),
  cancelOrder: (id, reason) => api.put(`/orders/${id}/cancel`, { reason }),
  getMyOrders: (params) => api.get('/orders/my-orders', { params }),
};

// Products API
export const productsAPI = {
  getProducts: (params) => api.get('/products', { params }),
  getProduct: (id) => api.get(`/products/${id}`),
  createProduct: (productData) => api.post('/products', productData),
  updateProduct: (id, productData) => api.put(`/products/${id}`, productData),
  deleteProduct: (id) => api.delete(`/products/${id}`),
  getMyProducts: (params) => api.get('/products/my-products', { params }),
};

// Promotions API
export const promotionsAPI = {
  getCoupons: (params) => api.get('/promotions/coupons', { params }),
  createCoupon: (couponData) => api.post('/promotions/coupons', couponData),
  updateCoupon: (id, couponData) => api.put(`/promotions/coupons/${id}`, couponData),
  validateCoupon: (code, orderAmount) => api.post('/promotions/coupons/validate', { code, orderAmount }),
  
  getFlashSales: (params) => api.get('/promotions/flash-sales', { params }),
  createFlashSale: (flashSaleData) => api.post('/promotions/flash-sales', flashSaleData),
  getActiveFlashSales: () => api.get('/promotions/flash-sales/active'),
  
  getPricingRules: (params) => api.get('/promotions/pricing-rules', { params }),
  createPricingRule: (ruleData) => api.post('/promotions/pricing-rules', ruleData),
  
  calculateOrderPricing: (orderData) => api.post('/promotions/calculate-pricing', orderData),
  getProductPricing: (id, params) => api.get(`/promotions/products/${id}/pricing`, { params }),
  getPromotionAnalytics: (params) => api.get('/promotions/analytics', { params }),
};

// Inventory API
export const inventoryAPI = {
  getInventory: (params) => api.get('/inventory', { params }),
  getInventoryById: (id) => api.get(`/inventory/${id}`),
  initializeInventory: (inventoryData) => api.post('/inventory/initialize', inventoryData),
  addStock: (id, stockData) => api.post(`/inventory/${id}/add-stock`, stockData),
  checkAvailability: (productData) => api.post('/inventory/check-availability', productData),
  getLowStockItems: () => api.get('/inventory/low-stock'),
  getAnalytics: (params) => api.get('/inventory/analytics', { params }),
  getMovementHistory: (id, params) => api.get(`/inventory/${id}/movements`, { params }),
  updateSettings: (id, settings) => api.put(`/inventory/${id}/settings`, settings),
  bulkAdjustStock: (adjustments) => api.post('/inventory/bulk-adjust', adjustments),
};

// Payments API
export const paymentsAPI = {
  createPayment: (paymentData) => api.post('/payments/create', paymentData),
  getPayment: (id) => api.get(`/payments/${id}`),
  getPayments: (params) => api.get('/payments', { params }),
};

export default api;
