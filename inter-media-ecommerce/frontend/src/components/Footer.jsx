import React from 'react';
import { Link } from 'react-router-dom';

const Footer = () => {
  return (
    <footer className="bg-dark text-white pt-16 pb-8 border-t border-gray-800">
      <div className="container mx-auto px-4 md:px-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
          
          {/* BRAND */}
          <div className="col-span-1 md:col-span-1">
             <div className="flex items-center gap-2 mb-6">
                <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center text-white font-bold text-sm">
                  IM
                </div>
                <span className="font-extrabold text-xl tracking-tight">Inter Medi-A</span>
             </div>
             <p className="text-gray-400 text-sm leading-relaxed mb-6">
                Solusi lengkap untuk kebutuhan kantor Anda. Jasa servis mesin fotocopy, printer, komputer, dan pengadaan alat kantor terpercaya.
             </p>
             <p className="text-gray-400 text-sm font-medium">
                Cengkareng, Jakarta Barat 11470
             </p>
          </div>

          {/* LINKS 1 */}
          <div className="col-span-1">
            <h4 className="font-bold text-white uppercase tracking-wider mb-6 text-sm">Belanja</h4>
            <ul className="space-y-4 text-sm text-gray-400">
                <li><Link to="/category/printers" className="hover:text-white transition-colors">Mesin Fotocopy</Link></li>
                <li><Link to="/category/printers" className="hover:text-white transition-colors">Printer</Link></li>
                <li><Link to="/category/computers" className="hover:text-white transition-colors">Komputer & Laptop</Link></li>
                <li><Link to="/category/supplies" className="hover:text-white transition-colors">Tinta & Toner</Link></li>
            </ul>
          </div>

           {/* LINKS 2 */}
           <div className="col-span-1">
            <h4 className="font-bold text-white uppercase tracking-wider mb-6 text-sm">Bantuan</h4>
            <ul className="space-y-4 text-sm text-gray-400">
                <li><Link to="/order-status" className="hover:text-white transition-colors">Status Pesanan</Link></li>
                <li><Link to="/shipping" className="hover:text-white transition-colors">Pengiriman</Link></li>
                <li><Link to="/returns" className="hover:text-white transition-colors">Pengembalian</Link></li>
                <li><Link to="/contact" className="hover:text-white transition-colors">Hubungi Kami</Link></li>
                <li><Link to="/services" className="hover:text-white transition-colors">Jasa Servis</Link></li>
            </ul>
          </div>

           {/* SOCIAL / NEWSLETTER */}
           <div className="col-span-1">
            <h4 className="font-bold text-white uppercase tracking-wider mb-6 text-sm">Tetap Terhubung</h4>
            <div className="flex space-x-4 mb-8">
                {/* Social Icons Placeholder */}
                <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center hover:bg-primary transition-colors cursor-pointer">
                    <span className="text-xs">IG</span>
                </div>
                <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center hover:bg-secondary transition-colors cursor-pointer">
                    <span className="text-xs">FB</span>
                </div>
                <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center hover:bg-[#25D366] transition-colors cursor-pointer">
                    <span className="text-xs">WA</span>
                </div>
            </div>
          </div>

        </div>

        {/* BOTTOM BAR */}
        <div className="flex flex-col md:flex-row justify-between items-center pt-8 border-t border-gray-800">
            <p className="text-gray-500 text-xs mb-4 md:mb-0">
                © 2025 Inter Medi-A Store. Universitas Budi Luhur Thesis Project.
            </p>
            <div className="flex space-x-6">
                <Link to="/privacy" className="text-gray-500 text-xs hover:text-white">Privacy Policy</Link>
                <Link to="/terms" className="text-gray-500 text-xs hover:text-white">Terms of Use</Link>
            </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;