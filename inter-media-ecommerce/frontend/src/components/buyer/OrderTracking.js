import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { ordersAPI } from '../../services/api';
import {
  CheckCircleIcon,
  ClockIcon,
  TruckIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';

const OrderTracking = () => {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchOrder();
  }, [orderId]);

  const fetchOrder = async () => {
    try {
      const response = await ordersAPI.getOrder(orderId);
      setOrder(response.data.data);
    } catch (error) {
      setError(error.response?.data?.message || 'Order not found');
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

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'delivered':
      case 'completed':
        return <CheckCircleIcon className="h-6 w-6 text-green-500" />;
      case 'shipped':
        return <TruckIcon className="h-6 w-6 text-blue-500" />;
      case 'cancelled':
        return <XCircleIcon className="h-6 w-6 text-red-500" />;
      default:
        return <ClockIcon className="h-6 w-6 text-yellow-500" />;
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      created: 'bg-gray-100 text-gray-800',
      payment_pending: 'bg-yellow-100 text-yellow-800',
      paid: 'bg-blue-100 text-blue-800',
      confirmed: 'bg-green-100 text-green-800',
      processing: 'bg-purple-100 text-purple-800',
      shipped: 'bg-blue-100 text-blue-800',
      delivered: 'bg-green-100 text-green-800',
      completed: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800',
      refunded: 'bg-gray-100 text-gray-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  const getOrderSteps = () => {
    const allSteps = [
      { key: 'created', label: 'Order Placed', description: 'Your order has been placed' },
      { key: 'paid', label: 'Payment Confirmed', description: 'Payment has been processed' },
      { key: 'confirmed', label: 'Order Confirmed', description: 'Seller confirmed your order' },
      { key: 'processing', label: 'Processing', description: 'Your order is being prepared' },
      { key: 'shipped', label: 'Shipped', description: 'Your order is on the way' },
      { key: 'delivered', label: 'Delivered', description: 'Order delivered successfully' },
    ];

    const currentStatusIndex = allSteps.findIndex(step => step.key === order?.status);
    const isCancelled = order?.status === 'cancelled';

    return allSteps.map((step, index) => ({
      ...step,
      completed: !isCancelled && index <= currentStatusIndex,
      current: !isCancelled && index === currentStatusIndex,
      cancelled: isCancelled && index > 0,
    }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto p-6">
        <div className="text-center">
          <XCircleIcon className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Order Not Found</h2>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    );
  }

  const steps = getOrderSteps();

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="card">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Order #{order.orderNumber}</h1>
            <p className="text-gray-600 mt-1">
              Placed on {formatDate(order.createdAt)}
            </p>
          </div>
          <div className="text-right">
            <span className={`px-3 py-1 text-sm font-medium rounded-full ${getStatusColor(order.status)}`}>
              {order.status.replace('_', ' ').toUpperCase()}
            </span>
            <p className="text-lg font-bold text-gray-900 mt-2">
              {formatCurrency(order.totalPrice)}
            </p>
          </div>
        </div>
      </div>

      {/* Order Progress */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-6">Order Progress</h3>
        
        {order.status === 'cancelled' ? (
          <div className="text-center py-8">
            <XCircleIcon className="h-16 w-16 text-red-500 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-red-900">Order Cancelled</h3>
            <p className="text-red-600 mt-2">This order has been cancelled</p>
          </div>
        ) : (
          <div className="relative">
            {steps.map((step, index) => (
              <div key={step.key} className="relative flex items-start pb-8 last:pb-0">
                {/* Connector Line */}
                {index < steps.length - 1 && (
                  <div className={`absolute left-4 top-8 w-0.5 h-8 ${
                    step.completed ? 'bg-green-500' : 'bg-gray-300'
                  }`} />
                )}
                
                {/* Step Icon */}
                <div className={`relative flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                  step.completed 
                    ? 'bg-green-500 border-green-500' 
                    : step.current 
                    ? 'bg-blue-500 border-blue-500' 
                    : 'bg-white border-gray-300'
                }`}>
                  {step.completed ? (
                    <CheckCircleIcon className="h-5 w-5 text-white" />
                  ) : step.current ? (
                    <ClockIcon className="h-5 w-5 text-white" />
                  ) : (
                    <div className="w-3 h-3 rounded-full bg-gray-300" />
                  )}
                </div>
                
                {/* Step Content */}
                <div className="ml-4 flex-1">
                  <h4 className={`font-medium ${
                    step.completed || step.current ? 'text-gray-900' : 'text-gray-500'
                  }`}>
                    {step.label}
                  </h4>
                  <p className={`text-sm ${
                    step.completed || step.current ? 'text-gray-600' : 'text-gray-400'
                  }`}>
                    {step.description}
                  </p>
                  
                  {/* Show timestamp for completed steps */}
                  {step.completed && order.statusHistory && (
                    <p className="text-xs text-gray-500 mt-1">
                      {(() => {
                        const statusEntry = order.statusHistory.find(h => h.status === step.key);
                        return statusEntry ? formatDate(statusEntry.changedAt) : '';
                      })()}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Shipping Information */}
      {order.trackingNumber && (
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Shipping Information</h3>
          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="flex items-center">
              <TruckIcon className="h-6 w-6 text-blue-600 mr-3" />
              <div>
                <p className="font-medium text-blue-900">Tracking Number</p>
                <p className="text-blue-700">{order.trackingNumber}</p>
                {order.shippingCarrier && (
                  <p className="text-sm text-blue-600">Carrier: {order.shippingCarrier}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Order Items */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Order Items</h3>
        <div className="space-y-4">
          {order.orderItems.map((item, index) => (
            <div key={index} className="flex items-center space-x-4 p-4 bg-gray-50 rounded-lg">
              <img
                src={item.image || '/placeholder-product.jpg'}
                alt={item.name}
                className="w-16 h-16 object-cover rounded"
              />
              <div className="flex-1">
                <h4 className="font-medium text-gray-900">{item.name}</h4>
                <p className="text-sm text-gray-600">Quantity: {item.qty}</p>
                <p className="text-sm text-gray-600">Price: {formatCurrency(item.price)}</p>
              </div>
              <div className="text-right">
                <p className="font-medium text-gray-900">
                  {formatCurrency(item.price * item.qty)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Shipping Address */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Shipping Address</h3>
        <div className="text-gray-600">
          <p className="font-medium text-gray-900">{order.shippingAddress.recipientName}</p>
          <p>{order.shippingAddress.phone}</p>
          <p>{order.shippingAddress.address}</p>
          <p>
            {order.shippingAddress.city}, {order.shippingAddress.province} {order.shippingAddress.postalCode}
          </p>
          <p>{order.shippingAddress.country}</p>
          {order.shippingAddress.notes && (
            <p className="mt-2 text-sm">Notes: {order.shippingAddress.notes}</p>
          )}
        </div>
      </div>

      {/* Order Summary */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Order Summary</h3>
        <div className="space-y-2">
          <div className="flex justify-between">
            <span className="text-gray-600">Subtotal</span>
            <span>{formatCurrency(order.itemsPrice)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between text-green-600">
              <span>Discount</span>
              <span>-{formatCurrency(order.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-gray-600">Shipping</span>
            <span>{formatCurrency(order.shippingPrice)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Tax</span>
            <span>{formatCurrency(order.taxPrice)}</span>
          </div>
          <div className="border-t pt-2">
            <div className="flex justify-between text-lg font-bold">
              <span>Total</span>
              <span>{formatCurrency(order.totalPrice)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderTracking;
