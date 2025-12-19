import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const Cart = () => {
  const navigate = useNavigate();
  const [cartItems, setCartItems] = useState([]);

  // Load Cart dari LocalStorage saat pertama kali render
  useEffect(() => {
    const storedCart = JSON.parse(localStorage.getItem('cartItems')) || [];
    setCartItems(storedCart);
  }, []);

  // Simpan ke LocalStorage setiap ada perubahan state cartItems
  useEffect(() => {
    localStorage.setItem('cartItems', JSON.stringify(cartItems));
  }, [cartItems]);

  const updateQuantity = (id, delta) => {
    setCartItems(cartItems.map(item => {
      if (item.product === id) {
        const newQty = item.qty + delta;
        // Cek stok (optional, but good practice)
        if (newQty > item.countInStock) return item; 
        return newQty > 0 ? { ...item, qty: newQty } : item;
      }
      return item;
    }));
  };

  const removeItem = (id) => {
    setCartItems(cartItems.filter(item => item.product !== id));
  };

  // Calculations
  const subtotal = cartItems.reduce((acc, item) => acc + (item.price * item.qty), 0);
  const tax = subtotal * 0.11; // PPN 11%
  const total = subtotal + tax;

  const formatPrice = (val) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(val);

  const checkoutHandler = () => {
    // Cek login sebelum checkout
    const userInfo = localStorage.getItem('userInfo');
    if (!userInfo) {
      navigate('/login?redirect=checkout');
    } else {
      navigate('/checkout');
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center container mx-auto px-4">
        <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-6">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
        </div>
        <h2 className="text-2xl font-bold mb-2">Keranjang Anda Kosong</h2>
        <Link to="/" className="btn-primary mt-4">Mulai Belanja</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pb-20">
      <div className="container mx-auto px-4 md:px-6 pt-10">
        <h1 className="text-3xl font-black mb-8 tracking-tight">KERANJANG BELANJA</h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          {/* CART ITEMS LIST */}
          <div className="lg:col-span-8 space-y-6">
            {cartItems.map((item) => (
              <div key={item.product} className="flex flex-col sm:flex-row gap-6 p-6 border border-gray-200 rounded-xl hover:border-gray-300 transition-colors">
                <div className="w-full sm:w-32 h-32 bg-[#F6F6F6] rounded-lg flex-shrink-0 p-2">
                  <img src={item.image} alt={item.name} className="w-full h-full object-contain mix-blend-multiply" />
                </div>

                <div className="flex-grow flex flex-col justify-between">
                  <div>
                      <div className="flex justify-between items-start">
                           <h3 className="font-bold text-lg text-dark">{item.name}</h3>
                           <p className="font-semibold text-dark">{formatPrice(item.price * item.qty)}</p>
                      </div>
                      <p className="text-sm text-gray-500">{item.category}</p>
                  </div>

                  <div className="flex justify-between items-end mt-4 sm:mt-0">
                      <div className="flex items-center gap-4">
                          <div className="flex items-center border border-gray-300 rounded-full h-10">
                              <button onClick={() => updateQuantity(item.product, -1)} className="w-10 h-full flex items-center justify-center hover:bg-gray-100 rounded-l-full">-</button>
                              <span className="w-8 text-center font-medium text-sm">{item.qty}</span>
                              <button onClick={() => updateQuantity(item.product, 1)} className="w-10 h-full flex items-center justify-center hover:bg-gray-100 rounded-r-full">+</button>
                          </div>
                      </div>

                      <button 
                          onClick={() => removeItem(item.product)}
                          className="text-gray-400 hover:text-red-600 transition-colors p-2"
                      >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                      </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* SUMMARY */}
          <div className="lg:col-span-4">
            <div className="bg-gray-50 p-8 rounded-2xl sticky top-24">
                <h2 className="text-xl font-bold mb-6">Ringkasan Pesanan</h2>
                <div className="space-y-4 mb-6 text-sm">
                    <div className="flex justify-between text-gray-600">
                        <span>Subtotal ({cartItems.reduce((acc, item) => acc + item.qty, 0)} items)</span>
                        <span>{formatPrice(subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-gray-600">
                        <span>Pajak (11%)</span>
                        <span>{formatPrice(tax)}</span>
                    </div>
                </div>

                <div className="border-t border-gray-200 pt-6 mb-8">
                    <div className="flex justify-between items-center">
                        <span className="font-bold text-lg text-dark">Total</span>
                        <span className="font-black text-xl text-primary">{formatPrice(total)}</span>
                    </div>
                </div>

                <button 
                    onClick={checkoutHandler}
                    className="w-full bg-dark text-white py-4 rounded-full font-bold hover:bg-gray-800 transition-all duration-300 shadow-lg hover:shadow-xl active:scale-95"
                >
                    Lanjut ke Checkout
                </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Cart;