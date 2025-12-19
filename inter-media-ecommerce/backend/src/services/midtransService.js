const midtransClient = require('midtrans-client');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const { logger } = require('../utils/logger');

class MidtransService {
  constructor() {
    // Initialize Midtrans Snap
    this.snap = new midtransClient.Snap({
      isProduction: process.env.NODE_ENV === 'production',
      serverKey: process.env.MIDTRANS_SERVER_KEY,
      clientKey: process.env.MIDTRANS_CLIENT_KEY
    });

    // Initialize Midtrans Core API
    this.coreApi = new midtransClient.CoreApi({
      isProduction: process.env.NODE_ENV === 'production',
      serverKey: process.env.MIDTRANS_SERVER_KEY,
      clientKey: process.env.MIDTRANS_CLIENT_KEY
    });

    this.serverKey = process.env.MIDTRANS_SERVER_KEY;
  }

  // Create payment transaction
  async createTransaction(order, paymentData) {
    try {
      const transactionId = `${order.orderNumber}-${Date.now()}`;
      
      // Prepare transaction details
      const parameter = {
        transaction_details: {
          order_id: transactionId,
          gross_amount: Math.round(order.totalPrice)
        },
        credit_card: {
          secure: true
        },
        customer_details: {
          first_name: order.user.name.split(' ')[0],
          last_name: order.user.name.split(' ').slice(1).join(' ') || '',
          email: order.user.email,
          phone: order.shippingAddress.phone,
          billing_address: {
            first_name: order.shippingAddress.recipientName.split(' ')[0],
            last_name: order.shippingAddress.recipientName.split(' ').slice(1).join(' ') || '',
            phone: order.shippingAddress.phone,
            address: order.shippingAddress.address,
            city: order.shippingAddress.city,
            postal_code: order.shippingAddress.postalCode,
            country_code: 'IDN'
          },
          shipping_address: {
            first_name: order.shippingAddress.recipientName.split(' ')[0],
            last_name: order.shippingAddress.recipientName.split(' ').slice(1).join(' ') || '',
            phone: order.shippingAddress.phone,
            address: order.shippingAddress.address,
            city: order.shippingAddress.city,
            postal_code: order.shippingAddress.postalCode,
            country_code: 'IDN'
          }
        },
        item_details: order.orderItems.map(item => ({
          id: item.product.toString(),
          price: Math.round(item.price),
          quantity: item.qty,
          name: item.name.substring(0, 50), // Midtrans limit
          category: 'product'
        })),
        callbacks: {
          finish: `${process.env.FRONTEND_URL}/payment/success`,
          error: `${process.env.FRONTEND_URL}/payment/error`,
          pending: `${process.env.FRONTEND_URL}/payment/pending`
        },
        expiry: {
          start_time: new Date().toISOString().replace(/\.\d{3}Z$/, '+07:00'),
          unit: 'hours',
          duration: 24
        },
        custom_field1: order._id.toString(),
        custom_field2: order.user._id.toString(),
        custom_field3: paymentData.paymentMethod || 'snap'
      };

      // Add shipping and tax as separate items if applicable
      if (order.shippingPrice > 0) {
        parameter.item_details.push({
          id: 'SHIPPING',
          price: Math.round(order.shippingPrice),
          quantity: 1,
          name: 'Shipping Cost',
          category: 'shipping'
        });
      }

      if (order.taxPrice > 0) {
        parameter.item_details.push({
          id: 'TAX',
          price: Math.round(order.taxPrice),
          quantity: 1,
          name: 'Tax',
          category: 'tax'
        });
      }

      if (order.discountAmount > 0) {
        parameter.item_details.push({
          id: 'DISCOUNT',
          price: -Math.round(order.discountAmount),
          quantity: 1,
          name: 'Discount',
          category: 'discount'
        });
      }

      // Configure payment methods based on paymentData
      if (paymentData.paymentMethod && paymentData.paymentMethod !== 'snap') {
        parameter.enabled_payments = [paymentData.paymentMethod];
      }

      logger.info('Creating Midtrans transaction', {
        orderId: order._id,
        transactionId,
        amount: order.totalPrice,
        paymentMethod: paymentData.paymentMethod
      });

      // Create transaction
      const transaction = await this.snap.createTransaction(parameter);

      return {
        transactionId,
        token: transaction.token,
        redirectUrl: transaction.redirect_url,
        parameter
      };

    } catch (error) {
      logger.error('Midtrans transaction creation failed', {
        orderId: order._id,
        error: error.message,
        stack: error.stack
      });
      throw new Error(`Payment gateway error: ${error.message}`);
    }
  }

  // Create direct payment (for specific payment methods)
  async createDirectPayment(order, paymentMethod) {
    try {
      const transactionId = `${order.orderNumber}-${Date.now()}`;
      
      const parameter = {
        payment_type: paymentMethod,
        transaction_details: {
          order_id: transactionId,
          gross_amount: Math.round(order.totalPrice)
        },
        customer_details: {
          first_name: order.user.name.split(' ')[0],
          last_name: order.user.name.split(' ').slice(1).join(' ') || '',
          email: order.user.email,
          phone: order.shippingAddress.phone
        },
        item_details: order.orderItems.map(item => ({
          id: item.product.toString(),
          price: Math.round(item.price),
          quantity: item.qty,
          name: item.name.substring(0, 50),
          category: 'product'
        })),
        custom_field1: order._id.toString(),
        custom_field2: order.user._id.toString()
      };

      // Add payment method specific parameters
      switch (paymentMethod) {
        case 'bank_transfer':
          parameter.bank_transfer = {
            bank: 'bca' // Default to BCA, can be made configurable
          };
          break;
        case 'echannel':
          parameter.echannel = {
            bill_info1: 'Payment for Order',
            bill_info2: order.orderNumber
          };
          break;
        case 'gopay':
          parameter.gopay = {
            enable_callback: true,
            callback_url: `${process.env.BACKEND_URL}/api/payments/gopay-callback`
          };
          break;
        case 'cstore':
          parameter.cstore = {
            store: 'indomaret',
            message: `Payment for Order ${order.orderNumber}`
          };
          break;
      }

      const transaction = await this.coreApi.charge(parameter);

      return {
        transactionId,
        transaction,
        parameter
      };

    } catch (error) {
      logger.error('Midtrans direct payment creation failed', {
        orderId: order._id,
        paymentMethod,
        error: error.message
      });
      throw new Error(`Payment gateway error: ${error.message}`);
    }
  }

  // Get transaction status
  async getTransactionStatus(transactionId) {
    try {
      const status = await this.coreApi.transaction.status(transactionId);
      
      logger.info('Retrieved transaction status', {
        transactionId,
        status: status.transaction_status,
        fraudStatus: status.fraud_status
      });

      return status;
    } catch (error) {
      logger.error('Failed to get transaction status', {
        transactionId,
        error: error.message
      });
      throw new Error(`Failed to get payment status: ${error.message}`);
    }
  }

  // Cancel transaction
  async cancelTransaction(transactionId) {
    try {
      const result = await this.coreApi.transaction.cancel(transactionId);
      
      logger.info('Transaction cancelled', {
        transactionId,
        result
      });

      return result;
    } catch (error) {
      logger.error('Failed to cancel transaction', {
        transactionId,
        error: error.message
      });
      throw new Error(`Failed to cancel payment: ${error.message}`);
    }
  }

  // Approve transaction (for challenge fraud status)
  async approveTransaction(transactionId) {
    try {
      const result = await this.coreApi.transaction.approve(transactionId);
      
      logger.info('Transaction approved', {
        transactionId,
        result
      });

      return result;
    } catch (error) {
      logger.error('Failed to approve transaction', {
        transactionId,
        error: error.message
      });
      throw new Error(`Failed to approve payment: ${error.message}`);
    }
  }

  // Deny transaction (for challenge fraud status)
  async denyTransaction(transactionId) {
    try {
      const result = await this.coreApi.transaction.deny(transactionId);
      
      logger.info('Transaction denied', {
        transactionId,
        result
      });

      return result;
    } catch (error) {
      logger.error('Failed to deny transaction', {
        transactionId,
        error: error.message
      });
      throw new Error(`Failed to deny payment: ${error.message}`);
    }
  }

  // Refund transaction
  async refundTransaction(transactionId, amount = null, reason = null) {
    try {
      const parameter = {
        refund_key: uuidv4(),
        amount: amount ? Math.round(amount) : undefined,
        reason: reason || 'Customer requested refund'
      };

      const result = await this.coreApi.transaction.refund(transactionId, parameter);
      
      logger.info('Transaction refunded', {
        transactionId,
        amount,
        refundKey: parameter.refund_key,
        result
      });

      return result;
    } catch (error) {
      logger.error('Failed to refund transaction', {
        transactionId,
        amount,
        error: error.message
      });
      throw new Error(`Failed to refund payment: ${error.message}`);
    }
  }

  // Verify webhook notification signature
  verifyNotificationSignature(notification) {
    const {
      order_id,
      status_code,
      gross_amount,
      signature_key
    } = notification;

    const serverKey = this.serverKey;
    const input = order_id + status_code + gross_amount + serverKey;
    const hash = crypto.createHash('sha512').update(input).digest('hex');

    const isValid = hash === signature_key;
    
    if (!isValid) {
      logger.warn('Invalid webhook signature', {
        orderId: order_id,
        expectedHash: hash,
        receivedSignature: signature_key
      });
    }

    return isValid;
  }

  // Process webhook notification
  async processWebhookNotification(notification) {
    try {
      // Verify signature
      if (!this.verifyNotificationSignature(notification)) {
        throw new Error('Invalid notification signature');
      }

      // Get fresh transaction status from Midtrans
      const transactionStatus = await this.getTransactionStatus(notification.order_id);

      logger.info('Processing webhook notification', {
        orderId: notification.order_id,
        transactionStatus: transactionStatus.transaction_status,
        fraudStatus: transactionStatus.fraud_status
      });

      return transactionStatus;
    } catch (error) {
      logger.error('Failed to process webhook notification', {
        orderId: notification.order_id,
        error: error.message
      });
      throw error;
    }
  }

  // Get available payment methods
  getAvailablePaymentMethods() {
    return [
      {
        code: 'credit_card',
        name: 'Credit Card',
        description: 'Visa, Mastercard, JCB',
        fee: 0,
        isActive: true
      },
      {
        code: 'bank_transfer',
        name: 'Bank Transfer',
        description: 'BCA, BNI, BRI, Mandiri',
        fee: 0,
        isActive: true
      },
      {
        code: 'echannel',
        name: 'Mandiri Bill Payment',
        description: 'Mandiri Internet Banking, ATM',
        fee: 0,
        isActive: true
      },
      {
        code: 'gopay',
        name: 'GoPay',
        description: 'GoPay e-wallet',
        fee: 0,
        isActive: true
      },
      {
        code: 'shopeepay',
        name: 'ShopeePay',
        description: 'ShopeePay e-wallet',
        fee: 0,
        isActive: true
      },
      {
        code: 'qris',
        name: 'QRIS',
        description: 'Scan QR code with any e-wallet',
        fee: 0,
        isActive: true
      },
      {
        code: 'cstore',
        name: 'Convenience Store',
        description: 'Indomaret, Alfamart',
        fee: 2500,
        isActive: true
      },
      {
        code: 'akulaku',
        name: 'Akulaku PayLater',
        description: 'Buy now, pay later',
        fee: 0,
        isActive: true
      }
    ];
  }
}

module.exports = new MidtransService();
