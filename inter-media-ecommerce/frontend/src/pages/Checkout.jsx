import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Checkout = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  // Simulasi Handle Submit
  const handleCheckout = (e) => {
    e.preventDefault();
    setLoading(true);
    
    // Simulate API Call
    setTimeout(() => {
        setLoading(false);
        alert('Pesanan berhasil dibuat! (Simulasi)');
        navigate('/'); // Redirect home for now
    }, 2000);
  };

  return (
    <div className="min-h-screen bg-white pb-20">
      <div className="container mx-auto px-4 md:px-6 pt-10">
        
        {/* Header Minimalis */}
        <div className="flex items-center justify-center mb-10">
            <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-dark text-white rounded-full flex items-center justify-center font-bold text-sm">1</div>
                <span className="font-bold text-dark">Pengiriman</span>
            </div>
            <div className="w-20 h-[2px] bg-gray-200 mx-4"></div>
            <div className="flex items-center gap-2 opacity-50">
                <div className="w-8 h-8 bg-gray-200 text-gray-500 rounded-full flex items-center justify-center font-bold text-sm">2</div>
                <span className="font-medium">Pembayaran</span>
            </div>
        </div>

        <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-12 gap-12 max-w-6xl mx-auto">
          
          {/* LEFT: FORM DATA */}
          <div className="lg:col-span-7 space-y-8">
            
            {/* Contact Info */}
            <div>
                <h2 className="text-xl font-bold mb-4">Informasi Kontak</h2>
                <div className="space-y-4">
                    <input type="email" required placeholder="Email Address" className="input-field" />
                    <input type="tel" required placeholder="Nomor Telepon (WA)" className="input-field" />
                </div>
            </div>

            {/* Shipping Address */}
            <div>
                <h2 className="text-xl font-bold mb-4">Alamat Pengiriman</h2>
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <input type="text" required placeholder="Nama Depan" className="input-field" />
                        <input type="text" required placeholder="Nama Belakang" className="input-field" />
                    </div>
                    <input type="text" required placeholder="Alamat Lengkap (Jalan, No. Rumah)" className="input-field" />
                    <input type="text" placeholder="Apartemen, Unit, dll (Opsional)" className="input-field" />
                    <div className="grid grid-cols-2 gap-4">
                        <input type="text" required placeholder="Kota / Kecamatan" className="input-field" />
                        <input type="text" required placeholder="Kode Pos" className="input-field" />
                    </div>
                    <select className="input-field appearance-none bg-white">
                        <option>DKI Jakarta</option>
                        <option>Jawa Barat</option>
                        <option>Banten</option>
                        {/* Options lain */}
                    </select>
                </div>
            </div>

            {/* Payment Method Dummy */}
            <div>
                <h2 className="text-xl font-bold mb-4">Metode Pembayaran</h2>
                <div className="space-y-3">
                    <label className="flex items-center justify-between p-4 border border-gray-200 rounded-lg cursor-pointer hover:border-primary transition-colors">
                        <div className="flex items-center gap-3">
                            <input type="radio" name="payment" className="w-5 h-5 text-primary focus:ring-primary" defaultChecked />
                            <span className="font-medium">Transfer Bank (BCA/Mandiri)</span>
                        </div>
                        <span className="text-gray-400">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                        </span>
                    </label>
                    <label className="flex items-center justify-between p-4 border border-gray-200 rounded-lg cursor-pointer hover:border-primary transition-colors">
                        <div className="flex items-center gap-3">
                            <input type="radio" name="payment" className="w-5 h-5 text-primary focus:ring-primary" />
                            <span className="font-medium">Cash on Delivery (COD)</span>
                        </div>
                         <span className="text-gray-400">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                        </span>
                    </label>
                </div>
            </div>

          </div>

          {/* RIGHT: ORDER SUMMARY */}
          <div className="lg:col-span-5">
             <div className="bg-gray-50 p-8 rounded-2xl sticky top-24">
                <h2 className="text-xl font-bold mb-6">Ringkasan Pesanan</h2>
                
                {/* Items List Mini */}
                <div className="space-y-4 mb-6 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                    <div className="flex gap-4">
                        <div className="w-16 h-16 bg-white rounded-md border border-gray-200 p-1">
                            <img src="https://placehold.co/100x100/f5f5f5/333?text=Canon" alt="Item" className="w-full h-full object-contain" />
                        </div>
                        <div className="flex-1">
                            <h4 className="font-bold text-sm text-dark">Canon ImageRunner 2625i</h4>
                            <p className="text-xs text-gray-500">Qty: 1</p>
                            <p className="text-sm font-semibold mt-1">Rp 32.500.000</p>
                        </div>
                    </div>
                     <div className="flex gap-4">
                        <div className="w-16 h-16 bg-white rounded-md border border-gray-200 p-1">
                            <img src="https://placehold.co/100x100/f5f5f5/333?text=HP" alt="Item" className="w-full h-full object-contain" />
                        </div>
                        <div className="flex-1">
                            <h4 className="font-bold text-sm text-dark">HP LaserJet Pro M404dn</h4>
                            <p className="text-xs text-gray-500">Qty: 2</p>
                            <p className="text-sm font-semibold mt-1">Rp 11.600.000</p>
                        </div>
                    </div>
                </div>

                <div className="border-t border-gray-200 pt-4 space-y-2 text-sm mb-6">
                    <div className="flex justify-between">
                        <span className="text-gray-600">Subtotal</span>
                        <span className="font-medium">Rp 44.100.000</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-600">Pengiriman</span>
                        <span className="font-medium">Gratis</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-600">Pajak (11%)</span>
                        <span className="font-medium">Rp 4.851.000</span>
                    </div>
                </div>

                <div className="border-t border-gray-200 pt-4 mb-8">
                     <div className="flex justify-between items-center">
                        <span className="font-bold text-lg">Total Bayar</span>
                        <span className="font-black text-2xl text-primary">Rp 48.951.000</span>
                    </div>
                </div>

                <button 
                    type="submit"
                    disabled={loading}
                    className="w-full bg-primary text-white py-4 rounded-full font-bold hover:bg-primary-dark transition-all duration-300 shadow-lg hover:shadow-xl active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                    {loading ? (
                        <>
                            <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Memproses...
                        </>
                    ) : 'Bayar Sekarang'}
                </button>
             </div>
          </div>

        </form>
      </div>
    </div>
  );
};

export default Checkout;