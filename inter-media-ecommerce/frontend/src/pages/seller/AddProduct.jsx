import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
// import axios from 'axios'; // Pastikan axios terinstall

const AddProduct = () => {
  const navigate = useNavigate();

  // FIX: deklarasi state lengkap
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    category: '',
    brand: '',
    countInStock: '',
    description: '',
    image: '', // sementara URL
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const submitHandler = (e) => {
    e.preventDefault();
    console.log('Product Data:', formData);
    // axios.post('/api/products', formData, config)
    alert('Produk berhasil ditambahkan (Simulasi)');
    navigate('/seller/dashboard');
  };

  return (
    <div className="min-h-screen bg-light py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white p-8 rounded-lg shadow-sm">
        <div className="border-b border-gray-200 pb-4 mb-6">
          <h1 className="text-2xl font-heading font-bold text-dark">
            Tambah Produk Baru
          </h1>
          <p className="text-sm text-gray-500">
            Isi detail produk Anda dengan lengkap.
          </p>
        </div>

        <form onSubmit={submitHandler} className="space-y-6">
          <div className="grid grid-cols-1 gap-y-6 gap-x-4 sm:grid-cols-6">
            <div className="sm:col-span-4">
              <label className="block text-sm font-medium">Nama Produk</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                className="mt-1 w-full border rounded-md px-3 py-2"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium">Merek</label>
              <input
                type="text"
                name="brand"
                value={formData.brand}
                onChange={handleChange}
                required
                className="mt-1 w-full border rounded-md px-3 py-2"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-sm font-medium">Kategori</label>
              <select
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="mt-1 w-full border rounded-md px-3 py-2"
              >
                <option value="">Pilih Kategori</option>
                <option value="Printer">Printer</option>
                <option value="Fotocopy">Mesin Fotokopi</option>
                <option value="ATK">ATK</option>
                <option value="Service">Jasa Servis</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-sm font-medium">Harga (Rp)</label>
              <input
                type="number"
                name="price"
                value={formData.price}
                onChange={handleChange}
                required
                className="mt-1 w-full border rounded-md px-3 py-2"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium">Stok</label>
              <input
                type="number"
                name="countInStock"
                value={formData.countInStock}
                onChange={handleChange}
                required
                className="mt-1 w-full border rounded-md px-3 py-2"
              />
            </div>

            <div className="sm:col-span-6">
              <label className="block text-sm font-medium">Deskripsi</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows="3"
                required
                className="mt-1 w-full border rounded-md px-3 py-2"
              />
            </div>

            <div className="sm:col-span-6">
              <label className="block text-sm font-medium">URL Gambar</label>
              <input
                type="text"
                name="image"
                value={formData.image}
                onChange={handleChange}
                className="mt-1 w-full border rounded-md px-3 py-2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/seller/dashboard')}
              className="px-4 py-2 border rounded-md"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-primary text-white rounded-md"
            >
              Simpan Produk
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddProduct;
