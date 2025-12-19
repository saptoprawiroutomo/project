import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../config/api';

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('customer'); // Default customer
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    if (localStorage.getItem('userInfo')) {
      navigate('/');
    }
  }, [navigate]);

  const submitHandler = async (e) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Password tidak cocok');
      return;
    }

    setLoading(true);

    try {
      const { data } = await api.post('/auth/register', {
        name,
        email,
        password,
        role,
      });

      localStorage.setItem('userInfo', JSON.stringify(data));
      
      // Jika register sebagai seller, arahkan ke dashboard
      if (role === 'seller') {
          navigate('/dashboard/seller');
      } else {
          navigate('/');
      }

    } catch (err) {
      setError(
        err.response && err.response.data.message
          ? err.response.data.message
          : 'Registrasi gagal'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-10 rounded-2xl shadow-lg border border-gray-100">
        <div className="text-center">
           <h2 className="text-3xl font-extrabold text-dark tracking-tight">
            Buat Akun Baru
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Bergabung dengan Inter Medi-A
          </p>
        </div>

        {error && (
            <div className="bg-red-50 border-l-4 border-primary p-4 text-sm text-red-700">
              {error}
            </div>
        )}

        <form className="mt-8 space-y-4" onSubmit={submitHandler}>
          <input
            type="text"
            required
            className="input-field"
            placeholder="Nama Lengkap"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            type="email"
            required
            className="input-field"
            placeholder="Alamat Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            type="password"
            required
            className="input-field"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <input
            type="password"
            required
            className="input-field"
            placeholder="Konfirmasi Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />

          {/* Role Selection */}
          <div className="flex items-center gap-4 mt-4 bg-gray-50 p-3 rounded-lg">
             <span className="text-sm font-medium text-gray-700">Daftar Sebagai:</span>
             <label className="flex items-center cursor-pointer">
                <input 
                    type="radio" 
                    name="role" 
                    value="customer" 
                    checked={role === 'customer'} 
                    onChange={(e) => setRole(e.target.value)}
                    className="mr-2 text-primary focus:ring-primary"
                />
                <span className="text-sm">Pembeli</span>
             </label>
             <label className="flex items-center cursor-pointer">
                <input 
                    type="radio" 
                    name="role" 
                    value="seller" 
                    checked={role === 'seller'} 
                    onChange={(e) => setRole(e.target.value)}
                    className="mr-2 text-primary focus:ring-primary"
                />
                <span className="text-sm">Penjual (Toko)</span>
             </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-primary mt-6"
          >
            {loading ? 'Memproses...' : 'Daftar'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Register;