import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import api from '../config/api';

const Home = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const { data } = await api.get('/products');
        setProducts(data);
        setLoading(false);
      } catch (err) {
        setError('Gagal memuat produk. Pastikan backend berjalan.');
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  return (
    <div className="min-h-screen">
      
      {/* HERO SECTION - Nike Style */}
      <section className="relative w-full h-[85vh] bg-gray-100 overflow-hidden">
        <div className="absolute inset-0">
            <div className="w-full h-full bg-gradient-to-r from-gray-200 to-gray-100 flex items-center justify-center">
                <h1 className="text-[15rem] font-bold text-white opacity-40 select-none">OFFICE</h1>
            </div>
        </div>
        
        <div className="relative container mx-auto px-4 h-full flex flex-col justify-center items-start z-10">
            <span className="text-primary font-bold tracking-widest uppercase mb-4 animate-fade-in-up">Inter Medi-A Exclusive</span>
            <h1 className="text-5xl md:text-7xl lg:text-8xl font-black text-dark tracking-tighter mb-6 leading-[0.9] animate-fade-in-up delay-100">
                OFFICE <br/>
                <span className="text-secondary">SOLUTIONS.</span>
            </h1>
            <p className="text-lg md:text-xl text-gray-600 max-w-lg mb-8 animate-fade-in-up delay-200">
                Solusi lengkap mesin fotocopy dan IT. Tingkatkan produktivitas bisnis Anda dengan perangkat terbaik.
            </p>
            <div className="flex gap-4 animate-fade-in-up delay-300">
                <a href="#shop" className="btn-primary cursor-pointer">
                    Belanja Sekarang
                </a>
            </div>
        </div>
      </section>

      {/* PRODUCT GRID SECTION */}
      <section id="shop" className="py-20 border-t border-gray-100">
        <div className="container mx-auto px-4 md:px-6">
            <div className="flex justify-between items-end mb-8">
                <h2 className="text-3xl font-bold tracking-tight">Katalog Produk</h2>
            </div>

            {loading ? (
                <div className="flex justify-center items-center h-64">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                </div>
            ) : error ? (
                <div className="bg-red-50 text-red-600 p-4 rounded-lg text-center font-medium">
                    {error}
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                    {products.map((product) => (
                        <ProductCard key={product._id} product={product} />
                    ))}
                    
                    {products.length === 0 && (
                        <div className="col-span-full text-center py-20 text-gray-500">
                            Belum ada produk yang tersedia. Silakan login sebagai Seller untuk menambah produk.
                        </div>
                    )}
                </div>
            )}
        </div>
      </section>

      {/* PROMO BANNER */}
      <section className="py-20">
        <div className="container mx-auto px-4">
            <div className="bg-dark rounded-2xl overflow-hidden relative">
                <div className="grid grid-cols-1 md:grid-cols-2">
                    <div className="p-12 md:p-20 flex flex-col justify-center items-start text-white z-10">
                        <h2 className="text-4xl md:text-5xl font-black mb-6">BUTUH SERVIS?</h2>
                        <p className="text-gray-300 text-lg mb-8 max-w-md">
                            Kami menyediakan teknisi handal untuk perbaikan mesin fotocopy, printer, dan komputer kantor Anda.
                        </p>
                        <button className="bg-white text-dark px-8 py-4 rounded-full font-bold hover:bg-gray-200 transition-colors">
                            Hubungi Teknisi
                        </button>
                    </div>
                    <div className="relative h-64 md:h-auto bg-secondary">
                        <div className="absolute inset-0 opacity-20" style={{backgroundImage: 'radial-gradient(#ffffff 2px, transparent 2px)', backgroundSize: '30px 30px'}}></div>
                    </div>
                </div>
            </div>
        </div>
      </section>

    </div>
  );
};

export default Home;