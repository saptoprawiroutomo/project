import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../config/api';

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState('desc');

  // Fetch Data Real
  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const { data } = await api.get(`/products/${id}`);
        setProduct(data);
        setLoading(false);
      } catch (err) {
        setError('Produk tidak ditemukan atau terjadi kesalahan server.');
        setLoading(false);
      }
    };
    fetchProduct();
  }, [id]);

  // Fungsi Tambah ke Keranjang (LocalStorage)
  const addToCartHandler = () => {
    const existingCart = JSON.parse(localStorage.getItem('cartItems')) || [];
    
    const existItem = existingCart.find((x) => x.product === product._id);

    if (existItem) {
      // Jika produk sudah ada, update quantity
      const newCart = existingCart.map((x) =>
        x.product === product._id ? { ...x, qty: x.qty + quantity } : x
      );
      localStorage.setItem('cartItems', JSON.stringify(newCart));
    } else {
      // Jika baru, push item baru
      const newItem = {
        product: product._id,
        name: product.name,
        image: product.image,
        price: product.price,
        countInStock: product.countInStock,
        qty: quantity,
        category: product.category
      };
      localStorage.setItem('cartItems', JSON.stringify([...existingCart, newItem]));
    }

    // Redirect ke halaman Cart (atau bisa tampilkan toast)
    navigate('/cart');
  };

  const handleQuantityChange = (type) => {
    if (type === 'inc' && product && quantity < product.countInStock) setQuantity(quantity + 1);
    if (type === 'dec' && quantity > 1) setQuantity(quantity - 1);
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary"></div></div>;
  if (error) return <div className="min-h-screen flex items-center justify-center text-red-600 font-bold">{error} <Link to="/" className="ml-4 underline">Kembali</Link></div>;
  if (!product) return null;

  return (
    <div className="min-h-screen bg-white pb-20">
      <div className="container mx-auto px-4 md:px-6 pt-6">
        
        {/* BREADCRUMBS */}
        <nav className="text-sm text-gray-500 mb-8 flex items-center gap-2">
            <Link to="/" className="hover:text-primary transition-colors">Home</Link>
            <span>/</span>
            <span className="text-dark font-medium truncate">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          {/* LEFT: IMAGE */}
          <div className="lg:col-span-7">
             <div className="bg-[#F6F6F6] rounded-xl overflow-hidden aspect-square relative group cursor-zoom-in">
                <img 
                    src={product.image} 
                    alt={product.name} 
                    className="w-full h-full object-contain p-8 mix-blend-multiply transition-transform duration-500 group-hover:scale-110" 
                />
             </div>
          </div>

          {/* RIGHT: PRODUCT INFO */}
          <div className="lg:col-span-5 flex flex-col h-full">
            <span className="text-primary font-bold tracking-wider uppercase text-sm mb-2">{product.brand}</span>
            <h1 className="text-3xl md:text-4xl font-black text-dark tracking-tight mb-2 leading-tight">
                {product.name}
            </h1>
            <p className="text-lg text-gray-500 font-medium mb-6">{product.category}</p>
            
            <div className="text-3xl font-bold text-dark mb-8">
                {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(product.price)}
            </div>

            {/* DESCRIPTION */}
            <p className="text-gray-600 leading-relaxed mb-8">
                {product.description}
            </p>

            {/* STOCK INFO */}
            <div className="mb-6">
                Status: <span className={product.countInStock > 0 ? 'text-green-600 font-bold' : 'text-red-600 font-bold'}>
                    {product.countInStock > 0 ? 'Tersedia' : 'Stok Habis'}
                </span>
            </div>

            {/* ACTIONS */}
            {product.countInStock > 0 && (
                <div className="space-y-4 mb-8 border-t border-b border-gray-100 py-6">
                    <div className="flex items-center justify-between mb-4">
                        <span className="font-bold text-dark">Jumlah</span>
                        <div className="flex items-center border border-gray-300 rounded-full px-2">
                            <button onClick={() => handleQuantityChange('dec')} className="p-3 hover:text-primary disabled:text-gray-300" disabled={quantity <= 1}>−</button>
                            <span className="w-10 text-center font-bold">{quantity}</span>
                            <button onClick={() => handleQuantityChange('inc')} className="p-3 hover:text-primary disabled:text-gray-300" disabled={quantity >= product.countInStock}>+</button>
                        </div>
                    </div>

                    <button 
                        onClick={addToCartHandler}
                        className="w-full bg-dark text-white py-4 rounded-full font-bold text-lg hover:bg-gray-800 transition-all duration-300 shadow-lg hover:shadow-xl active:scale-95"
                    >
                        Tambah ke Keranjang
                    </button>
                </div>
            )}

            {/* TABS (Description & Specs) */}
            <div className="flex flex-col">
                <div className="flex border-b border-gray-200 mb-4">
                    <button 
                        className={`pb-2 mr-6 font-bold text-sm uppercase tracking-wider transition-colors border-b-2 ${activeTab === 'desc' ? 'border-primary text-primary' : 'border-transparent text-gray-400 hover:text-dark'}`}
                        onClick={() => setActiveTab('desc')}
                    >
                        Deskripsi
                    </button>
                    <button 
                        className={`pb-2 font-bold text-sm uppercase tracking-wider transition-colors border-b-2 ${activeTab === 'specs' ? 'border-primary text-primary' : 'border-transparent text-gray-400 hover:text-dark'}`}
                        onClick={() => setActiveTab('specs')}
                    >
                        Spesifikasi
                    </button>
                </div>

                <div className="min-h-[100px] text-sm text-gray-600">
                    {activeTab === 'desc' ? (
                        <p>{product.description}</p>
                    ) : (
                        <ul className="space-y-2">
                            {/* Jika backend memiliki array specs, tampilkan disini */}
                            {product.specs && product.specs.length > 0 ? (
                                product.specs.map((spec, idx) => (
                                    <li key={idx} className="flex justify-between border-b border-gray-100 pb-1">
                                        <span>{spec.label}</span>
                                        <span className="font-medium text-dark">{spec.value}</span>
                                    </li>
                                ))
                            ) : (
                                <li>Belum ada spesifikasi detail.</li>
                            )}
                        </ul>
                    )}
                </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;