import React, { useState, useEffect } from 'react';
import { analyticsAPI, ordersAPI, inventoryAPI } from '../../services/api';
import SalesChart from '../charts/SalesChart';
import {
  CurrencyDollarIcon,
  ShoppingBagIcon,
  CubeIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';

const SellerDashboard = () => {
  const [performance, setPerformance] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [salesData, setSalesData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    fetchDashboardData();
  }, [dateRange]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [performanceRes, ordersRes, inventoryRes, salesRes] = await Promise.all([
        analyticsAPI.getMyPerformance(dateRange),
        ordersAPI.getOrders({ limit: 10, status: 'pending' }),
        inventoryAPI.getLowStockItems(),
        analyticsAPI.getSalesAnalytics({ ...dateRange, period: 'daily' }),
      ]);

      setPerformance(performanceRes.data.data);
      setRecentOrders(ordersRes.data.data);
      setLowStockItems(inventoryRes.data.data);
      setSalesData(salesRes.data.data.data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
    }).format(amount);
  };

  const getOrderStatusColor = (status) => {
    const colors = {
      pending: 'bg-yellow-100 text-yellow-800',
      paid: 'bg-blue-100 text-blue-800',
      confirmed: 'bg-green-100 text-green-800',
      shipped: 'bg-purple-100 text-purple-800',
      delivered: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  const StatCard = ({ title, value, icon: Icon, color = 'primary', subtitle }) => (
    <div className="card">
      <div className="flex items-center">
        <div className={`p-3 rounded-lg bg-${color}-100`}>
          <Icon className={`h-6 w-6 text-${color}-600`} />
        </div>
        <div className="ml-4 flex-1">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          {subtitle && (
            <p className="text-sm text-gray-500">{subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Seller Dashboard</h1>
        <div className="flex space-x-4">
          <input
            type="date"
            value={dateRange.startDate}
            onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
            className="input-field"
          />
          <input
            type="date"
            value={dateRange.endDate}
            onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
            className="input-field"
          />
        </div>
      </div>

      {/* Performance Metrics */}
      {performance && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard
            title="Total Revenue"
            value={formatCurrency(performance.totalRevenue)}
            icon={CurrencyDollarIcon}
            color="primary"
            subtitle={`${performance.totalOrders} orders`}
          />
          <StatCard
            title="Average Order Value"
            value={formatCurrency(performance.averageOrderValue)}
            icon={ShoppingBagIcon}
            color="success"
          />
          <StatCard
            title="Products Sold"
            value={performance.totalProductCount}
            icon={CubeIcon}
            color="warning"
          />
          <StatCard
            title="Completion Rate"
            value={`${performance.completionRate?.toFixed(1)}%`}
            icon={ShoppingBagIcon}
            color="success"
            subtitle={`${performance.completedOrders} completed`}
          />
        </div>
      )}

      {/* Sales Chart */}
      {salesData.length > 0 && (
        <SalesChart
          data={salesData}
          title="Sales Performance"
          type="line"
        />
      )}

      {/* Recent Orders & Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Orders */}
        <div className="card">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Recent Orders</h3>
            <a href="/seller/orders" className="text-primary-600 hover:text-primary-700 text-sm">
              View all
            </a>
          </div>
          <div className="space-y-3">
            {recentOrders.length > 0 ? (
              recentOrders.map((order) => (
                <div key={order._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">#{order.orderNumber}</p>
                    <p className="text-sm text-gray-600">
                      {new Date(order.createdAt).toLocaleDateString('id-ID')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-gray-900">
                      {formatCurrency(order.totalPrice)}
                    </p>
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${getOrderStatusColor(order.status)}`}>
                      {order.status}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-center py-4">No recent orders</p>
            )}
          </div>
        </div>

        {/* Low Stock Alert */}
        <div className="card">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              <ExclamationTriangleIcon className="h-5 w-5 text-yellow-500 mr-2" />
              Low Stock Alert
            </h3>
            <a href="/seller/inventory" className="text-primary-600 hover:text-primary-700 text-sm">
              View all
            </a>
          </div>
          <div className="space-y-3">
            {lowStockItems.length > 0 ? (
              lowStockItems.slice(0, 5).map((item) => (
                <div key={item._id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{item.productId?.name}</p>
                    <p className="text-sm text-gray-600">SKU: {item.sku}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-red-600">
                      {item.availableStock} left
                    </p>
                    <p className="text-xs text-gray-500">
                      Threshold: {item.lowStockThreshold}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-center py-4">All products are well stocked</p>
            )}
          </div>
        </div>
      </div>

      {/* Performance Summary */}
      {performance && (
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Performance Summary</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-primary-600">{performance.uniqueCustomerCount}</p>
              <p className="text-sm text-gray-600">Unique Customers</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-green-600">
                {performance.cancellationRate?.toFixed(1)}%
              </p>
              <p className="text-sm text-gray-600">Cancellation Rate</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-blue-600">
                {Math.round(performance.daysSinceFirstOrder || 0)}
              </p>
              <p className="text-sm text-gray-600">Days Active</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SellerDashboard;
