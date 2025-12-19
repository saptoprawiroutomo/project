const asyncHandler = require('express-async-handler');
const Product = require('../models/Product');

// @desc    Fetch all products
// @route   GET /api/products
// @access  Public
const getProducts = asyncHandler(async (req, res) => {
  const { 
    keyword, 
    category, 
    brand, 
    minPrice, 
    maxPrice, 
    page = 1, 
    limit = 10, 
    sort = '-createdAt' 
  } = req.query;

  // Build filter object
  const filter = {};

  // Keyword search
  if (keyword) {
    filter.$or = [
      { name: { $regex: keyword, $options: 'i' } },
      { description: { $regex: keyword, $options: 'i' } },
      { brand: { $regex: keyword, $options: 'i' } }
    ];
  }

  // Category filter
  if (category) {
    filter.category = { $regex: category, $options: 'i' };
  }

  // Brand filter
  if (brand) {
    filter.brand = { $regex: brand, $options: 'i' };
  }

  // Price range filter
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = parseFloat(minPrice);
    if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
  }

  // Calculate pagination
  const skip = (page - 1) * limit;

  // Execute query with pagination and sorting
  const products = await Product.find(filter)
    .sort(sort)
    .limit(limit * 1)
    .skip(skip)
    .populate('user', 'name storeName');

  // Get total count for pagination
  const total = await Product.countDocuments(filter);

  res.json({
    success: true,
    data: products,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

// @desc    Fetch single product
// @route   GET /api/products/:id
// @access  Public
const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id)
    .populate('user', 'name storeName')
    .populate('reviews.user', 'name');

  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  res.json({
    success: true,
    data: product
  });
});

// @desc    Delete a product
// @route   DELETE /api/products/:id
// @access  Private/Admin
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  await Product.deleteOne({ _id: product._id });
  
  res.json({
    success: true,
    message: 'Product removed successfully'
  });
});

// @desc    Create a product
// @route   POST /api/products
// @access  Private/Seller
const createProduct = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    price,
    brand,
    category,
    countInStock,
    image,
    specs,
    isNewProduct
  } = req.body;

  // Create product with validated data
  const product = new Product({
    name,
    description,
    price,
    brand,
    category,
    countInStock,
    image: image || '/images/sample.jpg',
    specs: specs || [],
    isNewProduct: isNewProduct || false,
    user: req.user._id,
    numReviews: 0,
    rating: 0
  });

  const createdProduct = await product.save();
  
  res.status(201).json({
    success: true,
    message: 'Product created successfully',
    data: createdProduct
  });
});

// @desc    Update a product
// @route   PUT /api/products/:id
// @access  Private/Seller
const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  // Check if user owns the product (unless admin)
  if (req.user.role !== 'admin' && product.user.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not authorized to update this product');
  }

  // Update only provided fields
  const updateFields = {};
  const allowedFields = [
    'name', 'description', 'price', 'brand', 'category', 
    'countInStock', 'image', 'specs', 'isNewProduct'
  ];

  allowedFields.forEach(field => {
    if (req.body[field] !== undefined) {
      updateFields[field] = req.body[field];
    }
  });

  const updatedProduct = await Product.findByIdAndUpdate(
    req.params.id,
    updateFields,
    { new: true, runValidators: true }
  );

  res.json({
    success: true,
    message: 'Product updated successfully',
    data: updatedProduct
  });
});

// @desc    Create new review
// @route   POST /api/products/:id/reviews
// @access  Private
const createProductReview = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;

  const product = await Product.findById(req.params.id);

  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  // Check if user already reviewed this product
  const alreadyReviewed = product.reviews.find(
    (r) => r.user.toString() === req.user._id.toString()
  );

  if (alreadyReviewed) {
    res.status(400);
    throw new Error('Product already reviewed by this user');
  }

  const review = {
    name: req.user.name,
    rating: Number(rating),
    comment,
    user: req.user._id,
  };

  product.reviews.push(review);
  product.numReviews = product.reviews.length;
  product.rating =
    product.reviews.reduce((acc, item) => item.rating + acc, 0) /
    product.reviews.length;

  await product.save();
  
  res.status(201).json({
    success: true,
    message: 'Review added successfully'
  });
});

module.exports = {
  getProducts,
  getProductById,
  deleteProduct,
  createProduct,
  updateProduct,
  createProductReview,
};