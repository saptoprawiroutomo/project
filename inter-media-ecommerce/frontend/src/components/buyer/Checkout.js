import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ordersAPI, promotionsAPI, paymentsAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

const Checkout = ({ cartItems = [], onOrderComplete }) => {
  const [shippingAddress, setShippingAddress] = useState({
    recipientName: '',
    phone: '',
    address: '',
    city: '',
    postalCode: '',
    province: '',
    district: '',
    notes: '',
  });
  const [paymentMethod, setPaymentMethod] = useState('credit_card');
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponError, setCouponError] = useState('');
  const [pricing, setPricing] = useState(null);
  const [loading, setLoading] = useState(false);
  const [orderLoading, setOrderLoading] = useState(false);
  
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      setShippingAddress(prev => ({
        ...prev,
        recipientName: user.name,
      }));
    }
  }, [user]);

  useEffect(() => {
    calculatePricing();
  }, [cartItems, couponCode]);

  const calculatePricing = async () => {
    if (!cartItems.length) return;

    setLoading(true);
    try {
      const orderData = {
        items: cartItems.map(item => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
        couponCode: couponCode || undefined,
        shippingCost: 15000, // Fixed shipping cost
      };

      const response = await promotionsAPI.calculateOrderPricing(orderData);
      setPricing(response.data.data);
      setCouponError('');
    } catch (error) {
      console.error('Error calculating pricing:', error);
      setCouponError(error.response?.data?.message || 'Error calculating pricing');
    } finally {
      setLoading(false);
    }
  };

  const validateCoupon = async () => {
    if (!couponCode.trim()) {
      setCouponDiscount(0);
      setCouponError('');
      return;
    }

    try {
      const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
      const response = await promotionsAPI.validateCoupon(couponCode, subtotal);
      
      if (response.data.data.valid) {
        setCouponDiscount(response.data.data.coupon.discount);
        setCouponError('');
      } else {
        setCouponDiscount(0);
        setCouponError(response.data.data.message);
      }
    } catch (error) {
      setCouponDiscount(0);
      setCouponError(error.response?.data?.message || 'Invalid coupon');
    }
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    setOrderLoading(true);

    try {
      // Create order
      const orderData = {
        orderItems: cartItems.map(item => ({
          product: item.productId,
          name: item.name,
          qty: item.quantity,
          price: item.price,
          image: item.image,
        })),
        shippingAddress,
        paymentMethod,
        couponCode: couponCode || undefined,
      };

      const orderResponse = await ordersAPI.createOrder(orderData);
      const order = orderResponse.data.data;

      // Create payment
      const paymentData = {
        orderId: order._id,
        paymentMethod,
        idempotencyKey: `payment-${order._id}-${Date.now()}`,
      };

      const paymentResponse = await paymentsAPI.createPayment(paymentData);
      const payment = paymentResponse.data.data;

      // Handle payment redirect or completion
      if (payment.paymentUrl) {
        window.location.href = payment.paymentUrl;
      } else {
        onOrderComplete?.(order);
        navigate(`/orders/${order._id}`);
      }
    } catch (error) {
      console.error('Error creating order:', error);
      alert(error.response?.data?.message || 'Failed to create order');
    } finally {
      setOrderLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
    }).format(amount);
  };

  const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const shippingCost = 15000;
  const totalDiscount = pricing?.totalDiscount || 0;
  const total = pricing?.total || (subtotal + shippingCost - totalDiscount);

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Checkout</h1>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Column - Forms */}
        <div className="space-y-6">
          {/* Shipping Address */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Shipping Address</h3>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Recipient Name
                  </label>
                  <input
                    type="text"
                    value={shippingAddress.recipientName}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, recipientName: e.target.value })}
                    className="input-field"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={shippingAddress.phone}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, phone: e.target.value })}
                    className="input-field"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Address
                </label>
                <textarea
                  value={shippingAddress.address}
                  onChange={(e) => setShippingAddress({ ...shippingAddress, address: e.target.value })}
                  className="input-field"
                  rows="3"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={shippingAddress.city}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                    className="input-field"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Province
                  </label>
                  <input
                    type="text"
                    value={shippingAddress.province}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, province: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Postal Code
                  </label>
                  <input
                    type="text"
                    value={shippingAddress.postalCode}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, postalCode: e.target.value })}
                    className="input-field"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  value={shippingAddress.notes}
                  onChange={(e) => setShippingAddress({ ...shippingAddress, notes: e.target.value })}
                  className="input-field"
                  rows="2"
                />
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Payment Method</h3>
            <div className="space-y-3">
              {[
                { value: 'credit_card', label: 'Credit Card' },
                { value: 'bank_transfer', label: 'Bank Transfer' },
                { value: 'gopay', label: 'GoPay' },
                { value: 'shopeepay', label: 'ShopeePay' },
                { value: 'qris', label: 'QRIS' },
              ].map((method) => (
                <label key={method.value} className="flex items-center">
                  <input
                    type="radio"
                    value={method.value}
                    checked={paymentMethod === method.value}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="mr-3"
                  />
                  <span className="text-sm text-gray-700">{method.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Coupon Code */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Coupon Code</h3>
            <div className="flex space-x-3">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Enter coupon code"
                className="input-field flex-1"
              />
              <button
                type="button"
                onClick={validateCoupon}
                className="btn-secondary"
              >
                Apply
              </button>
            </div>
            {couponError && (
              <p className="text-red-600 text-sm mt-2">{couponError}</p>
            )}
            {couponDiscount > 0 && (
              <p className="text-green-600 text-sm mt-2">
                Coupon applied! You save {formatCurrency(couponDiscount)}
              </p>
            )}
          </div>
        </div>

        {/* Right Column - Order Summary */}
        <div className="space-y-6">
          {/* Order Items */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Order Summary</h3>
            <div className="space-y-3">
              {cartItems.map((item) => (
                <div key={`${item.productId}-${item.variant || 'default'}`} className="flex items-center space-x-3">
                  <img
                    src={item.image || '/placeholder-product.jpg'}
                    alt={item.name}
                    className="w-12 h-12 object-cover rounded"
                  />
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{item.name}</p>
                    <p className="text-sm text-gray-600">Qty: {item.quantity}</p>
                  </div>
                  <p className="font-medium text-gray-900">
                    {formatCurrency(item.price * item.quantity)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Pricing Breakdown */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Price Details</h3>
            {loading ? (
              <div className="animate-pulse space-y-2">
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                <div className="h-4 bg-gray-200 rounded w-2/3"></div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Subtotal</span>
                  <span className="text-gray-900">{formatCurrency(subtotal)}</span>
                </div>
                
                {pricing?.discounts?.flashSale?.totalDiscount > 0 && (
                  <div className="flex justify-between text-green-600">
                    <span>Flash Sale Discount</span>
                    <span>-{formatCurrency(pricing.discounts.flashSale.totalDiscount)}</span>
                  </div>
                )}
                
                {pricing?.discounts?.rules?.totalDiscount > 0 && (
                  <div className="flex justify-between text-green-600">
                    <span>Pricing Rules Discount</span>
                    <span>-{formatCurrency(pricing.discounts.rules.totalDiscount)}</span>
                  </div>
                )}
                
                {pricing?.discounts?.coupon?.discount > 0 && (
                  <div className="flex justify-between text-green-600">
                    <span>Coupon Discount ({couponCode})</span>
                    <span>-{formatCurrency(pricing.discounts.coupon.discount)}</span>
                  </div>
                )}
                
                <div className="flex justify-between">
                  <span className="text-gray-600">Shipping</span>
                  <span className="text-gray-900">{formatCurrency(shippingCost)}</span>
                </div>
                
                <div className="border-t pt-3">
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total</span>
                    <span>{formatCurrency(total)}</span>
                  </div>
                </div>
                
                {totalDiscount > 0 && (
                  <div className="text-sm text-green-600">
                    You saved {formatCurrency(totalDiscount)}!
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Place Order Button */}
          <button
            type="submit"
            disabled={orderLoading || loading || cartItems.length === 0}
            className="w-full btn-primary py-3 text-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {orderLoading ? 'Processing...' : `Place Order - ${formatCurrency(total)}`}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Checkout;
