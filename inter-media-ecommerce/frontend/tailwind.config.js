/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Warna diambil dari kartu nama Inter Medi-A
        primary: {
          DEFAULT: '#C62828', // Merah utama
          dark: '#B71C1C',
          light: '#D32F2F',
        },
        secondary: {
          DEFAULT: '#0D47A1', // Biru logo
          dark: '#002171',
          light: '#5472D3',
        },
        dark: '#111111', // Nike style black
        light: '#F5F5F5', // Background abu terang
        gray: {
          100: '#f5f5f5',
          200: '#eeeeee',
          300: '#e0e0e0',
          500: '#9e9e9e',
          800: '#424242',
          900: '#212121',
        }
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      container: {
        center: true,
        padding: '1.5rem',
        screens: {
          sm: '640px',
          md: '768px',
          lg: '1024px',
          xl: '1280px',
          '2xl': '1440px', // Nike style wide container
        },
      },
    },
  },
  plugins: [],
}