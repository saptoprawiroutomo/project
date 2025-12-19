import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../config/api';

const DashboardSeller = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // State untuk Modal Tambah/Edit Produk
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    price: 0,
    category: '',
    brand: '',
    countInStock: 0,
    description: '',
    image: '', // Path image dari server
  });
  const [uploading, setUploading] = useState(false);

  // 1. Cek Auth & Fetch Produk
  useEffect(() => {
    const userInfo = localStorage.getItem('userInfo');
    if (!userInfo) {
      navigate('/login');
    } else {
      const user = JSON.parse(userInfo);
      if (user.role !== 'seller' && user.role !== 'admin') {
        navigate('/');
      }
      fetchProducts();
    }
  }, [navigate]);

  const fetchProducts = async () => {
    try {
      const { data } = await api.get('/products');
      setProducts(data);
      setLoading(false);
    } catch (err) {
      setError('Gagal mengambil data produk');
      setLoading(false);
    }
  };

  // 2. Handle Upload Gambar
  const uploadFileHandler = async (e) => {
    const file = e.target.files[0];
    const formDataUpload = new FormData();
    formDataUpload.append('image', file);
    setUploading(true);

    try {
      const config = {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      };

      const { data } = await api.post('/upload', formDataUpload, config);
      
      // Backend mengembalikan path string, misal "/uploads/image-123.jpg"
      // Kita perlu menambahkan base URL agar bisa tampil
      // Namun untuk disimpan di DB, cukup path relatifnya atau full URL tergantung strategi
      // Di sini kita simpan path relatif yang dikembalikan backend
      setFormData({ ...formData, image: `http://localhost:5000${data}` });
      setUploading(false);
    } catch (error) {
      console.error(error);
      setUploading(false);
      alert('Gagal upload gambar');
    }
  };

  // 3. Handle Create Produk
  const createProductHandler = async (e) => {
    e.preventDefault();
    try {
      // Step 1: Buat template produk kosong di backend
      const { data: newProduct } = await api.post('/products');
      
      // Step 2: Update produk tersebut dengan data form
      await api.put(`/products/${newProduct._id}`, formData);
      
      alert('Produk berhasil ditambahkan!');
      setIsModalOpen(false);
      fetchProducts(); // Refresh list
      
      // Reset Form
      setFormData({
        name: '', price: 0, category: '', brand: '', countInStock: 0, description: '', image: ''
      });

    } catch (err) {
      alert('Gagal membuat produk');
    }
  };

  // 4. Handle Delete Produk
  const deleteHandler = async (id) => {
    if (window.confirm('Yakin ingin menghapus produk ini?')) {
      try {
        await api.delete(`/products/${id}`);
        fetchProducts(); // Refresh
      } catch (err) {
        alert('Gagal menghapus produk');
      }
    }
  };

  // 5. Logout
  const logoutHandler = () => {
    localStorage.removeItem('userInfo');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-100 flex">
      
      {/* SIDEBAR */}
      <aside className="w-64 bg-dark text-white hidden md:flex flex-col">
        <div className="p-6 border-b border-gray-800">
           <h2 className="text-xl font-bold tracking-tight">Seller Panel</h2>
           <p className="text-xs text-gray-400 mt-1">Inter Medi-A Store</p>
        </div>
        <nav className="flex-1 p-4 space-y-2">
            <a href="#" className="block px-4 py-3 bg-gray-800 rounded-lg text-white font-medium">Produk Saya</a>
            <a href="#" className="block px-4 py-3 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors">Pesanan Masuk</a>
            <a href="#" className="block px-4 py-3 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors">Statistik Toko</a>
        </nav>
        <div className="p-4 border-t border-gray-800">
            <button onClick={logoutHandler} className="flex items-center gap-2 text-red-400 hover:text-red-300 font-medium w-full px-4 py-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                Keluar
            </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 overflow-y-auto">
        <header className="bg-white shadow-sm p-6 flex justify-between items-center">
            <h1 className="text-2xl font-bold text-dark">Manajemen Produk</h1>
            <button 
                onClick={() => setIsModalOpen(true)}
                className="bg-primary text-white px-6 py-2 rounded-full font-bold hover:bg-primary-dark transition-colors shadow-lg flex items-center gap-2"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                Tambah Produk
            </button>
        </header>

        <div className="p-6 md:p-8">
            {loading ? (
                <div className="text-center py-20">Loading data...</div>
            ) : error ? (
                <div className="text-red-500 text-center">{error}</div>
            ) : (
                <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="p-4 font-bold text-gray-600 text-sm uppercase">Info Produk</th>
                                <th className="p-4 font-bold text-gray-600 text-sm uppercase">Kategori</th>
                                <th className="p-4 font-bold text-gray-600 text-sm uppercase">Harga</th>
                                <th className="p-4 font-bold text-gray-600 text-sm uppercase">Stok</th>
                                <th className="p-4 font-bold text-gray-600 text-sm uppercase text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {products.map((product) => (
                                <tr key={product._id} className="hover:bg-gray-50 transition-colors">
                                    <td className="p-4">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 bg-gray-100 rounded-md flex-shrink-0">
                                                <img src={product.image} alt={product.name} className="w-full h-full object-cover rounded-md" />
                                            </div>
                                            <span className="font-medium text-dark">{product.name}</span>
                                        </div>
                                    </td>
                                    <td className="p-4 text-gray-500">{product.category}</td>
                                    <td className="p-4 font-semibold">
                                        {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(product.price)}
                                    </td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded-full text-xs font-bold ${product.countInStock > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                            {product.countInStock} Tersedia
                                        </span>
                                    </td>
                                    <td className="p-4 text-right space-x-2">
                                        <button className="text-blue-600 hover:text-blue-800 font-medium text-sm">Edit</button>
                                        <button 
                                            onClick={() => deleteHandler(product._id)}
                                            className="text-red-600 hover:text-red-800 font-medium text-sm"
                                        >
                                            Hapus
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
      </main>

      {/* MODAL TAMBAH PRODUK */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-8 shadow-2xl">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold">Tambah Produk Baru</h2>
                    <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-dark">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                </div>

                <form onSubmit={createProductHandler} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Nama Produk</label>
                            <input type="text" required className="input-field" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Harga (IDR)</label>
                            <input type="number" required className="input-field" value={formData.price} onChange={(e) => setFormData({...formData, price: e.target.value})} />
                        </div>
                         <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Stok</label>
                            <input type="number" required className="input-field" value={formData.countInStock} onChange={(e) => setFormData({...formData, countInStock: e.target.value})} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Kategori</label>
                            <input type="text" required className="input-field" placeholder="e.g. Printer" value={formData.category} onChange={(e) => setFormData({...formData, category: e.target.value})} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Brand</label>
                            <input type="text" required className="input-field" placeholder="e.g. Canon" value={formData.brand} onChange={(e) => setFormData({...formData, brand: e.target.value})} />
                        </div>
                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Deskripsi</label>
                            <textarea rows="3" required className="input-field" value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})}></textarea>
                        </div>
                        
                        {/* Image Upload */}
                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Gambar Produk</label>
                            <div className="flex items-center gap-4">
                                <input 
                                    type="text" 
                                    readOnly
                                    placeholder="URL Gambar" 
                                    className="input-field bg-gray-50" 
                                    value={formData.image} 
                                />
                                <label className="cursor-pointer bg-gray-200 px-4 py-3 rounded-lg hover:bg-gray-300 font-medium text-sm whitespace-nowrap">
                                    Browse...
                                    <input type="file" className="hidden" onChange={uploadFileHandler} />
                                </label>
                            </div>
                            {uploading && <p className="text-xs text-primary mt-1">Mengupload gambar...</p>}
                        </div>
                    </div>

                    <div className="pt-6 border-t border-gray-100 flex justify-end gap-3">
                        <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-2 border border-gray-300 rounded-full font-medium text-gray-600 hover:bg-gray-50">Batal</button>
                        <button type="submit" disabled={uploading} className="px-6 py-2 bg-primary text-white rounded-full font-bold hover:bg-primary-dark shadow-md">Simpan Produk</button>
                    </div>
                </form>
            </div>
        </div>
      )}
    </div>
  );
};

export default DashboardSeller;