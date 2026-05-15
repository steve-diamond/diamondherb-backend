const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const Article = require('../models/Article');
const Prescription = require('../models/Prescription');

// All admin routes require authentication and admin role
router.use(protect);
router.use(authorize('admin'));

// @route   GET /api/admin/dashboard-stats
// @desc    Get dashboard statistics
// @access  Private (Admin only)
router.get('/dashboard-stats', async (req, res) => {
  try {
    // Get counts
    const totalProducts = await Product.countDocuments({ active: true });
    const totalOrders = await Order.countDocuments();
    const totalUsers = await User.countDocuments({ role: 'user' });
    const totalArticles = await Article.countDocuments({ published: true });

    // Get recent orders
    const recentOrders = await Order.find()
      .sort('-createdAt')
      .limit(5)
      .populate('user', 'firstName lastName email');

    // Calculate revenue
    const revenueData = await Order.aggregate([
      { $match: { 'paymentInfo.status': 'completed' } },
      { $group: { 
        _id: null, 
        totalRevenue: { $sum: '$pricing.total' },
        ordersCount: { $sum: 1 }
      }}
    ]);

    const revenue = revenueData[0] || { totalRevenue: 0, ordersCount: 0 };

    // Get low stock products
    const lowStockProducts = await Product.find({ 
      active: true, 
      stock: { $lt: 10 } 
    }).limit(10);

    res.json({
      success: true,
      stats: {
        totalProducts,
        totalOrders,
        totalUsers,
        totalArticles,
        totalRevenue: revenue.totalRevenue,
        completedOrders: revenue.ordersCount,
        recentOrders,
        lowStockProducts
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard stats',
      error: error.message
    });
  }
});

// @route   GET /api/admin/orders
// @desc    Get all orders with filtering
// @access  Private (Admin only)
router.get('/orders', async (req, res) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    let query = {};
    if (status) {
      query.status = status;
    }

    if (search) {
      query.$or = [
        { orderNumber: new RegExp(search, 'i') },
        { 'shippingAddress.email': new RegExp(search, 'i') }
      ];
    }

    const orders = await Order.find(query)
      .populate('user', 'firstName lastName email')
      .sort('-createdAt')
      .limit(parseInt(limit))
      .skip(skip);

    const total = await Order.countDocuments(query);

    res.json({
      success: true,
      count: orders.length,
      total,
      pages: Math.ceil(total / parseInt(limit)),
      orders
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching orders',
      error: error.message
    });
  }
});

// @route   PUT /api/admin/orders/:id/status
// @desc    Update order status
// @access  Private (Admin only)
router.put('/orders/:id/status', async (req, res) => {
  try {
    const { status, note, trackingNumber } = req.body;

    const updateData = { status };
    
    if (trackingNumber) {
      updateData.trackingNumber = trackingNumber;
    }

    if (status === 'delivered') {
      updateData.deliveredAt = new Date();
    }

    if (status === 'cancelled') {
      updateData.cancelledAt = new Date();
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      {
        ...updateData,
        $push: {
          statusHistory: {
            status,
            note,
            updatedBy: req.user.id,
            timestamp: new Date()
          }
        }
      },
      { new: true }
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      message: 'Order status updated successfully',
      order
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating order status',
      error: error.message
    });
  }
});

// @route   GET /api/admin/products
// @desc    Get all products (including inactive)
// @access  Private (Admin only)
router.get('/products', async (req, res) => {
  try {
    const { page = 1, limit = 20, active } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    let query = {};
    if (active !== undefined) {
      query.active = active === 'true';
    }

    const products = await Product.find(query)
      .sort('-createdAt')
      .limit(parseInt(limit))
      .skip(skip);

    const total = await Product.countDocuments(query);

    res.json({
      success: true,
      count: products.length,
      total,
      pages: Math.ceil(total / parseInt(limit)),
      products
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching products',
      error: error.message
    });
  }
});

// @route   GET /api/admin/users
// @desc    Get all users
// @access  Private (Admin only)
router.get('/users', async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const users = await User.find({ role: 'user' })
      .select('-password')
      .sort('-createdAt')
      .limit(parseInt(limit))
      .skip(skip);

    const total = await User.countDocuments({ role: 'user' });

    res.json({
      success: true,
      count: users.length,
      total,
      pages: Math.ceil(total / parseInt(limit)),
      users
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching users',
      error: error.message
    });
  }
});

// @route   GET /api/admin/prescriptions
// @desc    Get all prescriptions
// @access  Private (Admin only)
router.get('/prescriptions', async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    let query = {};
    if (status) {
      query.status = status;
    }

    const prescriptions = await Prescription.find(query)
      .populate('user', 'firstName lastName email')
      .sort('-createdAt')
      .limit(parseInt(limit))
      .skip(skip);

    const total = await Prescription.countDocuments(query);

    res.json({
      success: true,
      count: prescriptions.length,
      total,
      pages: Math.ceil(total / parseInt(limit)),
      prescriptions
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching prescriptions',
      error: error.message
    });
  }
});

// @route   GET /api/admin/articles
// @desc    Get all articles (including unpublished)
// @access  Private (Admin only)
router.get('/articles', async (req, res) => {
  try {
    const { page = 1, limit = 20, published } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    let query = {};
    if (published !== undefined) {
      query.published = published === 'true';
    }

    const articles = await Article.find(query)
      .populate('author', 'firstName lastName')
      .sort('-createdAt')
      .limit(parseInt(limit))
      .skip(skip);

    const total = await Article.countDocuments(query);

    res.json({
      success: true,
      count: articles.length,
      total,
      pages: Math.ceil(total / parseInt(limit)),
      articles
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching articles',
      error: error.message
    });
  }
});

module.exports = router;
