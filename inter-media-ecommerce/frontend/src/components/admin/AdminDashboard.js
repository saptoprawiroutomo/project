import React, { useState, useEffect } from 'react';
import { analyticsAPI } from '../../services/api';
import SalesChart from '../charts/SalesChart';
import {
  CurrencyDollarIcon,
  ShoppingBagIcon,
  UserGroupIcon,
  CubeIcon,
  TrendingUpIcon,
  TrendingDownIcon,
} from '@heroicons/react/24/outline';

const AdminDashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [salesData, setSalesData] = useState([]);
  const [realTimeMetrics, setRealTimeMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    fetchDashboardData();
    fetchSalesData();
    fetchRealTimeMetrics();
    
    // Refresh real-time metrics every 30 seconds
    const interval = setInterval(fetchRealTimeMetrics, 30000);
    return () => clearInterval(interval);
  }, [dateRange]);

  const fetchDashboardData = async () => {
    try {
      const response = await analyticsAPI.getDashboardOverview(dateRange);
      setDashboardData(response.data.data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    }
  };

  const fetchSalesData = async () => {
    try {
      const response = await analyticsAPI.getSalesAnalytics({
        ...dateRange,
        period: 'daily',
      });
      setSalesData(response.data.data.data);
    } catch (error) {
      console.error('Error fetching sales data:', error);
    }
  };

  const fetchRealTimeMetrics = async () => {
    try {
      const response = await analyticsAPI.getRealTimeMetrics();
      setRealTimeMetrics(response.data.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching real-time metrics:', error);
      setLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
    }).format(amount);
  };

  const StatCard = ({ title, value, icon: Icon, trend, trendValue, color = 'primary' }) => (
    <div className="card">
      <div className="flex items-center">
        <div className={`p-3 rounded-lg bg-${color}-100`}>
          <Icon className={`h-6 w-6 text-${color}-600`} />
        </div>
        <div className="ml-4 flex-1">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          {trend && (
            <div className="flex items-center mt-1">
              {trend === 'up' ? (
                <TrendingUpIcon className="h-4 w-4 text-green-500 mr-1" />
              ) : (
                <TrendingDownIcon className="h-4 w-4 text-red-500 mr-1" />
              )}
              <span className={`text-sm ${trend === 'up' ? 'text-green-600' : 'text-red-600'}`}>
                {trendValue}%
              </span>
            </div>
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
        <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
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

      {/* Real-time Metrics */}
      {realTimeMetrics && (
        <div className="card bg-blue-50 border-blue-200">
          <h3 className="text-lg font-semibold text-blue-900 mb-4">Real-time Metrics</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-blue-600">{realTimeMetrics.ordersLast24Hours}</p>
              <p className="text-sm text-blue-700">Orders (24h)</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-blue-600">{realTimeMetrics.ordersLastHour}</p>
              <p className="text-sm text-blue-700">Orders (1h)</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-blue-600">
                {formatCurrency(realTimeMetrics.revenueLast24Hours)}
              </p>
              <p className="text-sm text-blue-700">Revenue (24h)</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-blue-600">{realTimeMetrics.activeUsersLastHour}</p>
              <p className="text-sm text-blue-700">Active Users</p>
            </div>
          </div>
        </div>
      )}

      {/* Key Metrics */}
      {dashboardData && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard
            title="Total Revenue"
            value={formatCurrency(dashboardData.revenue.totalRevenue)}
            icon={CurrencyDollarIcon}
            color="primary"
          />
          <StatCard
            title="Total Orders"
            value={dashboardData.orders.total.toLocaleString()}
            icon={ShoppingBagIcon}
            color="success"
          />
          <StatCard
            title="Active Users"
            value={dashboardData.users.activeUsers.toLocaleString()}
            icon={UserGroupIcon}
            color="warning"
          />
          <StatCard
            title="Total Products"
            value={dashboardData.products.totalProducts.toLocaleString()}
            icon={CubeIcon}
            color="danger"
          />
        </div>
      )}

      {/* Sales Chart */}
      {salesData.length > 0 && (
        <SalesChart
          data={salesData}
          title="Sales Trend (Last 30 Days)"
          type="line"
        />
      )}

      {/* Order Status Distribution */}
      {dashboardData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Order Status</h3>
            <div className="space-y-3">
              {Object.entries(dashboardData.orders).map(([status, count]) => {
                if (status === 'total') return null;
                const percentage = (count / dashboardData.orders.total) * 100;
                return (
                  <div key={status} className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-600 capitalize">
                      {status.replace('_', ' ')}
                    </span>
                    <div className="flex items-center space-x-2">
                      <div className="w-24 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-primary-600 h-2 rounded-full"
                          style={{ width: `${percentage}%` }}
                        ></div>
                      </div>
                      <span className="text-sm text-gray-900 w-8">{count}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">User Statistics</h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-600">New Users</span>
                <span className="text-lg font-bold text-green-600">
                  {dashboardData.users.newUsers}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-600">Total Users</span>
                <span className="text-lg font-bold text-gray-900">
                  {dashboardData.users.totalUsers.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-600">Active Users</span>
                <span className="text-lg font-bold text-blue-600">
                  {dashboardData.users.activeUsers}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
