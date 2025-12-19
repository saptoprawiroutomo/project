const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const generateToken = require('../utils/token');

/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public
 */
const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  // Validasi input
  if (!name || !email || !password) {
    res.status(400);
    throw new Error('Mohon lengkapi semua data (name, email, password)');
  }

  // Normalisasi email
  const normalizedEmail = email.toLowerCase().trim();

  // Cek apakah user sudah terdaftar
  const userExists = await User.findOne({ email: normalizedEmail });
  if (userExists) {
    res.status(400);
    throw new Error('User dengan email tersebut sudah terdaftar');
  }

  // Validasi role
  const allowedRoles = ['customer', 'seller', 'admin'];
  const userRole = allowedRoles.includes(role) ? role : 'customer';

  // Buat user baru
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    role: userRole,
    isVerified: userRole === 'seller' ? false : true
  });

  if (!user) {
    res.status(400);
    throw new Error('Gagal membuat user');
  }

  res.status(201).json({
    success: true,
    message: 'Registrasi berhasil',
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id)
    }
  });
});

/**
 * @desc    Auth user & get token
 * @route   POST /api/auth/login
 * @access  Public
 */
const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400);
    throw new Error('Email dan password wajib diisi');
  }

  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    res.status(401);
    throw new Error('Email atau password salah');
  }

  const isMatch = await user.matchPassword(password);

  if (!isMatch) {
    res.status(401);
    throw new Error('Email atau password salah');
  }

  res.json({
    success: true,
    message: 'Login berhasil',
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id)
    }
  });
});

/**
 * @desc    Get user profile
 * @route   GET /api/auth/profile
 * @access  Private
 */
const getUserProfile = asyncHandler(async (req, res) => {
  if (!req.user || !req.user._id) {
    res.status(401);
    throw new Error('Tidak terautentikasi');
  }

  const user = await User.findById(req.user._id).select('-password');

  if (!user) {
    res.status(404);
    throw new Error('User tidak ditemukan');
  }

  res.json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      address: user.address || '',
      phone: user.phone || '',
      storeName: user.storeName || '',
      isVerified: user.isVerified
    }
  });
});

module.exports = {
  registerUser,
  loginUser,
  getUserProfile
};
