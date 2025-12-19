const bcrypt = require('bcryptjs');

const users = [
  {
    name: 'Admin Inter Media',
    email: 'admin@intermedia.com',
    password: bcrypt.hashSync('123456', 10),
    isAdmin: true,
    isSeller: false,
  },
  {
    name: 'Seller Inter Media',
    email: 'seller@intermedia.com',
    password: bcrypt.hashSync('123456', 10),
    isAdmin: false,
    isSeller: true,
    isSellerVerified: true,
  },
  {
    name: 'Customer Demo',
    email: 'user@intermedia.com',
    password: bcrypt.hashSync('123456', 10),
    isAdmin: false,
    isSeller: false,
  },
];

module.exports = users;
