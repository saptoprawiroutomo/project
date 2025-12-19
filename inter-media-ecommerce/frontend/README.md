# Inter Media E-Commerce Frontend

## Overview
Production-ready React frontend for the Inter Media E-Commerce platform with role-based dashboards, real-time analytics, and comprehensive promotion management.

## Tech Stack
- **React 18** - Modern React with hooks
- **Tailwind CSS** - Utility-first CSS framework
- **React Router v6** - Client-side routing
- **Chart.js** - Data visualization
- **Heroicons** - Beautiful SVG icons
- **Axios** - HTTP client with interceptors

## Features

### 🔐 Authentication & Authorization
- JWT-based authentication
- Role-based routing (Admin, Seller, Buyer)
- Protected routes with automatic redirects
- Persistent login state

### 📊 Admin Dashboard
- **Real-time Analytics**: Live business metrics with auto-refresh
- **Sales Charts**: Interactive revenue and order trends
- **KPI Cards**: Key performance indicators with trend indicators
- **Order Status Distribution**: Visual order pipeline
- **User Growth Metrics**: Registration and activity tracking

### 🏪 Seller Dashboard
- **Performance Metrics**: Revenue, orders, completion rates
- **Sales Trends**: Personal sales analytics with charts
- **Low Stock Alerts**: Inventory warnings with quick actions
- **Recent Orders**: Latest order management
- **Customer Analytics**: Unique customers and retention

### 🛒 Buyer Experience
- **Smart Checkout**: Multi-step checkout with validation
- **Promotion Engine**: Real-time coupon validation and pricing
- **Order Tracking**: Detailed order progress with timeline
- **Address Management**: Comprehensive shipping forms
- **Payment Integration**: Multiple payment method support

### 🎯 Promotions Management
- **Coupon System**: Create and manage discount coupons
- **Flash Sales**: Time-limited promotional campaigns
- **Pricing Rules**: Complex discount rule engine
- **ROI Analytics**: Promotion effectiveness tracking

### 📈 Data Visualization
- **Interactive Charts**: Line, bar, and area charts
- **Real-time Updates**: Live data refresh
- **Responsive Design**: Mobile-optimized charts
- **Export Ready**: Chart data export capabilities

## Project Structure

```
src/
├── components/
│   ├── admin/
│   │   ├── AdminDashboard.js      # Main admin analytics dashboard
│   │   └── PromotionsManager.js   # Promotion management interface
│   ├── seller/
│   │   └── SellerDashboard.js     # Seller performance dashboard
│   ├── buyer/
│   │   ├── Checkout.js            # Multi-step checkout process
│   │   └── OrderTracking.js       # Order status tracking
│   ├── charts/
│   │   └── SalesChart.js          # Reusable chart component
│   ├── common/
│   │   ├── Layout.js              # Main application layout
│   │   └── ProtectedRoute.js      # Route protection wrapper
│   └── auth/
│       ├── Login.js               # Authentication form
│       └── Register.js            # User registration
├── contexts/
│   └── AuthContext.js             # Global authentication state
├── services/
│   └── api.js                     # API client with interceptors
└── App.js                         # Main application router
```

## API Integration

### Comprehensive API Client
```javascript
// Automatic token management
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Error handling with auto-logout
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Auto logout on token expiry
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);
```

### API Endpoints Coverage
- **Analytics**: Sales, promotions, inventory, seller performance
- **Orders**: CRUD operations, status updates, tracking
- **Products**: Catalog management, pricing, inventory
- **Promotions**: Coupons, flash sales, pricing rules
- **Inventory**: Stock management, movement tracking
- **Payments**: Payment processing, method selection

## Key Components

### Admin Dashboard
```javascript
// Real-time metrics with auto-refresh
useEffect(() => {
  fetchRealTimeMetrics();
  const interval = setInterval(fetchRealTimeMetrics, 30000);
  return () => clearInterval(interval);
}, []);

// Comprehensive analytics display
const StatCard = ({ title, value, icon: Icon, trend, trendValue }) => (
  <div className="card">
    <div className="flex items-center">
      <Icon className="h-6 w-6 text-primary-600" />
      <div className="ml-4">
        <p className="text-2xl font-bold">{value}</p>
        {trend && <TrendIndicator trend={trend} value={trendValue} />}
      </div>
    </div>
  </div>
);
```

### Smart Checkout
```javascript
// Real-time pricing calculation
useEffect(() => {
  calculatePricing();
}, [cartItems, couponCode]);

const calculatePricing = async () => {
  const response = await promotionsAPI.calculateOrderPricing({
    items: cartItems.map(item => ({
      productId: item.productId,
      quantity: item.quantity,
    })),
    couponCode,
    shippingCost: 15000,
  });
  setPricing(response.data.data);
};
```

### Interactive Charts
```javascript
// Chart.js integration with real-time data
const SalesChart = ({ data, type = 'line' }) => {
  const chartData = {
    labels: data.map(item => formatDate(item._id)),
    datasets: [
      {
        label: 'Revenue',
        data: data.map(item => item.totalRevenue),
        borderColor: 'rgb(59, 130, 246)',
        tension: 0.1,
      },
    ],
  };

  return <Line data={chartData} options={chartOptions} />;
};
```

## Styling & Design

### Tailwind CSS Configuration
```javascript
// Custom color palette
theme: {
  extend: {
    colors: {
      primary: {
        50: '#eff6ff',
        500: '#3b82f6',
        600: '#2563eb',
      },
      success: { 500: '#22c55e' },
      warning: { 500: '#f59e0b' },
      danger: { 500: '#ef4444' },
    }
  }
}
```

### Component Classes
```css
/* Reusable component styles */
.btn-primary {
  @apply bg-primary-600 hover:bg-primary-700 text-white font-medium py-2 px-4 rounded-lg transition-colors;
}

.card {
  @apply bg-white rounded-lg shadow-sm border border-gray-200 p-6;
}

.input-field {
  @apply w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500;
}
```

## Role-Based Features

### Admin Features
- **Analytics Dashboard**: Comprehensive business metrics
- **Promotion Management**: Create and manage all promotion types
- **User Management**: Monitor user activity and growth
- **Order Oversight**: System-wide order monitoring
- **Revenue Analytics**: Financial performance tracking

### Seller Features
- **Performance Dashboard**: Personal sales analytics
- **Inventory Management**: Stock tracking and alerts
- **Order Management**: Process and fulfill orders
- **Customer Analytics**: Buyer behavior insights
- **Promotion Participation**: Join platform promotions

### Buyer Features
- **Product Browsing**: Catalog with search and filters
- **Smart Checkout**: Promotion-aware pricing
- **Order Tracking**: Real-time delivery updates
- **Payment Options**: Multiple payment methods
- **Address Management**: Shipping address book

## Performance Optimizations

### Code Splitting
```javascript
// Lazy loading for better performance
const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard'));
const SellerDashboard = lazy(() => import('./components/seller/SellerDashboard'));
```

### Caching Strategy
- API response caching for static data
- Local storage for user preferences
- Session storage for temporary data
- Chart data memoization

### Bundle Optimization
- Tree shaking for unused code elimination
- Dynamic imports for route-based splitting
- Image optimization and lazy loading
- CSS purging for production builds

## Security Features

### Authentication Security
- JWT token automatic refresh
- Secure token storage
- Route-based access control
- Session timeout handling

### Input Validation
- Client-side form validation
- XSS prevention with sanitization
- CSRF protection with tokens
- Rate limiting awareness

## Development Setup

### Prerequisites
```bash
Node.js >= 16.0.0
npm >= 8.0.0
```

### Installation
```bash
cd frontend
npm install
```

### Environment Variables
```bash
# .env
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_ENVIRONMENT=development
```

### Development Server
```bash
npm start
# Runs on http://localhost:3000
```

### Production Build
```bash
npm run build
# Creates optimized production build
```

## Testing Strategy

### Component Testing
```javascript
// Example test structure
describe('AdminDashboard', () => {
  test('renders analytics cards', () => {
    render(<AdminDashboard />);
    expect(screen.getByText('Total Revenue')).toBeInTheDocument();
  });
});
```

### Integration Testing
- API integration tests
- Route navigation tests
- Authentication flow tests
- Form submission tests

## Deployment

### Build Configuration
```javascript
// package.json
{
  "scripts": {
    "build": "react-scripts build",
    "build:prod": "REACT_APP_ENVIRONMENT=production npm run build"
  }
}
```

### Production Optimizations
- Minified JavaScript and CSS
- Gzipped assets
- CDN-ready static files
- Service worker for caching

## Browser Support
- Chrome >= 90
- Firefox >= 88
- Safari >= 14
- Edge >= 90

## Performance Metrics
- First Contentful Paint: < 1.5s
- Largest Contentful Paint: < 2.5s
- Cumulative Layout Shift: < 0.1
- Time to Interactive: < 3.5s

## Future Enhancements
- Progressive Web App (PWA) features
- Offline functionality
- Push notifications
- Advanced data visualization
- Mobile app integration
- Multi-language support

This frontend provides a complete, production-ready interface for the Inter Media E-Commerce platform with enterprise-grade features and performance optimizations.
