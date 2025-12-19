import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Simulasi state cart & user
  const cartCount = 2;
  const isLoggedIn = false; // Ubah ke true untuk melihat tampilan user login

  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);

  return (
    <nav className="fixed top-0 left-0 w-full bg-white/95 backdrop-blur-sm z-50 border-b border-gray-100 transition-all duration-300">
      <div className="container mx-auto px-4 md:px-6">
        <div className="flex justify-between items-center h-20">
          
          {/* LOGO AREA */}
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center text-white font-bold text-xl group-hover:bg-secondary transition-colors duration-300">
              IM
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-lg leading-none tracking-tight text-secondary">Inter Medi-A</span>
              <span className="text-[10px] font-medium tracking-widest text-primary uppercase">Store</span>
            </div>
          </Link>

          {/* DESKTOP MENU */}
          <div className="hidden md:flex items-center space-x-8">
            <NavLink 
              to="/" 
              className={({ isActive }) => 
                `font-medium text-sm tracking-wide hover:text-primary transition-colors ${isActive ? 'text-primary' : 'text-gray-800'}`
              }
            >
              New Arrivals
            </NavLink>
            <NavLink 
              to="/category/printers" 
              className={({ isActive }) => 
                `font-medium text-sm tracking-wide hover:text-primary transition-colors ${isActive ? 'text-primary' : 'text-gray-800'}`
              }
            >
              Printers
            </NavLink>
            <NavLink 
              to="/category/computers" 
              className={({ isActive }) => 
                `font-medium text-sm tracking-wide hover:text-primary transition-colors ${isActive ? 'text-primary' : 'text-gray-800'}`
              }
            >
              Computers
            </NavLink>
            <NavLink 
              to="/category/services" 
              className={({ isActive }) => 
                `font-medium text-sm tracking-wide hover:text-primary transition-colors ${isActive ? 'text-primary' : 'text-gray-800'}`
              }
            >
              Services
            </NavLink>
          </div>

          {/* ICONS AREA */}
          <div className="flex items-center gap-4">
            {/* Search Icon */}
            <button 
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </button>

            {/* Wishlist Icon (Desktop) */}
            <Link to="/wishlist" className="hidden md:block p-2 hover:bg-gray-100 rounded-full transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
            </Link>

            {/* Cart Icon */}
            <Link to="/cart" className="relative p-2 hover:bg-gray-100 rounded-full transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
              {cartCount > 0 && (
                <span className="absolute top-0 right-0 inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-bold leading-none text-white transform translate-x-1/4 -translate-y-1/4 bg-primary rounded-full">
                  {cartCount}
                </span>
              )}
            </Link>

            {/* User Dropdown / Login */}
            {isLoggedIn ? (
               <Link to="/dashboard/user" className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
               </Link>
            ) : (
               <div className="hidden md:flex gap-2">
                 <Link to="/login" className="px-4 py-1.5 text-sm font-medium hover:text-primary transition-colors">Login</Link>
                 <Link to="/register" className="px-4 py-1.5 text-sm font-medium bg-dark text-white rounded-full hover:bg-gray-800 transition-colors">Sign Up</Link>
               </div>
            )}

            {/* Mobile Menu Button */}
            <button 
              className="md:hidden p-2 hover:bg-gray-100 rounded-full"
              onClick={toggleMenu}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={isMenuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
              </svg>
            </button>
          </div>
        </div>

        {/* SEARCH BAR EXPANDABLE */}
        <div className={`overflow-hidden transition-[max-height] duration-300 ease-in-out ${isSearchOpen ? 'max-h-20 opacity-100' : 'max-h-0 opacity-0'}`}>
          <div className="py-2 pb-4">
            <div className="relative">
              <input 
                type="text" 
                placeholder="Cari mesin fotocopy, printer, atau sparepart..." 
                className="w-full bg-gray-100 border-none rounded-full py-3 px-12 focus:ring-2 focus:ring-primary/20"
              />
              <div className="absolute left-4 top-3.5 text-gray-400">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MOBILE MENU OVERLAY */}
      {isMenuOpen && (
        <div className="absolute top-20 left-0 w-full bg-white border-b border-gray-100 shadow-xl md:hidden flex flex-col p-4 space-y-4 animate-fade-in-down">
          <Link to="/" className="text-lg font-medium py-2 border-b border-gray-100">New Arrivals</Link>
          <Link to="/category/printers" className="text-lg font-medium py-2 border-b border-gray-100">Printers</Link>
          <Link to="/category/computers" className="text-lg font-medium py-2 border-b border-gray-100">Computers</Link>
          <Link to="/category/services" className="text-lg font-medium py-2 border-b border-gray-100">Services</Link>
          {!isLoggedIn && (
            <div className="flex flex-col gap-3 mt-4">
              <Link to="/login" className="w-full text-center py-3 border border-gray-300 rounded-full font-medium">Login</Link>
              <Link to="/register" className="w-full text-center py-3 bg-dark text-white rounded-full font-medium">Sign Up</Link>
            </div>
          )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;