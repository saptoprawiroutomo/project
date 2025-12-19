const express = require('express');
const dotenv = require('dotenv');
const colors = require('colors');
const morgan = require('morgan');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');

// Config
dotenv.config();
const connectDB = require('./src/config/db');
const { errorHandler, notFound } = require('./src/middleware/errorHandler');

// Connect Database
connectDB();

const app = express();

// Middleware Utama
app.use(cors()); 
// Helmet config: izinkan gambar dari localhost
app.use(helmet({
    crossOriginResourcePolicy: false,
}));
app.use(express.json());

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Routes Import
const authRoutes = require('./src/routes/authRoutes');
const productRoutes = require('./src/routes/productRoutes');
const orderRoutes = require('./src/routes/orderRoutes');
const uploadRoutes = require('./src/routes/uploadRoutes');
const userRoutes = require('./src/routes/userRoutes');

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/users', userRoutes);
app.use('/api/upload', uploadRoutes);

// Make Uploads Folder Static
// Agar frontend bisa akses http://localhost:5000/uploads/nama-file.jpg
const __dirname_backend = path.resolve();
app.use('/uploads', express.static(path.join(__dirname_backend, '/uploads')));

// Root Route
app.get('/', (req, res) => {
  res.send('API Inter Medi-A is running...');
});

// Error Handling
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(
    `Server running in ${process.env.NODE_ENV} mode on port ${PORT}`.yellow.bold
  );
});