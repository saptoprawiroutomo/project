const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Mohon masukkan nama lengkap'],
    },
    email: {
      type: String,
      required: [true, 'Mohon masukkan email'],
      unique: true,
      match: [
        /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
        'Mohon masukkan format email yang valid',
      ],
    },
    password: {
      type: String,
      required: [true, 'Mohon masukkan password'],
      minlength: 6,
    },
    role: {
      type: String,
      enum: ['customer', 'seller', 'admin'],
      default: 'customer',
    },
    phone: {
      type: String,
      default: '',
    },
    address: {
      street: { type: String, default: '' },
      city: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      country: { type: String, default: 'Indonesia' },
    },
    // Khusus Seller
    storeName: {
      type: String,
      default: '',
    },
    isVerified: {
      type: Boolean,
      default: false, // Seller perlu verifikasi admin
    },
  },
  {
    timestamps: true,
  }
);

// 🔐 Hash password sebelum disimpan
userSchema.pre('save', async function (next) {
  // Kalau password tidak berubah, lanjutkan
  if (!this.isModified('password')) {
    return next();
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// 🔑 Compare password saat login
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model('User', userSchema);

module.exports = User;
